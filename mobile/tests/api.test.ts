import { getApiV1 } from '../src/lib/config';
import { apiRequest, ApiError } from '../src/lib/api';
import type { AuthResponse, User } from '../src/lib/types';

const user: User = {
  id: 'u1',
  name: 'Test Driver',
  email: 'driver@example.com',
  phone: null,
  role: 'DRIVER',
  vehicle: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const authResponse: AuthResponse = { user, token: 'jwt-token' };

function mockFetch(status: number, body: unknown) {
  return jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response);
}

describe('apiRequest', () => {
  afterEach(() => jest.restoreAllMocks());

  it('builds the request URL, method, headers and JSON body', async () => {
    const fetchMock = mockFetch(200, authResponse);
    globalThis.fetch = fetchMock;

    const result = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: { identifier: 'a@b.com', password: 'secret123' },
    });

    expect(result).toEqual(authResponse);
    expect(fetchMock).toHaveBeenCalledWith(`${getApiV1()}/auth/login`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ identifier: 'a@b.com', password: 'secret123' }),
    });
  });

  it('attaches the Bearer token when provided', async () => {
    const fetchMock = mockFetch(200, user);
    globalThis.fetch = fetchMock;

    await apiRequest<User>('/auth/me', { token: 'jwt-token' });

    expect(fetchMock).toHaveBeenCalledWith(
      `${getApiV1()}/auth/me`,
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer jwt-token',
        }),
      }),
    );
  });

  it('does not send a body or content-type for GET requests', async () => {
    const fetchMock = mockFetch(200, { data: [] });
    globalThis.fetch = fetchMock;

    await apiRequest('/vehicles/brands');

    const [, init] = fetchMock.mock.calls[0];
    expect(init.body).toBeUndefined();
    expect(init.headers['Content-Type']).toBeUndefined();
  });

  it('throws ApiError with the backend message on failure', async () => {
    globalThis.fetch = mockFetch(401, {
      statusCode: 401,
      error: 'Unauthorized',
      message: 'Invalid credentials',
    });

    await expect(
      apiRequest('/auth/login', { method: 'POST', body: {} }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
      message: 'Invalid credentials',
    });
  });

  it('throws ApiError status 0 on network failure', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline'));

    await expect(apiRequest('/auth/me')).rejects.toMatchObject({
      status: 0,
    });
    await expect(apiRequest('/auth/me')).rejects.toBeInstanceOf(ApiError);
  });

  it('handles 204 responses without a body', async () => {
    globalThis.fetch = mockFetch(204, null);

    await expect(apiRequest('/x', { method: 'DELETE' })).resolves.toBeUndefined();
  });
});
