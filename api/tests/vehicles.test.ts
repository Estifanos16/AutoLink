import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { Role } from '@prisma/client';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/password.js';

let app: FastifyInstance;

async function tokenFor(role: Role): Promise<string> {
  const user = await prisma.user.create({
    data: {
      name: `${role} user`,
      email: `${role.toLowerCase()}-${Date.now()}-${Math.random()}@test.dev`,
      passwordHash: await hashPassword('test-password-123'),
      role,
    },
  });
  return app.jwt.sign({ sub: user.id, role });
}

function authHeaders(token: string) {
  return { authorization: `Bearer ${token}` };
}

async function createBrand(name: string, isActive = true) {
  return prisma.vehicleBrand.create({ data: { name, isActive } });
}

async function createModel(name: string, brandId: string, isActive = true) {
  return prisma.vehicleModel.create({ data: { name, brandId, isActive } });
}

beforeAll(async () => {
  app = await buildApp();
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.vehicleModel.deleteMany({});
  await prisma.vehicleBrand.deleteMany({});
  await prisma.user.deleteMany({});
});

describe('public catalog', () => {
  it('lists only active brands with pagination meta', async () => {
    await createBrand('Toyota');
    await createBrand('HiddenBrand', false);

    const res = await app.inject({ method: 'GET', url: '/api/v1/vehicles/brands' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].name).toBe('Toyota');
    expect(body.pagination).toMatchObject({ page: 1, pageSize: 20, total: 1 });
  });

  it('returns a brand with only its active models', async () => {
    const brand = await createBrand('Toyota');
    await createModel('Corolla', brand.id);
    await createModel('SecretModel', brand.id, false);

    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/vehicles/brands/${brand.id}`,
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.name).toBe('Toyota');
    expect(body.models).toHaveLength(1);
    expect(body.models[0].name).toBe('Corolla');
    expect(JSON.stringify(body)).not.toContain('passwordHash');
  });

  it('lists models with brand info', async () => {
    const brand = await createBrand('Hyundai');
    await createModel('Tucson', brand.id);

    const res = await app.inject({ method: 'GET', url: '/api/v1/vehicles/models' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data[0].name).toBe('Tucson');
    expect(body.data[0].brand.name).toBe('Hyundai');
  });

  it('searches models by name case-insensitively', async () => {
    const brand = await createBrand('Toyota');
    await createModel('Corolla', brand.id);
    await createModel('Camry', brand.id);

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/vehicles/models?search=cor',
    });
    expect(res.json().data).toHaveLength(1);
    expect(res.json().data[0].name).toBe('Corolla');
  });

  it('filters models by brandId', async () => {
    const toyota = await createBrand('Toyota');
    const hyundai = await createBrand('Hyundai');
    await createModel('Corolla', toyota.id);
    await createModel('Tucson', hyundai.id);

    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/vehicles/models?brandId=${toyota.id}`,
    });
    expect(res.json().data).toHaveLength(1);
    expect(res.json().data[0].brandId).toBe(toyota.id);
  });

  it('paginates model results', async () => {
    const brand = await createBrand('Kia');
    for (const name of ['Picanto', 'Rio', 'Sportage']) {
      await createModel(name, brand.id);
    }

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/vehicles/models?page=2&pageSize=2',
    });
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.pagination).toMatchObject({
      page: 2,
      pageSize: 2,
      total: 3,
      totalPages: 2,
    });
  });

  it('returns model detail and 404s for missing or inactive models', async () => {
    const brand = await createBrand('Isuzu');
    const model = await createModel('D-Max', brand.id);
    const inactive = await createModel('Hidden', brand.id, false);

    const ok = await app.inject({
      method: 'GET',
      url: `/api/v1/vehicles/models/${model.id}`,
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().brand.name).toBe('Isuzu');

    const gone = await app.inject({
      method: 'GET',
      url: `/api/v1/vehicles/models/${inactive.id}`,
    });
    expect(gone.statusCode).toBe(404);

    const missing = await app.inject({
      method: 'GET',
      url: '/api/v1/vehicles/models/00000000-0000-0000-0000-000000000000',
    });
    expect(missing.statusCode).toBe(404);
  });

  it('rejects invalid UUID params with 400', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/vehicles/models/not-a-uuid',
    });
    expect(res.statusCode).toBe(400);
  });
});

