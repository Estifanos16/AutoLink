import { getApiV1 } from '../src/lib/config';
import {
  getSystem,
  listSystemCategories,
  listSystemProblems,
  listSystemProcedures,
  listSystems,
} from '../src/features/systems/api';
import type { Paginated, VehicleSystem } from '../src/lib/types';

function mockFetch(body: unknown) {
  return jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: () => Promise.resolve(body),
  } as Response);
}

const emptyPage: Paginated<VehicleSystem> = {
  data: [],
  pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
};

describe('systems api', () => {
  afterEach(() => jest.restoreAllMocks());

  it('lists systems with search, category and pagination params', async () => {
    const fetchMock = mockFetch(emptyPage);
    globalThis.fetch = fetchMock;

    await listSystems({ page: 2, pageSize: 20, search: 'brake', category: 'Powertrain' });

    expect(fetchMock).toHaveBeenCalledWith(
      `${getApiV1()}/knowledge/systems?page=2&pageSize=20&search=brake&category=Powertrain`,
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('omits empty filters from the query string', async () => {
    const fetchMock = mockFetch(emptyPage);
    globalThis.fetch = fetchMock;

    await listSystems({ pageSize: 50 });

    expect(fetchMock).toHaveBeenCalledWith(
      `${getApiV1()}/knowledge/systems?pageSize=50`,
      expect.anything(),
    );
  });

  it('fetches categories, system detail and related content', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            data: [{ value: 'Powertrain', label: 'ኃይል', language: 'am' }],
          }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ id: 's1', components: [] }),
      } as Response)
      .mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(emptyPage),
      } as Response);
    globalThis.fetch = fetchMock;

    await listSystemCategories('am');
    await getSystem('s1');
    await listSystemProcedures('s1');
    await listSystemProblems('s1');

    const urls = fetchMock.mock.calls.map((c) => c[0] as string);
    expect(urls[0]).toBe(`${getApiV1()}/knowledge/systems/categories?lang=am`);
    expect(urls[1]).toBe(`${getApiV1()}/knowledge/systems/s1`);
    expect(urls[2]).toBe(`${getApiV1()}/knowledge/procedures?systemId=s1&pageSize=10`);
    expect(urls[3]).toBe(`${getApiV1()}/knowledge/problems?systemId=s1&pageSize=10`);
  });
});
