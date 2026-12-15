import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { Role } from '@prisma/client';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/password.js';

let app: FastifyInstance;

async function createUser(role: Role) {
  return prisma.user.create({
    data: {
      name: `${role} user`,
      email: `${role.toLowerCase()}-${Date.now()}-${Math.random()}@test.dev`,
      passwordHash: await hashPassword('test-password-123'),
      role,
    },
  });
}

async function tokenFor(role: Role) {
  const user = await createUser(role);
  return { token: app.jwt.sign({ sub: user.id, role }), user };
}

function authHeaders(token: string) {
  return { authorization: `Bearer ${token}` };
}

async function createRequest(driverId: string, overrides = {}) {
  return prisma.assistanceRequest.create({
    data: {
      description: 'My car will not start in the morning.',
      driverId,
      ...overrides,
    },
  });
}

beforeAll(async () => {
  app = await buildApp();
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.assistanceRequest.deleteMany({});
  await prisma.user.deleteMany({});
});

describe('driver assistance requests', () => {
  it('lets a driver create a request owned by themselves', async () => {
    const { token, user } = await tokenFor(Role.DRIVER);

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/assistance-requests',
      headers: authHeaders(token),
      payload: {
        description: 'Engine overheats after 10 minutes of driving.',
        driverId: '00000000-0000-0000-0000-000000000000', // must be ignored
        status: 'RESOLVED', // must be ignored
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.driverId).toBe(user.id);
    expect(body.status).toBe('OPEN');
    expect(body.description).toContain('overheats');
  });

  it('rejects unauthenticated and admin-role driver endpoints appropriately', async () => {
    const anon = await app.inject({
      method: 'POST',
      url: '/api/v1/assistance-requests',
      payload: { description: 'Need a jump start please.' },
    });
    expect(anon.statusCode).toBe(401);

    const { token: adminToken } = await tokenFor(Role.ADMIN);
    const adminPost = await app.inject({
      method: 'POST',
      url: '/api/v1/assistance-requests',
      headers: authHeaders(adminToken),
      payload: { description: 'Admin should not create driver requests.' },
    });
    expect(adminPost.statusCode).toBe(403);
  });

  it('lists only the authenticated driver\'s requests with filters and pagination', async () => {
    const { token, user } = await tokenFor(Role.DRIVER);
    const other = await createUser(Role.DRIVER);

    await createRequest(user.id, { status: 'OPEN' });
    await createRequest(user.id, { status: 'OPEN' });
    await createRequest(user.id, { status: 'RESOLVED' });
    await createRequest(other.id);

    const all = await app.inject({
      method: 'GET',
      url: '/api/v1/assistance-requests',
      headers: authHeaders(token),
    });
    expect(all.json().data).toHaveLength(3);
    expect(all.json().pagination.total).toBe(3);

    const filtered = await app.inject({
      method: 'GET',
      url: '/api/v1/assistance-requests?status=RESOLVED',
      headers: authHeaders(token),
    });
    expect(filtered.json().data).toHaveLength(1);
    expect(filtered.json().data[0].status).toBe('RESOLVED');

    const page = await app.inject({
      method: 'GET',
      url: '/api/v1/assistance-requests?page=2&pageSize=2',
      headers: authHeaders(token),
    });
    expect(page.json().data).toHaveLength(1);
    expect(page.json().pagination).toMatchObject({ page: 2, total: 3, totalPages: 2 });
  });

  it('returns own request detail and 404 for other drivers\' requests', async () => {
    const { token, user } = await tokenFor(Role.DRIVER);
    const other = await createUser(Role.DRIVER);

    const mine = await createRequest(user.id);
    const theirs = await createRequest(other.id);

    const own = await app.inject({
      method: 'GET',
      url: `/api/v1/assistance-requests/${mine.id}`,
      headers: authHeaders(token),
    });
    expect(own.statusCode).toBe(200);
    expect(own.json().id).toBe(mine.id);

    const foreign = await app.inject({
      method: 'GET',
      url: `/api/v1/assistance-requests/${theirs.id}`,
      headers: authHeaders(token),
    });
    expect(foreign.statusCode).toBe(404);

    const missing = await app.inject({
      method: 'GET',
      url: '/api/v1/assistance-requests/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(token),
    });
    expect(missing.statusCode).toBe(404);
  });

  it('validates description length and inputs', async () => {
    const { token } = await tokenFor(Role.DRIVER);

    const tooShort = await app.inject({
      method: 'POST',
      url: '/api/v1/assistance-requests',
      headers: authHeaders(token),
      payload: { description: 'short' },
    });
    expect(tooShort.statusCode).toBe(400);

    const missing = await app.inject({
      method: 'POST',
      url: '/api/v1/assistance-requests',
      headers: authHeaders(token),
      payload: {},
    });
    expect(missing.statusCode).toBe(400);

    const badId = await app.inject({
      method: 'GET',
      url: '/api/v1/assistance-requests/not-a-uuid',
      headers: authHeaders(token),
    });
    expect(badId.statusCode).toBe(400);
  });
});

