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

async function createGuide(overrides: Partial<Parameters<typeof prisma.guide.create>[0]['data']> = {}) {
  return prisma.guide.create({
    data: {
      title: 'Test Guide',
      slug: `guide-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      content: 'Step by step instructions.',
      category: 'maintenance',
      isPublished: true,
      publishedAt: new Date(),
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
  await prisma.guide.deleteMany({});
  await prisma.user.deleteMany({});
});

describe('public guides', () => {
  it('lists only published guides', async () => {
    await createGuide({ title: 'Visible Guide' });
    await createGuide({ title: 'Hidden Guide', isPublished: false, publishedAt: null });

    const res = await app.inject({ method: 'GET', url: '/api/v1/guides' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].title).toBe('Visible Guide');
    expect(body.pagination.total).toBe(1);
  });

  it('returns a published guide by id', async () => {
    const guide = await createGuide({ title: 'Oil Change' });
    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/guides/${guide.id}`,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().title).toBe('Oil Change');
    expect(JSON.stringify(res.json())).not.toContain('passwordHash');
  });

  it('404s for unpublished and missing guides', async () => {
    const draft = await createGuide({ isPublished: false, publishedAt: null });
    const res = await app.inject({ method: 'GET', url: `/api/v1/guides/${draft.id}` });
    expect(res.statusCode).toBe(404);

    const missing = await app.inject({
      method: 'GET',
      url: '/api/v1/guides/00000000-0000-0000-0000-000000000000',
    });
    expect(missing.statusCode).toBe(404);
  });

  it('searches title and content', async () => {
    await createGuide({ title: 'Brake Pads', content: 'How to replace brake pads.' });
    await createGuide({ title: 'Oil Filter', content: 'Engine oil replacement steps.' });

    const byTitle = await app.inject({
      method: 'GET',
      url: '/api/v1/guides?search=brake',
    });
    expect(byTitle.json().data).toHaveLength(1);
    expect(byTitle.json().data[0].title).toBe('Brake Pads');

    const byContent = await app.inject({
      method: 'GET',
      url: '/api/v1/guides?search=engine%20oil',
    });
    expect(byContent.json().data).toHaveLength(1);
    expect(byContent.json().data[0].title).toBe('Oil Filter');
  });

  it('filters by category', async () => {
    await createGuide({ title: 'A', category: 'maintenance' });
    await createGuide({ title: 'B', category: 'troubleshooting' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/guides?category=troubleshooting',
    });
    expect(res.json().data).toHaveLength(1);
    expect(res.json().data[0].title).toBe('B');
  });

  it('lists distinct categories of published guides', async () => {
    await createGuide({ category: 'maintenance' });
    await createGuide({ category: 'troubleshooting' });
    await createGuide({ category: 'maintenance' });
    await createGuide({ category: 'draft-cat', isPublished: false, publishedAt: null });

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/guides/categories?lang=en',
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.map((c: { value: string }) => c.value).sort()).toEqual([
      'maintenance',
      'troubleshooting',
    ]);

    // Legacy contract: no `lang` param returns plain canonical strings.
    const legacy = await app.inject({
      method: 'GET',
      url: '/api/v1/guides/categories',
    });
    expect(legacy.statusCode).toBe(200);
    expect(legacy.json().data.sort()).toEqual(['maintenance', 'troubleshooting']);
  });

  it('combines search, category and pagination', async () => {
    for (let i = 0; i < 5; i++) {
      await createGuide({
        title: `Tire Guide ${i}`,
        content: 'Tire care content',
        category: 'maintenance',
      });
    }
    await createGuide({ title: 'Other', content: 'Tire unrelated', category: 'other' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/guides?search=tire&category=maintenance&page=2&pageSize=2',
    });
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.pagination).toMatchObject({ page: 2, pageSize: 2, total: 5, totalPages: 3 });
  });
});

