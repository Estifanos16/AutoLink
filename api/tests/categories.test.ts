import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { Role } from '@prisma/client';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/password.js';

let app: FastifyInstance;

const PASSWORD = 'correct-horse-battery';
const RUN = `cat${Date.now().toString(36)}`;

let ipCounter = 0;
function nextIp() {
  ipCounter += 1;
  return `10.243.${Math.floor(ipCounter / 250)}.${ipCounter % 250}`;
}

interface InjectOpts {
  method: string;
  url: string;
  headers?: Record<string, string>;
  payload?: unknown;
  ip?: string;
}

function inject(options: InjectOpts) {
  const { ip, ...rest } = options;
  return app.inject({
    ...(rest as Record<string, unknown>),
    remoteAddress: ip ?? nextIp(),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);
}

const auth = (token: string) => ({ authorization: `Bearer ${token}` });

let adminToken = '';
let driverToken = '';
let systemId = '';
let guideId = '';

const SYS_CAT = `Powertrain-${RUN}`;
const SYS_CAT_AM = 'የኃይል ስርዓት';
const GUIDE_CAT = `Maintenance-${RUN}`;
const GUIDE_CAT_AM = 'ጥገና';
const UNUSED_CAT = `Unused-${RUN}`;
const UNUSED_CAT_AM = 'ያልተጠቀመ';

beforeAll(async () => {
  app = await buildApp();

  const passwordHash = await hashPassword(PASSWORD);
  await prisma.user.upsert({
    where: { email: `cat-admin-${RUN}@example.com` },
    update: {},
    create: {
      name: 'Cat Admin',
      email: `cat-admin-${RUN}@example.com`,
      passwordHash,
      role: Role.ADMIN,
    },
  });
  await prisma.user.upsert({
    where: { email: `cat-driver-${RUN}@example.com` },
    update: {},
    create: {
      name: 'Cat Driver',
      email: `cat-driver-${RUN}@example.com`,
      passwordHash,
      role: Role.DRIVER,
    },
  });

  const login = async (email: string) => {
    const res = await inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: email, password: PASSWORD },
    });
    expect(res.statusCode).toBe(200);
    return res.json().token as string;
  };
  adminToken = await login(`cat-admin-${RUN}@example.com`);
  driverToken = await login(`cat-driver-${RUN}@example.com`);

  const sys = await inject({
    method: 'POST',
    url: '/api/v1/admin/knowledge/systems',
    headers: auth(adminToken),
    payload: { name: `Cat System ${RUN}`, slug: `cat-sys-${RUN}`, category: SYS_CAT },
  });
  expect(sys.statusCode).toBe(201);
  systemId = sys.json().id;

  const guide = await inject({
    method: 'POST',
    url: '/api/v1/admin/guides',
    headers: auth(adminToken),
    payload: {
      title: `Cat Guide ${RUN}`,
      slug: `cat-guide-${RUN}`,
      content: 'Guide content',
      category: GUIDE_CAT,
    },
  });
  expect(guide.statusCode).toBe(201);
  guideId = guide.json().id;
  await inject({
    method: 'PATCH',
    url: `/api/v1/admin/guides/${guideId}/status`,
    headers: auth(adminToken),
    payload: { isPublished: true },
  });
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

