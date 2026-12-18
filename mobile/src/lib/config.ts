import Constants from 'expo-constants';

const DEV_API_PORT = 3000;

function parseDevHost(hostUri: string | null | undefined): string | null {
  if (!hostUri) return null;
  const match = hostUri.match(/^(.*):\d+$/);
  const host = (match ? match[1] : hostUri).replace(/^\[|\]$/g, '');
  return host.length > 0 ? host : null;
}

function formatHost(host: string): string {
  return host.includes(':') ? `[${host}]` : host;
}

export function resolveApiUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/+$/, '');
  }

  if (!__DEV__) {
    throw new Error(
      'EXPO_PUBLIC_API_URL must be set to the production API base URL.',
    );
  }

  const host = parseDevHost(Constants.expoConfig?.hostUri);
  if (!host) {
    throw new Error(
      'Could not detect the Expo development server host. ' +
        'Set EXPO_PUBLIC_API_URL or serve the app with `expo start`.',
    );
  }

  return `http://${formatHost(host)}:${DEV_API_PORT}`;
}

export function getApiV1(): string {
  return `${resolveApiUrl()}/api/v1`;
}
