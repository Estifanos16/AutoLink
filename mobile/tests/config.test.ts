import Constants from 'expo-constants';
import { getApiV1, resolveApiUrl } from '../src/lib/config';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { hostUri: '192.168.1.20:8081' } },
}));

const mockHostUri = (Constants as unknown as {
  expoConfig: { hostUri?: string };
}).expoConfig;

describe('resolveApiUrl', () => {
  const originalEnv = process.env.EXPO_PUBLIC_API_URL;

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = originalEnv;
    }
  });

  it('detects the dev server host and uses port 3000', () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    mockHostUri.hostUri = '192.168.1.20:8081';
    expect(resolveApiUrl()).toBe('http://192.168.1.20:3000');
    expect(getApiV1()).toBe('http://192.168.1.20:3000/api/v1');
  });

  it('handles IPv6 host URIs', () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    mockHostUri.hostUri = '[::1]:8081';
    expect(resolveApiUrl()).toBe('http://[::1]:3000');
  });

  it('prefers the explicit EXPO_PUBLIC_API_URL override', () => {
    process.env.EXPO_PUBLIC_API_URL = 'https://staging.example.com/';
    expect(resolveApiUrl()).toBe('https://staging.example.com');
  });

  it('throws a clear error when no host can be detected in dev', () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    mockHostUri.hostUri = undefined;
    expect(() => resolveApiUrl()).toThrow(/Could not detect/);
  });
});
