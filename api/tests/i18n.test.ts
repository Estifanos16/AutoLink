import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { Role } from '@prisma/client';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/password.js';

let app: FastifyInstance;

const PASSWORD = 'correct-horse-battery';
const RUN = `i18n${Date.now().toString(36)}`;

let ipCounter = 0;
function nextIp() {
  ipCounter += 1;
  return `10.242.${Math.floor(ipCounter / 250)}.${ipCounter % 250}`;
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
let modelId = '';
let systemId = '';
let guideId = '';

beforeAll(async () => {
  app = await buildApp();

  const brand = await prisma.vehicleBrand.upsert({
    where: { name: `I18nBrand-${RUN}` },
    update: {},
    create: { name: `I18nBrand-${RUN}` },
  });
  const model = await prisma.vehicleModel.upsert({
    where: { brandId_name: { brandId: brand.id, name: `I18nModel-${RUN}` } },
    update: {},
    create: { brandId: brand.id, name: `I18nModel-${RUN}` },
  });
  modelId = model.id;

  const passwordHash = await hashPassword(PASSWORD);
  await prisma.user.upsert({
    where: { email: `i18n-admin-${RUN}@example.com` },
    update: {},
    create: {
      name: 'I18n Admin',
      email: `i18n-admin-${RUN}@example.com`,
      passwordHash,
      role: Role.ADMIN,
    },
  });
  const login = await inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    payload: { identifier: `i18n-admin-${RUN}@example.com`, password: PASSWORD },
  });
  adminToken = login.json().token;
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

// ---------- Language preference ----------

describe('language preference', () => {
  it('registers with preferredLanguage=am and returns it', async () => {
    const res = await inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        name: 'Amharic Driver',
        email: `i18n-am-${RUN}@example.com`,
        password: PASSWORD,
        vehicleModelId: modelId,
        preferredLanguage: 'am',
      },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().user.preferredLanguage).toBe('am');
  });

  it('defaults preferredLanguage to en', async () => {
    const res = await inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        name: 'English Driver',
        email: `i18n-en-${RUN}@example.com`,
        password: PASSWORD,
        vehicleModelId: modelId,
      },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().user.preferredLanguage).toBe('en');
  });

  it('rejects an unsupported language at registration', async () => {
    const res = await inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        name: 'Bad Lang',
        email: `i18n-bad-${RUN}@example.com`,
        password: PASSWORD,
        vehicleModelId: modelId,
        preferredLanguage: 'fr',
      },
    });
    expect(res.statusCode).toBe(400);
  });

  it('updates and persists the language preference', async () => {
    const register = await inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        name: 'Switcher',
        email: `i18n-switch-${RUN}@example.com`,
        password: PASSWORD,
        vehicleModelId: modelId,
      },
    });
    const token = register.json().token;

    const patch = await inject({
      method: 'PATCH',
      url: '/api/v1/auth/me',
      headers: auth(token),
      payload: { preferredLanguage: 'am' },
    });
    expect(patch.statusCode).toBe(200);
    expect(patch.json().preferredLanguage).toBe('am');

    const me = await inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: auth(token),
    });
    expect(me.json().preferredLanguage).toBe('am');

    const bad = await inject({
      method: 'PATCH',
      url: '/api/v1/auth/me',
      headers: auth(token),
      payload: { preferredLanguage: 'de' },
    });
    expect(bad.statusCode).toBe(400);
  });
});

// ---------- Bilingual content ----------

