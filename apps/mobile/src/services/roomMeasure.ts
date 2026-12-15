import type { MeasureRoomJob, RoomMeasurement } from '@ar-interior/shared-types';
import { fetch, type FetchRequestInit } from 'expo/fetch';
import { File } from 'expo-file-system';

// Read as a literal so Expo inlines it at build time.
const workerUrl = (process.env.EXPO_PUBLIC_AI_WORKER_URL ?? '').replace(/\/+$/, '');

export const isRoomMeasureConfigured = workerUrl !== '';

const POLL_INTERVAL_MS = 2000;
// The worker forgets finished jobs after an hour; give up well before that.
const POLL_TIMEOUT_MS = 15 * 60 * 1000;
// Polls ride over phone Wi-Fi, so a few dropped requests in a row are tolerated.
const MAX_POLL_FAILURES = 5;

export type RoomMeasureStage = 'uploading' | 'measuring';

type MeasureOptions = {
  onStage?: (stage: RoomMeasureStage) => void;
  signal?: AbortSignal;
};

/**
 * Uploads a room video to the AI worker and waits for its measurement.
 * Rejects with a message that is safe to show to the user.
 */
export const measureRoomVideo = async (
  videoUri: string,
  { onStage, signal }: MeasureOptions = {},
): Promise<RoomMeasurement> => {
  if (!isRoomMeasureConfigured) {
    throw new Error('Room measuring is not set up: EXPO_PUBLIC_AI_WORKER_URL is empty.');
  }

  onStage?.('uploading');
  const form = new FormData();
  // Expo's fetch rejects React Native's `{ uri, name, type }` parts; it reads a File's bytes instead.
  form.append('video', new File(videoUri));

  let job = await requestJob(`${workerUrl}/measure-room`, { method: 'POST', body: form, signal });

  onStage?.('measuring');
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  let failures = 0;
  while (job.status === 'processing') {
    if (Date.now() > deadline) {
      throw new Error('Measuring is taking too long. Please try again.');
    }
    await wait(POLL_INTERVAL_MS, signal);
    try {
      job = await requestJob(`${workerUrl}/measure-room/${job.job_id}`, { signal });
      failures = 0;
    } catch (error) {
      failures += 1;
      if (signal?.aborted === true || failures >= MAX_POLL_FAILURES) {
        throw error;
      }
    }
  }

  if (job.status === 'failed' || job.result === null) {
    throw new Error(job.error ?? 'The room could not be measured. Please try again.');
  }
  return job.result;
};

const requestJob = async (url: string, init: FetchRequestInit): Promise<MeasureRoomJob> => {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    if (init.signal?.aborted === true) {
      throw error;
    }
    console.warn(`Measuring service request failed: ${init.method ?? 'GET'} ${url}`, error);
    throw new Error(
      'Could not reach the measuring service. Check that the phone and laptop share the same Wi-Fi.',
    );
  }
  if (!response.ok) {
    throw new Error(await errorMessage(response));
  }
  return (await response.json()) as MeasureRoomJob;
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
  return `The measuring service answered with an error (${response.status}).`;
};

const wait = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new Error('Measuring was cancelled.'));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Measuring was cancelled.'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