describe('admin assistance requests', () => {
  it('lists all requests with driver summary and filters', async () => {
    const { token: adminToken } = await tokenFor(Role.ADMIN);
    const d1 = await createUser(Role.DRIVER);
    const d2 = await createUser(Role.DRIVER);

    await createRequest(d1.id, { status: 'OPEN' });
    await createRequest(d1.id, { status: 'IN_PROGRESS' });
    await createRequest(d2.id, { status: 'OPEN' });

    const all = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/assistance-requests',
      headers: authHeaders(adminToken),
    });
    expect(all.statusCode).toBe(200);
    expect(all.json().data).toHaveLength(3);
    expect(all.json().data[0].driver).toMatchObject({ id: expect.any(String), name: expect.any(String) });

    const byStatus = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/assistance-requests?status=OPEN',
      headers: authHeaders(adminToken),
    });
    expect(byStatus.json().data).toHaveLength(2);

    const byDriver = await app.inject({
      method: 'GET',
      url: `/api/v1/admin/assistance-requests?driverId=${d2.id}`,
      headers: authHeaders(adminToken),
    });
    expect(byDriver.json().data).toHaveLength(1);
    expect(byDriver.json().data[0].driverId).toBe(d2.id);
  });

  it('returns request detail with driver info and 404 for missing', async () => {
    const { token: adminToken } = await tokenFor(Role.ADMIN);
    const driver = await createUser(Role.DRIVER);
    const req = await createRequest(driver.id);

    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/admin/assistance-requests/${req.id}`,
      headers: authHeaders(adminToken),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().driver.id).toBe(driver.id);
    expect(res.json().driver.name).toBeTruthy();

    const missing = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/assistance-requests/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(adminToken),
    });
    expect(missing.statusCode).toBe(404);
  });

  it('lets admin update status to any valid value', async () => {
    const { token: adminToken } = await tokenFor(Role.ADMIN);
    const driver = await createUser(Role.DRIVER);
    const req = await createRequest(driver.id);

    for (const status of ['IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED', 'OPEN']) {
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/assistance-requests/${req.id}/status`,
        headers: authHeaders(adminToken),
        payload: { status },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().status).toBe(status);
    }
  });

  it('rejects drivers with 403 and unauthenticated with 401 on admin routes', async () => {
    const { token: driverToken } = await tokenFor(Role.DRIVER);
    const uuid = '00000000-0000-0000-0000-000000000000';

    for (const [method, url, payload] of [
      ['GET', '/api/v1/admin/assistance-requests', undefined],
      ['GET', `/api/v1/admin/assistance-requests/${uuid}`, undefined],
      ['PATCH', `/api/v1/admin/assistance-requests/${uuid}/status`, { status: 'OPEN' }],
    ] as const) {
      const res = await app.inject({
        method,
        url,
        headers: authHeaders(driverToken),
        ...(payload ? { payload } : {}),
      });
      expect(res.statusCode).toBe(403);
    }

    const anon = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/assistance-requests',
    });
    expect(anon.statusCode).toBe(401);
  });

  it('returns 400 for invalid status and 404 for missing records', async () => {
    const { token: adminToken } = await tokenFor(Role.ADMIN);
    const uuid = '00000000-0000-0000-0000-000000000000';

    const badStatus = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/assistance-requests/${uuid}/status`,
      headers: authHeaders(adminToken),
      payload: { status: 'BOGUS' },
    });
    expect(badStatus.statusCode).toBe(400);

    const missing = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/assistance-requests/${uuid}/status`,
      headers: authHeaders(adminToken),
      payload: { status: 'OPEN' },
    });
    expect(missing.statusCode).toBe(404);

    const badDriverFilter = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/assistance-requests?driverId=not-a-uuid',
      headers: authHeaders(adminToken),
    });
    expect(badDriverFilter.statusCode).toBe(400);
  });
});
