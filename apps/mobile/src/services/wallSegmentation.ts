import type { WallOutline, WallSegmentation } from '@ar-interior/shared-types';
import { fetch } from 'expo/fetch';
import { File } from 'expo-file-system';

import { aiWorkerUrl as workerUrl, isAiWorkerConfigured } from './aiWorkerUrl';

export const isWallSegmentationConfigured = isAiWorkerConfigured;

// Finding walls takes a few seconds, but a freeze during room measurement can
// wait about 25–30 s first. Without a limit, a phone that cannot reach the
// laptop waits for as long as the operating system lets a connection hang.
const REQUEST_TIMEOUT_MS = 90 * 1000;

const UNREADABLE_ANSWER = 'The wall-finding service sent an answer the app could not read.';

/** The walls found in a photo, with the worker's maps decoded and ready to become textures. */
export interface WallMaps {
  /** Size of the three maps in pixels. They have the photo's proportions, not its size. */
  width: number;
  height: number;
  /** One byte per pixel, rows from top to bottom: 0 where there is no wall, otherwise the `id` of the wall. */
  labels: Uint8Array;
  /** One byte per pixel: 128 is the wall's usual brightness, lower is shadow, higher is light. */
  shading: Uint8Array;
  /** One byte per pixel: 255 on wall interior, 0 off the wall, a 1 px ramp on the edge. */
  coverage: Uint8Array;
  /** At least one wall, ordered left to right. */
  walls: WallOutline[];
}

/**
 * Sends a photo to the AI worker and returns the walls it finds.
 * Rejects with a message that is safe to show to the user, except when `signal`
 * was aborted: the caller cancelled, so there is nothing to show.
 */
export const segmentWall = async (photoUri: string, signal?: AbortSignal): Promise<WallMaps> => {
  if (!isWallSegmentationConfigured) {
    throw new Error('Finding walls is not set up: the AI worker URL is empty.');
  }

  const form = new FormData();
  // Expo's fetch rejects React Native's `{ uri, name, type }` parts; it reads a File's bytes instead.
  form.append('photo', new File(photoUri));

  // Aborts when the caller cancels or when the time runs out, whichever is first.
  const request = new AbortController();
  const cancel = () => request.abort();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    request.abort();
  }, REQUEST_TIMEOUT_MS);
  signal?.addEventListener('abort', cancel);
  if (signal?.aborted === true) {
    request.abort();
  }

  try {
    return decode(await requestWalls(`${workerUrl}/segment-wall`, form, request.signal));
  } catch (error) {
    if (timedOut && signal?.aborted !== true) {
      throw new Error('Finding the walls took too long. Please try again.');
    }
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
};

const requestWalls = async (url: string, body: FormData, signal: AbortSignal): Promise<unknown> => {
  let response: Response;
  try {
    response = await fetch(url, { method: 'POST', body, signal });
  } catch (error) {
    if (signal.aborted) {
      throw error;
    }
    console.warn(`Wall-finding request failed: POST ${url}`, error);
    throw new Error(
      'Could not reach the wall-finding service. Start the AI worker on the laptop and keep the phone on the same Wi-Fi.',
    );
  }
  if (!response.ok) {
    throw new Error(await errorMessage(response));
  }
  try {
    return await response.json();
  } catch (error) {
    if (signal.aborted) {
      throw error;
    }
    console.warn('The wall-finding answer was not JSON', error);
    throw new Error(UNREADABLE_ANSWER);
  }
};

// FastAPI puts its message in `detail`.
const errorMessage = async (response: Response): Promise<string> => {
  try {
    const body = (await response.json()) as { detail?: unknown };
    if (typeof body.detail === 'string') {
      return body.detail;
    }
  } catch {
    // Not JSON; fall through to the generic message.
  }
  return `The wall-finding service answered with an error (${response.status}).`;
};

/**
 * Checks the answer before it is trusted: the maps become GPU textures of
 * `width` × `height`, and every wall is drawn through its four corners.
 */
const decode = (answer: unknown): WallMaps => {
  const { width, height, labels_b64, shading_b64, coverage_b64, walls } = (answer ?? {}) as {
    [Key in keyof WallSegmentation]?: unknown;
  };
  if (
    isCount(width) &&
    isCount(height) &&
    typeof labels_b64 === 'string' &&
    typeof shading_b64 === 'string' &&
    typeof coverage_b64 === 'string' &&
    Array.isArray(walls) &&
    walls.length > 0 &&
    walls.every(isWall)
  ) {
    const labels = fromBase64(labels_b64);
    const shading = fromBase64(shading_b64);
    const coverage = fromBase64(coverage_b64);
    if (
      labels.length === width * height &&
      shading.length === width * height &&
      coverage.length === width * height
    ) {
      return { width, height, labels, shading, coverage, walls };
    }
  }
  console.warn('The wall-finding answer did not have the expected shape');
  throw new Error(UNREADABLE_ANSWER);
};

const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) > 0;

const isPoint = (value: unknown): boolean => {
  const { x, y } = (value ?? {}) as { x?: unknown; y?: unknown };
  return Number.isFinite(x) && Number.isFinite(y);
};

const isWall = (value: unknown): value is WallOutline => {
  const { id, corners } = (value ?? {}) as { id?: unknown; corners?: unknown };
  return isCount(id) && Array.isArray(corners) && corners.length === 4 && corners.every(isPoint);
};

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
// Indexed by character code. Anything outside the alphabet, the `=` padding included, counts as 0.
const BASE64_VALUES = new Uint8Array(128);
for (let index = 0; index < BASE64_ALPHABET.length; index += 1) {
  BASE64_VALUES[BASE64_ALPHABET.charCodeAt(index)] = index;
}

/** Decodes standard, padded base64, which is what the worker sends. */
const fromBase64 = (text: string): Uint8Array => {
  const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0;
  const bytes = new Uint8Array(Math.max(Math.floor(text.length / 4) * 3 - padding, 0));
  let at = 0;
  for (let index = 0; index + 3 < text.length; index += 4) {
    const chunk =
      (BASE64_VALUES[text.charCodeAt(index)] << 18) |
      (BASE64_VALUES[text.charCodeAt(index + 1)] << 12) |
      (BASE64_VALUES[text.charCodeAt(index + 2)] << 6) |
      BASE64_VALUES[text.charCodeAt(index + 3)];
    // The padded last chunk holds fewer than three bytes; the array drops writes past its end.
    bytes[at] = chunk >> 16;
    bytes[at + 1] = (chunk >> 8) & 255;
    bytes[at + 2] = chunk & 255;
    at += 3;
  }
  return bytes;
};
