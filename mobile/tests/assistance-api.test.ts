import { getApiV1 } from '../src/lib/config';
import {
  createAssistanceRequest,
  getAssistanceRequest,
  listAssistanceRequests,
} from '../src/features/assistance/api';
import type { AssistanceRequest } from '../src/lib/types';

const request: AssistanceRequest = {
  id: 'r1',
  description: 'Car will not start',
  status: 'OPEN',
  driverId: 'u1',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function mockFetch(status: number, body: unknown) {
  return jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response);
}

describe('assistance api', () => {
  afterEach(() => jest.restoreAllMocks());

  it('creates a request with Bearer token and description body', async () => {
    const fetchMock = mockFetch(201, request);
    globalThis.fetch = fetchMock;

    const result = await createAssistanceRequest('Car will not start', 'jwt');

    expect(result).toEqual(request);
    expect(fetchMock).toHaveBeenCalledWith(`${getApiV1()}/assistance-requests`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: 'Bearer jwt',
      },
      body: JSON.stringify({ description: 'Car will not start' }),
    });
  });

  it('lists requests with status filter and pagination params', async () => {
    const fetchMock = mockFetch(200, { data: [request], pagination: {} });
    globalThis.fetch = fetchMock;

    await listAssistanceRequests('jwt', {
      page: 2,
      pageSize: 10,
      status: 'OPEN',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      `${getApiV1()}/assistance-requests?page=2&pageSize=10&status=OPEN`,
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer jwt' }),
      }),
    );
  });

  it('fetches a single request by id', async () => {
    const fetchMock = mockFetch(200, request);
    globalThis.fetch = fetchMock;

    await getAssistanceRequest('r1', 'jwt');

    expect(fetchMock).toHaveBeenCalledWith(
      `${getApiV1()}/assistance-requests/r1`,
      expect.anything(),
    );
  });
});