describe('category translation management', () => {
  it('requires admin auth', async () => {
    const anon = await inject({ method: 'GET', url: '/api/v1/admin/knowledge/categories?scope=system' });
    expect(anon.statusCode).toBe(401);
    const driver = await inject({
      method: 'GET',
      url: '/api/v1/admin/knowledge/categories?scope=system',
      headers: auth(driverToken),
    });
    expect(driver.statusCode).toBe(403);
  });

  it('rejects invalid scope and language', async () => {
    const badScope = await inject({
      method: 'GET',
      url: '/api/v1/admin/knowledge/categories?scope=vehicle',
      headers: auth(adminToken),
    });
    expect(badScope.statusCode).toBe(400);

    const badLang = await inject({
      method: 'PUT',
      url: '/api/v1/admin/knowledge/categories',
      headers: auth(adminToken),
      payload: { scope: 'system', category: SYS_CAT, language: 'fr', name: 'x' },
    });
    expect(badLang.statusCode).toBe(400);
  });

  it('upserts Amharic labels and serves them publicly with fallback', async () => {
    // Before any translation: canonical value everywhere.
    const before = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems/categories?lang=am`,
    });
    const beforeOpt = (before.json().data as { value: string; label: string; language: string }[]).find(
      (c) => c.value === SYS_CAT,
    );
    expect(beforeOpt?.label).toBe(SYS_CAT);
    expect(beforeOpt?.language).toBe('en');

    const put = await inject({
      method: 'PUT',
      url: '/api/v1/admin/knowledge/categories',
      headers: auth(adminToken),
      payload: { scope: 'system', category: SYS_CAT, language: 'am', name: SYS_CAT_AM },
    });
    expect(put.statusCode).toBe(200);

    const enCats = await inject({
      method: 'GET',
      url: '/api/v1/knowledge/systems/categories?lang=en',
    });
    const enOpt = (enCats.json().data as { value: string; label: string }[]).find(
      (c) => c.value === SYS_CAT,
    );
    expect(enOpt?.label).toBe(SYS_CAT);

    const amCats = await inject({
      method: 'GET',
      url: '/api/v1/knowledge/systems/categories?lang=am',
    });
    const amOpt = (amCats.json().data as { value: string; label: string; language: string }[]).find(
      (c) => c.value === SYS_CAT,
    );
    expect(amOpt?.label).toBe(SYS_CAT_AM);
    expect(amOpt?.language).toBe('am');

    // Entity DTO: category is the localized label, categoryKey stays canonical.
    const detail = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems/${systemId}?lang=am`,
    });
    expect(detail.json().category).toBe(SYS_CAT_AM);
    expect(detail.json().categoryKey).toBe(SYS_CAT);

    const detailEn = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems/${systemId}?lang=en`,
    });
    expect(detailEn.json().category).toBe(SYS_CAT);
    expect(detailEn.json().categoryKey).toBe(SYS_CAT);
  });

  it('serves the legacy string-array contract when lang is omitted', async () => {
    // Pre-localization clients (old mobile APKs, old admin dashboard) call
    // the categories endpoints without `lang` and expect string arrays.
    const sysCats = await inject({
      method: 'GET',
      url: '/api/v1/knowledge/systems/categories',
    });
    expect(sysCats.statusCode).toBe(200);
    expect(sysCats.json().data).toContain(SYS_CAT);
    expect(typeof sysCats.json().data[0]).toBe('string');

    const guideCats = await inject({
      method: 'GET',
      url: '/api/v1/guides/categories',
    });
    expect(guideCats.statusCode).toBe(200);
    expect(guideCats.json().data).toContain(GUIDE_CAT);
    expect(typeof guideCats.json().data[0]).toBe('string');
  });

  it('localizes guide categories independently', async () => {
    await inject({
      method: 'PUT',
      url: '/api/v1/admin/knowledge/categories',
      headers: auth(adminToken),
      payload: { scope: 'guide', category: GUIDE_CAT, language: 'am', name: GUIDE_CAT_AM },
    });

    const cats = await inject({
      method: 'GET',
      url: '/api/v1/guides/categories?lang=am',
    });
    const opt = (cats.json().data as { value: string; label: string }[]).find(
      (c) => c.value === GUIDE_CAT,
    );
    expect(opt?.label).toBe(GUIDE_CAT_AM);

    const guide = await inject({
      method: 'GET',
      url: `/api/v1/guides/${guideId}?lang=am`,
    });
    expect(guide.json().category).toBe(GUIDE_CAT_AM);
    expect(guide.json().categoryKey).toBe(GUIDE_CAT);

    // System scope is unaffected by the guide translation.
    const sysDetail = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems/${systemId}?lang=am`,
    });
    expect(sysDetail.json().category).toBe(SYS_CAT_AM);
  });

  it('lists managed categories with usage counts for admins', async () => {
    // Register a managed category that no entity uses yet.
    await inject({
      method: 'PUT',
      url: '/api/v1/admin/knowledge/categories',
      headers: auth(adminToken),
      payload: { scope: 'system', category: UNUSED_CAT, language: 'am', name: UNUSED_CAT_AM },
    });

    const res = await inject({
      method: 'GET',
      url: '/api/v1/admin/knowledge/categories?scope=system',
      headers: auth(adminToken),
    });
    expect(res.statusCode).toBe(200);
    const rows = res.json().data as {
      category: string;
      usageCount: number;
      inUse: boolean;
      managed: boolean;
      translations: { language: string; name: string }[];
    }[];

    const used = rows.find((r) => r.category === SYS_CAT);
    expect(used?.inUse).toBe(true);
    expect(used?.usageCount).toBeGreaterThanOrEqual(1);
    expect(used?.managed).toBe(true);
    expect(used?.translations).toContainEqual({ language: 'am', name: SYS_CAT_AM });

    const unused = rows.find((r) => r.category === UNUSED_CAT);
    expect(unused?.inUse).toBe(false);
    expect(unused?.usageCount).toBe(0);
    expect(unused?.managed).toBe(true);

    // Managed-but-unused categories appear in admin pickers but not publicly.
    const adminCats = await inject({
      method: 'GET',
      url: '/api/v1/admin/knowledge/systems/categories?lang=am',
      headers: auth(adminToken),
    });
    expect(
      (adminCats.json().data as { value: string }[]).map((c) => c.value),
    ).toContain(UNUSED_CAT);

    const publicCats = await inject({
      method: 'GET',
      url: '/api/v1/knowledge/systems/categories?lang=am',
    });
    expect(
      (publicCats.json().data as { value: string }[]).map((c) => c.value),
    ).not.toContain(UNUSED_CAT);
  });

  it('updates and deletes category translations', async () => {
    const update = await inject({
      method: 'PUT',
      url: '/api/v1/admin/knowledge/categories',
      headers: auth(adminToken),
      payload: { scope: 'guide', category: GUIDE_CAT, language: 'am', name: 'የተሻሻለ ጥገና' },
    });
    expect(update.statusCode).toBe(200);

    const guide = await inject({
      method: 'GET',
      url: `/api/v1/guides/${guideId}?lang=am`,
    });
    expect(guide.json().category).toBe('የተሻሻለ ጥገና');

    const del = await inject({
      method: 'DELETE',
      url: `/api/v1/admin/knowledge/categories?scope=guide&category=${encodeURIComponent(GUIDE_CAT)}&language=am`,
      headers: auth(adminToken),
    });
    expect(del.statusCode).toBe(200);
    expect(del.json().data.deleted).toBe(1);

    // English fallback is restored after deletion.
    const after = await inject({
      method: 'GET',
      url: `/api/v1/guides/${guideId}?lang=am`,
    });
    expect(after.json().category).toBe(GUIDE_CAT);
    expect(after.json().categoryKey).toBe(GUIDE_CAT);
  });
});