describe('admin guides', () => {
  it('lets an admin create, update, publish, unpublish and delete guides', async () => {
    const admin = await tokenFor(Role.ADMIN);
    const headers = authHeaders(admin);

    const create = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/guides',
      headers,
      payload: {
        title: 'Battery Care',
        summary: 'Keep your battery healthy',
        content: 'Check terminals monthly.',
        category: 'maintenance',
      },
    });
    expect(create.statusCode).toBe(201);
    const guide = create.json();
    expect(guide.slug).toBe('battery-care');
    expect(guide.isPublished).toBe(false);
    expect(guide.authorId).toBeTruthy();

    const update = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/guides/${guide.id}`,
      headers,
      payload: { title: 'Battery Maintenance', category: 'electrical' },
    });
    expect(update.statusCode).toBe(200);
    expect(update.json().title).toBe('Battery Maintenance');
    expect(update.json().category).toBe('electrical');

    const publish = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/guides/${guide.id}/status`,
      headers,
      payload: { isPublished: true },
    });
    expect(publish.statusCode).toBe(200);
    expect(publish.json().isPublished).toBe(true);
    expect(publish.json().publishedAt).toBeTruthy();

    // Now visible publicly.
    const publicGet = await app.inject({
      method: 'GET',
      url: `/api/v1/guides/${guide.id}`,
    });
    expect(publicGet.statusCode).toBe(200);

    const unpublish = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/guides/${guide.id}/status`,
      headers,
      payload: { isPublished: false },
    });
    expect(unpublish.statusCode).toBe(200);
    expect(unpublish.json().isPublished).toBe(false);

    const afterUnpublish = await app.inject({
      method: 'GET',
      url: `/api/v1/guides/${guide.id}`,
    });
    expect(afterUnpublish.statusCode).toBe(404);

    const del = await app.inject({
      method: 'DELETE',
      url: `/api/v1/admin/guides/${guide.id}`,
      headers,
    });
    expect(del.statusCode).toBe(204);

    const gone = await app.inject({
      method: 'GET',
      url: `/api/v1/admin/guides/${guide.id}`,
      headers,
    });
    expect(gone.statusCode).toBe(404);
  });

  it('auto-generates unique slugs and 409s on explicit slug conflicts', async () => {
    const admin = await tokenFor(Role.ADMIN);
    const headers = authHeaders(admin);

    await app.inject({
      method: 'POST',
      url: '/api/v1/admin/guides',
      headers,
      payload: { title: 'Same Title', content: 'c', category: 'cat' },
    });
    const second = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/guides',
      headers,
      payload: { title: 'Same Title', content: 'c', category: 'cat' },
    });
    expect(second.json().slug).toBe('same-title-2');

    const conflict = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/guides',
      headers,
      payload: { title: 'Other', slug: 'same-title', content: 'c', category: 'cat' },
    });
    expect(conflict.statusCode).toBe(409);
  });

  it('rejects drivers with 403 and unauthenticated with 401', async () => {
    const driver = await tokenFor(Role.DRIVER);
    const uuid = '00000000-0000-0000-0000-000000000000';

    for (const [method, url, payload] of [
      ['POST', '/api/v1/admin/guides', { title: 'X', content: 'c', category: 'cat' }],
      ['PATCH', `/api/v1/admin/guides/${uuid}`, { title: 'X' }],
      ['PATCH', `/api/v1/admin/guides/${uuid}/status`, { isPublished: true }],
      ['DELETE', `/api/v1/admin/guides/${uuid}`, undefined],
    ] as const) {
      const res = await app.inject({
        method,
        url,
        headers: authHeaders(driver),
        ...(payload ? { payload } : {}),
      });
      expect(res.statusCode).toBe(403);
    }

    const anon = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/guides',
      payload: { title: 'X', content: 'c', category: 'cat' },
    });
    expect(anon.statusCode).toBe(401);
  });

  it('returns 400 for invalid inputs and 404 for missing records', async () => {
    const admin = await tokenFor(Role.ADMIN);
    const headers = authHeaders(admin);

    const empty = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/guides',
      headers,
      payload: {},
    });
    expect(empty.statusCode).toBe(400);

    const noContent = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/guides',
      headers,
      payload: { title: 'X', category: 'cat' },
    });
    expect(noContent.statusCode).toBe(400);

    const badSlug = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/guides',
      headers,
      payload: { title: 'X', slug: 'Bad Slug!', content: 'c', category: 'cat' },
    });
    expect(badSlug.statusCode).toBe(400);

    const missing = '00000000-0000-0000-0000-000000000000';
    const patchMissing = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/guides/${missing}`,
      headers,
      payload: { title: 'X' },
    });
    expect(patchMissing.statusCode).toBe(404);

    const statusMissing = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/guides/${missing}/status`,
      headers,
      payload: { isPublished: true },
    });
    expect(statusMissing.statusCode).toBe(404);

    const deleteMissing = await app.inject({
      method: 'DELETE',
      url: `/api/v1/admin/guides/${missing}`,
      headers,
    });
    expect(deleteMissing.statusCode).toBe(404);
  });
});