describe('bilingual knowledge content', () => {
  it('creates a system with an Amharic translation and serves both languages', async () => {
    const create = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/systems',
      headers: auth(adminToken),
      payload: {
        name: `Braking System ${RUN}`,
        slug: `braking-${RUN}`,
        description: 'Brakes slow the vehicle.',
        category: 'Safety',
        translations: {
          am: {
            name: 'የፍርግግት ስርዓት',
            description: 'ፍርግግቶች ተሽከርካሪውን ያዘገያሉ።',
          },
        },
      },
    });
    expect(create.statusCode).toBe(201);
    const created = create.json();
    systemId = created.id;
    expect(created.translations).toHaveLength(1);
    expect(created.translations[0].language).toBe('am');
    expect(created.availableLanguages).toEqual(['en', 'am']);

    const en = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems/${systemId}`,
    });
    expect(en.statusCode).toBe(200);
    expect(en.json().name).toBe(`Braking System ${RUN}`);
    expect(en.json().language).toBe('en');

    const am = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems/${systemId}?lang=am`,
    });
    expect(am.statusCode).toBe(200);
    const amBody = am.json();
    expect(amBody.name).toBe('የፍርግግት ስርዓት');
    expect(amBody.description).toBe('ፍርግግቶች ተሽከርካሪውን ያዘገያሉ።');
    expect(amBody.language).toBe('am');
    // Untranslated fields fall back to English per-field.
    expect(amBody.category).toBe('Safety');

    // Accept-Language header works as a fallback selector.
    const viaHeader = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems/${systemId}`,
      headers: { 'accept-language': 'am-ET,am;q=0.9,en;q=0.8' },
    });
    expect(viaHeader.json().name).toBe('የፍርግግት ስርዓት');
  });

  it('falls back to English and reports available languages', async () => {
    const create = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/systems',
      headers: auth(adminToken),
      payload: {
        name: `English Only ${RUN}`,
        slug: `english-only-${RUN}`,
      },
    });
    expect(create.statusCode).toBe(201);
    const id = create.json().id;

    const res = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems/${id}?lang=am`,
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.name).toBe(`English Only ${RUN}`);
    expect(body.language).toBe('en');
    expect(body.availableLanguages).toEqual(['en']);
  });

  it('rejects an unsupported lang parameter', async () => {
    const res = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems?lang=fr`,
    });
    expect(res.statusCode).toBe(400);
  });

  it('edits an existing translation via PATCH', async () => {
    const patch = await inject({
      method: 'PATCH',
      url: `/api/v1/admin/knowledge/systems/${systemId}`,
      headers: auth(adminToken),
      payload: {
        translations: { am: { name: 'የልዩ ፍርግግት ስርዓት' } },
      },
    });
    expect(patch.statusCode).toBe(200);

    const res = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems/${systemId}?lang=am`,
    });
    expect(res.json().name).toBe('የልዩ ፍርግግት ስርዓት');
    // Description translation is preserved (not wiped by partial update).
    expect(res.json().description).toBe('ፍርግግቶች ተሽከርካሪውን ያዘገያሉ።');
  });

  it('finds systems by Amharic name in search', async () => {
    const res = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems?search=${encodeURIComponent('ፍርግግት')}`,
    });
    expect(res.statusCode).toBe(200);
    // Matched via the Amharic translation; default lang returns base fields.
    const match = res
      .json()
      .data.find((s: { slug: string }) => s.slug === `braking-${RUN}`);
    expect(match).toBeTruthy();
    expect(match.name).toBe(`Braking System ${RUN}`);
  });
});

describe('bilingual guides', () => {
  it('creates a guide with Amharic content and serves it localized', async () => {
    const create = await inject({
      method: 'POST',
      url: '/api/v1/admin/guides',
      headers: auth(adminToken),
      payload: {
        title: `Oil Change ${RUN}`,
        content: 'Drain the old oil and refill.',
        category: 'Maintenance',
        translations: {
          am: {
            title: 'የማርቆ ለውጥ',
            summary: 'አሮጌውን ማርቆ አውጥተህ አዲስ አስገባ።',
            content: 'አሮጌውን ማርቆ አውጥተህ አዲስ አስገባ።',
          },
        },
      },
    });
    expect(create.statusCode).toBe(201);
    guideId = create.json().id;

    // Publish so the public endpoint serves it.
    const pub = await inject({
      method: 'PATCH',
      url: `/api/v1/admin/guides/${guideId}/status`,
      headers: auth(adminToken),
      payload: { isPublished: true },
    });
    expect(pub.statusCode).toBe(200);

    const en = await inject({ method: 'GET', url: `/api/v1/guides/${guideId}` });
    expect(en.json().title).toBe(`Oil Change ${RUN}`);
    expect(en.json().language).toBe('en');

    const am = await inject({
      method: 'GET',
      url: `/api/v1/guides/${guideId}?lang=am`,
    });
    expect(am.json().title).toBe('የማርቆ ለውጥ');
    expect(am.json().content).toBe('አሮጌውን ማርቆ አውጥተህ አዲስ አስገባ።');
    expect(am.json().language).toBe('am');
    expect(am.json().availableLanguages).toEqual(['en', 'am']);
  });
});

describe('bilingual imports', () => {
  it('imports Amharic columns into translation rows', async () => {
    const csv = [
      'name,slug,description,nameAm,descriptionAm',
      `Imported System ${RUN},imported-${RUN},English desc,የኢምፖርት ስርዓት,የአማርኛ መግለጫ`,
    ].join('\n');

    const res = await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(adminToken),
      payload: { entityType: 'systems', csv, dryRun: false },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().imported).toBe(1);

    const list = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems?search=${encodeURIComponent('ኢምፖርት')}`,
    });
    const match = list
      .json()
      .data.find((s: { slug: string }) => s.slug === `imported-${RUN}`);
    expect(match).toBeTruthy();

    const detail = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems/${match.id}?lang=am`,
    });
    expect(detail.json().name).toBe('የኢምፖርት ስርዓት');
    expect(detail.json().description).toBe('የአማርኛ መግለጫ');
  });
});
