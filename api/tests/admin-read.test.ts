import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { Role } from '@prisma/client';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/password.js';

let app: FastifyInstance;

async function tokenFor(role: Role) {
  const user = await prisma.user.create({
    data: {
      name: `${role} user`,
      email: `${role.toLowerCase()}-${Date.now()}-${Math.random()}@test.dev`,
      passwordHash: await hashPassword('test-password-123'),
      role,
    },
  });
  return { token: app.jwt.sign({ sub: user.id, role }), user };
}

function authHeaders(token: string) {
  return { authorization: `Bearer ${token}` };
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
  await prisma.guide.deleteMany({});
  await prisma.vehicleModel.deleteMany({});
  await prisma.vehicleBrand.deleteMany({});
  await prisma.user.deleteMany({});
});

describe('admin vehicle read endpoints', () => {
  it('lists all brands including inactive with search and pagination', async () => {
    const { token } = await tokenFor(Role.ADMIN);
    await prisma.vehicleBrand.createMany({
      data: [
        { name: 'Toyota' },
        { name: 'Honda' },
        { name: 'Ford', isActive: false },
      ],
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/vehicles/brands',
      headers: authHeaders(token),
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(3);
    expect(body.data.find((b: { name: string }) => b.name === 'Ford').isActive).toBe(false);

    const searched = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/vehicles/brands?search=toyo',
      headers: authHeaders(token),
    });
    expect(searched.json().data).toHaveLength(1);
    expect(searched.json().data[0].name).toBe('Toyota');

    const paged = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/vehicles/brands?page=2&pageSize=2',
      headers: authHeaders(token),
    });
    expect(paged.json().data).toHaveLength(1);
    expect(paged.json().pagination).toMatchObject({ page: 2, total: 3, totalPages: 2 });
  });

  it('lists all models with brandId, isActive and search filters', async () => {
    const { token } = await tokenFor(Role.ADMIN);
    const toyota = await prisma.vehicleBrand.create({ data: { name: 'Toyota' } });
    const honda = await prisma.vehicleBrand.create({ data: { name: 'Honda' } });
    await prisma.vehicleModel.createMany({
      data: [
        { name: 'Corolla', brandId: toyota.id },
        { name: 'Camry', brandId: toyota.id, isActive: false },
        { name: 'Civic', brandId: honda.id },
      ],
    });

    const all = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/vehicles/models',
      headers: authHeaders(token),
    });
    expect(all.json().data).toHaveLength(3);
    expect(all.json().data[0].brand.name).toBeTruthy();

    const byBrand = await app.inject({
      method: 'GET',
      url: `/api/v1/admin/vehicles/models?brandId=${toyota.id}`,
      headers: authHeaders(token),
    });
    expect(byBrand.json().data).toHaveLength(2);

    const inactive = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/vehicles/models?isActive=false',
      headers: authHeaders(token),
    });
    expect(inactive.json().data).toHaveLength(1);
    expect(inactive.json().data[0].name).toBe('Camry');

    const searched = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/vehicles/models?search=civ',
      headers: authHeaders(token),
    });
    expect(searched.json().data).toHaveLength(1);
    expect(searched.json().data[0].name).toBe('Civic');
  });
});

describe('admin guide read endpoints', () => {
  it('lists published and unpublished guides with filters', async () => {
    const { token } = await tokenFor(Role.ADMIN);
    await prisma.guide.createMany({
      data: [
        { title: 'Oil Change', slug: 'oil-change', content: 'c', category: 'maintenance', isPublished: true, publishedAt: new Date() },
        { title: 'Draft Guide', slug: 'draft-guide', content: 'c', category: 'troubleshooting', isPublished: false },
        { title: 'Brake Guide', slug: 'brake-guide', content: 'c', category: 'maintenance', isPublished: true, publishedAt: new Date() },
      ],
    });

    const all = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/guides',
      headers: authHeaders(token),
    });
    expect(all.statusCode).toBe(200);
    expect(all.json().data).toHaveLength(3);

    const drafts = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/guides?isPublished=false',
      headers: authHeaders(token),
    });
    expect(drafts.json().data).toHaveLength(1);
    expect(drafts.json().data[0].title).toBe('Draft Guide');

    const byCategory = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/guides?category=troubleshooting',
      headers: authHeaders(token),
    });
    expect(byCategory.json().data).toHaveLength(1);

    const searched = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/guides?search=brake',
      headers: authHeaders(token),
    });
    expect(searched.json().data).toHaveLength(1);
    expect(searched.json().data[0].slug).toBe('brake-guide');
  });

  it('returns a guide regardless of publication status and 404 for missing', async () => {
    const { token } = await tokenFor(Role.ADMIN);
    const draft = await prisma.guide.create({
      data: { title: 'Secret Draft', slug: 'secret-draft', content: 'c', category: 'x', isPublished: false },
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/admin/guides/${draft.id}`,
      headers: authHeaders(token),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().title).toBe('Secret Draft');

    const missing = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/guides/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(token),
    });
    expect(missing.statusCode).toBe(404);
  });
});

describe('admin stats endpoint', () => {
  it('returns aggregate dashboard statistics', async () => {
    const { token, user: admin } = await tokenFor(Role.ADMIN);
    const driver = await prisma.user.create({
      data: {
        name: 'Driver',
        email: `d-${Date.now()}@test.dev`,
        passwordHash: await hashPassword('test-password-123'),
        role: Role.DRIVER,
      },
    });
    await prisma.assistanceRequest.createMany({
      data: [
        { description: 'req one please', driverId: driver.id, status: 'OPEN' },
        { description: 'req two please', driverId: driver.id, status: 'OPEN' },
        { description: 'req three pls', driverId: driver.id, status: 'RESOLVED' },
      ],
    });
    const brand = await prisma.vehicleBrand.create({ data: { name: 'Toyota' } });
    await prisma.vehicleModel.create({ data: { name: 'Corolla', brandId: brand.id } });
    await prisma.guide.create({
      data: { title: 'G', slug: 'g', content: 'c', category: 'x', isPublished: true, publishedAt: new Date() },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/stats',
      headers: authHeaders(token),
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.drivers).toBe(1);
    expect(body.admins).toBe(1);
    expect(body.requestsByStatus).toMatchObject({ OPEN: 2, RESOLVED: 1, IN_PROGRESS: 0, CLOSED: 0, CANCELLED: 0 });
    expect(body.brands).toEqual({ total: 1, active: 1 });
    expect(body.models).toEqual({ total: 1, active: 1 });
    expect(body.guides).toEqual({ total: 1, published: 1, drafts: 0 });
    expect(admin.role).toBe(Role.ADMIN);
  });
});

describe('authorization', () => {
  it('rejects drivers with 403 and anonymous with 401 on all new endpoints', async () => {
    const { token: driverToken } = await tokenFor(Role.DRIVER);
    const uuid = '00000000-0000-0000-0000-000000000000';

    const paths = [
      '/api/v1/admin/vehicles/brands',
      '/api/v1/admin/vehicles/models',
      '/api/v1/admin/guides',
      `/api/v1/admin/guides/${uuid}`,
      '/api/v1/admin/stats',
    ];

    for (const url of paths) {
      const driverRes = await app.inject({
        method: 'GET',
        url,
        headers: authHeaders(driverToken),
      });
      expect(driverRes.statusCode).toBe(403);

      const anonRes = await app.inject({ method: 'GET', url });
      expect(anonRes.statusCode).toBe(401);
    }
  });
});
