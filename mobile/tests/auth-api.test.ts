import { getApiV1 } from '../src/lib/config';
import { changePassword, registerDriver } from '../src/features/auth/api';
import type { AuthResponse } from '../src/lib/types';

function mockFetch(status: number, body: unknown) {
  return jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response);
}

const authResponse: AuthResponse = {
  user: {
    id: 'u1',
    name: 'Driver',
    email: 'd@example.com',
    phone: null,
    role: 'DRIVER',
    vehicle: {
      id: 'm1',
      name: 'Corolla',
      brand: { id: 'b1', name: 'Toyota' },
    },
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  token: 'jwt',
};

describe('auth feature API', () => {
  afterEach(() => jest.restoreAllMocks());

  it('registerDriver posts credentials and vehicleModelId', async () => {
    const fetchMock = mockFetch(201, authResponse);
    globalThis.fetch = fetchMock;

    const result = await registerDriver({
      name: 'Driver',
      email: 'd@example.com',
      password: 'password123',
      vehicleModelId: 'm1',
    });

    expect(result).toEqual(authResponse);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${getApiV1()}/auth/register`);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({
      name: 'Driver',
      email: 'd@example.com',
      password: 'password123',
      vehicleModelId: 'm1',
    });
  });

  it('changePassword posts current and new passwords with Bearer token', async () => {
    const fetchMock = mockFetch(200, { message: 'Password updated' });
    globalThis.fetch = fetchMock;

    await changePassword('jwt-token', 'old-pass-1', 'new-pass-1');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${getApiV1()}/auth/change-password`);
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer jwt-token');
    expect(JSON.parse(init.body)).toEqual({
      currentPassword: 'old-pass-1',
      newPassword: 'new-pass-1',
    });
  });
});