describe('admin catalog management', () => {
  it('lets an admin create and update brands and models', async () => {
    const admin = await tokenFor(Role.ADMIN);

    const brandRes = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/brands',
      headers: authHeaders(admin),
      payload: { name: 'Mercedes-Benz' },
    });
    expect(brandRes.statusCode).toBe(201);
    const brand = brandRes.json();
    expect(brand.isActive).toBe(true);

    const rename = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/brands/${brand.id}`,
      headers: authHeaders(admin),
      payload: { name: 'Mercedes' },
    });
    expect(rename.statusCode).toBe(200);
    expect(rename.json().name).toBe('Mercedes');

    const modelRes = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/models',
      headers: authHeaders(admin),
      payload: { name: 'C-Class', description: 'Executive sedan', brandId: brand.id },
    });
    expect(modelRes.statusCode).toBe(201);
    expect(modelRes.json().brand.name).toBe('Mercedes');

    const modelId = modelRes.json().id;
    const deactivate = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/models/${modelId}`,
      headers: authHeaders(admin),
      payload: { isActive: false },
    });
    expect(deactivate.statusCode).toBe(200);
    expect(deactivate.json().isActive).toBe(false);

    // Deactivated model is hidden from the public catalog.
    const publicModel = await app.inject({
      method: 'GET',
      url: `/api/v1/vehicles/models/${modelId}`,
    });
    expect(publicModel.statusCode).toBe(404);
  });

  it('deactivating a brand hides it and its models publicly', async () => {
    const admin = await tokenFor(Role.ADMIN);
    const brand = await createBrand('Toyota');
    await createModel('Corolla', brand.id);

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/brands/${brand.id}`,
      headers: authHeaders(admin),
      payload: { isActive: false },
    });
    expect(res.statusCode).toBe(200);

    const publicBrand = await app.inject({
      method: 'GET',
      url: `/api/v1/vehicles/brands/${brand.id}`,
    });
    expect(publicBrand.statusCode).toBe(404);

    const publicModels = await app.inject({ method: 'GET', url: '/api/v1/vehicles/models' });
    expect(publicModels.json().data).toHaveLength(0);
  });

  it('rejects drivers with 403 on admin endpoints', async () => {
    const driver = await tokenFor(Role.DRIVER);

    const uuid = '00000000-0000-0000-0000-000000000000';
    for (const [method, url, payload] of [
      ['POST', '/api/v1/admin/brands', { name: 'Forbidden' }],
      ['PATCH', `/api/v1/admin/brands/${uuid}`, { name: 'Forbidden' }],
      ['POST', '/api/v1/admin/models', { name: 'Forbidden', brandId: uuid }],
      ['PATCH', `/api/v1/admin/models/${uuid}`, { name: 'Forbidden' }],
    ] as const) {
      const res = await app.inject({
        method,
        url,
        headers: authHeaders(driver),
        payload,
      });
      expect(res.statusCode).toBe(403);
    }
  });

  it('rejects unauthenticated admin requests with 401', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/brands',
      payload: { name: 'X' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('returns 409 for duplicate brand and model names', async () => {
    const admin = await tokenFor(Role.ADMIN);
    await createBrand('Toyota');
    const brand = await prisma.vehicleBrand.findFirstOrThrow();
    await createModel('Corolla', brand.id);

    const dupBrand = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/brands',
      headers: authHeaders(admin),
      payload: { name: 'Toyota' },
    });
    expect(dupBrand.statusCode).toBe(409);

    const dupModel = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/models',
      headers: authHeaders(admin),
      payload: { name: 'Corolla', brandId: brand.id },
    });
    expect(dupModel.statusCode).toBe(409);
  });

  it('returns 404 for updates on missing records and unknown brands', async () => {
    const admin = await tokenFor(Role.ADMIN);
    const missing = '00000000-0000-0000-0000-000000000000';

    const patchMissing = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/brands/${missing}`,
      headers: authHeaders(admin),
      payload: { name: 'Nope' },
    });
    expect(patchMissing.statusCode).toBe(404);

    const modelBadBrand = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/models',
      headers: authHeaders(admin),
      payload: { name: 'Orphan', brandId: missing },
    });
    expect(modelBadBrand.statusCode).toBe(404);
  });

  it('rejects invalid inputs with 400', async () => {
    const admin = await tokenFor(Role.ADMIN);

    const emptyBrand = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/brands',
      headers: authHeaders(admin),
      payload: {},
    });
    expect(emptyBrand.statusCode).toBe(400);

    const badModel = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/models',
      headers: authHeaders(admin),
      payload: { name: 'X', brandId: 'not-a-uuid' },
    });
    expect(badModel.statusCode).toBe(400);

    const emptyPatch = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/brands/${crypto.randomUUID()}`,
      headers: authHeaders(admin),
      payload: {},
    });
    expect(emptyPatch.statusCode).toBe(400);
  });
});
