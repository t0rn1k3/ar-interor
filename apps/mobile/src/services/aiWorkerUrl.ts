import Constants from 'expo-constants';

const trimSlash = (url: string): string => url.replace(/\/+$/, '');

// Read as a literal so Expo inlines it at build time.
const configuredWorkerUrl = trimSlash(process.env.EXPO_PUBLIC_AI_WORKER_URL ?? '');

const WORKER_PORT = 8000;

// Private IPv4 ranges a phone and laptop share on home or office Wi-Fi.
const LAN_HOST =
  /^(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/;

/**
 * Laptop host the phone already used to load the JS bundle, when that host is
 * a LAN address. Tunnel and localhost URLs are left alone: they do not expose
 * the worker's port.
 */
const packagerLanHost = (): string | null => {
  const hostUri = Constants.expoConfig?.hostUri;
  if (typeof hostUri !== 'string' || hostUri === '') {
    return null;
  }
  const withoutScheme = hostUri.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  const hostPort = withoutScheme.split('/')[0] ?? '';
  const host = hostPort.replace(/:\d+$/, '');
  return LAN_HOST.test(host) ? host : null;
};

/**
 * Base URL of the AI worker, without a trailing slash.
 * In development the phone talks to the same laptop that served the bundle,
 * so a stale address in `.env` cannot send wall-finding to the wrong machine.
 */
export const aiWorkerUrl = ((): string => {
  if (__DEV__) {
    const host = packagerLanHost();
    if (host !== null) {
      return `http://${host}:${WORKER_PORT}`;
    }
  }
  return configuredWorkerUrl;
})();

export const isAiWorkerConfigured = aiWorkerUrl !== '';
