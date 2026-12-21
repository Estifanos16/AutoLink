import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { Role } from '@prisma/client';
import { buildApp } from '../src/app.js';
import { env } from '../src/config/index.js';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/password.js';

let app: FastifyInstance;

const BOOTSTRAP_SECRET = 'vitest-bootstrap-secret-not-a-real-credential';
const PASSWORD = 'correct-horse-battery';

// Unique IP per call so per-IP rate limits never leak between tests.
let ipCounter = 0;
function nextIp() {
  ipCounter += 1;
  return `10.240.${Math.floor(ipCounter / 250)}.${ipCounter % 250}`;
}

interface InjectOpts {
  method: string;
  url: string;
  headers?: Record<string, string>;
  payload?: unknown;
  ip?: string;
}

interface InjectResponse {
  statusCode: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  json(): any;
  body: string;
}

function inject(options: InjectOpts): Promise<InjectResponse> {
  const { ip, ...rest } = options;
  return app.inject({
    ...(rest as Record<string, unknown>),
    remoteAddress: ip ?? nextIp(),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any) as unknown as Promise<InjectResponse>;
}

function bootstrap(
  body: Record<string, unknown>,
  opts: { secret?: string | null; ip?: string } = {},
) {
  const headers: Record<string, string> = {};
  if (opts.secret !== null) {
    headers['x-owner-bootstrap-secret'] = opts.secret ?? BOOTSTRAP_SECRET;
  }
  return inject({
    method: 'POST',
    url: '/api/v1/auth/bootstrap-owner',
    headers,
    payload: body,
    ip: opts.ip,
  });
}

const validBootstrapBody = {
  name: 'Platform Owner',
  email: 'owner@example.com',
  password: PASSWORD,
};

async function login(identifier: string, password: string) {
  const res = await inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    payload: { identifier, password },
  });
  return res;
}

async function createAdminDirect(
  email: string,
  opts: { isOwner?: boolean; isActive?: boolean; name?: string } = {},
) {
  return prisma.user.create({
    data: {
      name: opts.name ?? email,
      email,
      passwordHash: await hashPassword(PASSWORD),
      role: Role.ADMIN,
      isOwner: opts.isOwner ?? false,
      isActive: opts.isActive ?? true,
    },
  });
}

async function bootstrapOwner(
  email = 'owner@example.com',
  name = 'Platform Owner',
) {
  const res = await bootstrap({ name, email, password: PASSWORD });
  expect(res.statusCode).toBe(201);
  return res.json().user as { id: string; email: string; isOwner: boolean };
}

beforeAll(async () => {
  app = await buildApp();
  env.OWNER_BOOTSTRAP_SECRET = BOOTSTRAP_SECRET;
});

afterAll(async () => {
  env.OWNER_BOOTSTRAP_SECRET = undefined;
  await app.close();
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.user.deleteMany({});
});

describe('POST /api/v1/auth/bootstrap-owner', () => {
  it('creates the first owner as an active ADMIN with isOwner', async () => {
    const res = await bootstrap(validBootstrapBody);
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.user.role).toBe('ADMIN');
    expect(body.user.isOwner).toBe(true);
    expect(body.user.email).toBe('owner@example.com');
    expect(JSON.stringify(body)).not.toContain('passwordHash');

    const stored = await prisma.user.findUniqueOrThrow({
      where: { email: 'owner@example.com' },
    });
    expect(stored.role).toBe(Role.ADMIN);
    expect(stored.isOwner).toBe(true);
    expect(stored.isActive).toBe(true);
    expect(stored.passwordHash).toMatch(/^v1\$scrypt\$/);
  });

  it('fails closed when OWNER_BOOTSTRAP_SECRET is not configured', async () => {
    env.OWNER_BOOTSTRAP_SECRET = undefined;
    try {
      const res = await bootstrap(validBootstrapBody);
      expect(res.statusCode).toBe(404);
      expect(await prisma.user.count({ where: { isOwner: true } })).toBe(0);
    } finally {
      env.OWNER_BOOTSTRAP_SECRET = BOOTSTRAP_SECRET;
    }
  });

  it('rejects a missing or incorrect secret', async () => {
    const missing = await bootstrap(validBootstrapBody, { secret: null });
    expect(missing.statusCode).toBe(401);

    const wrong = await bootstrap(validBootstrapBody, { secret: 'wrong-secret' });
    expect(wrong.statusCode).toBe(401);
    expect(await prisma.user.count()).toBe(0);
  });

  it('rejects invalid input', async () => {
    const res = await bootstrap({ name: '', email: 'bad', password: 'short' });
    expect(res.statusCode).toBe(400);
  });

  it('cannot be used twice once an owner exists', async () => {
    await bootstrapOwner();
    const res = await bootstrap({
      name: 'Second Owner',
      email: 'second@example.com',
      password: PASSWORD,
    });
    expect(res.statusCode).toBe(409);
    expect(await prisma.user.count({ where: { isOwner: true } })).toBe(1);
  });

  it('rejects an email already registered to another account', async () => {
    await prisma.user.create({
      data: {
        name: 'Driver',
        email: 'owner@example.com',
        passwordHash: await hashPassword(PASSWORD),
        role: Role.DRIVER,
      },
    });
    const res = await bootstrap(validBootstrapBody);
    expect(res.statusCode).toBe(409);
    expect(await prisma.user.count({ where: { isOwner: true } })).toBe(0);
  });

  it('concurrent bootstrap requests cannot create multiple owners', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        bootstrap({
          name: `Owner ${i}`,
          email: `owner${i}@example.com`,
          password: PASSWORD,
        }),
      ),
    );
    const statuses = results.map((r) => r.statusCode).sort();
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.every((s) => s === 201 || s === 409)).toBe(true);
    expect(await prisma.user.count({ where: { isOwner: true } })).toBe(1);
  });
});

describe('public registration privilege escalation', () => {
  it('cannot create an ADMIN or OWNER account', async () => {
    const brand = await prisma.vehicleBrand.upsert({
      where: { name: 'OwnBrand' },
      update: {},
      create: { name: 'OwnBrand' },
    });
    const model = await prisma.vehicleModel.upsert({
      where: { brandId_name: { brandId: brand.id, name: 'OwnModel' } },
      update: {},
      create: { name: 'OwnModel', brandId: brand.id },
    });
    const res = await inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        name: 'Sneaky',
        email: 'sneaky@example.com',
        password: PASSWORD,
        vehicleModelId: model.id,
        role: 'ADMIN',
        isOwner: true,
      },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().user.role).toBe('DRIVER');
    expect(res.json().user.isOwner).toBe(false);

    const stored = await prisma.user.findUniqueOrThrow({
      where: { email: 'sneaky@example.com' },
    });
    expect(stored.role).toBe(Role.DRIVER);
    expect(stored.isOwner).toBe(false);
  });
});

describe('owner-only admin management', () => {
  async function ownerHeaders() {
    await bootstrapOwner();
    const res = await login('owner@example.com', PASSWORD);
    expect(res.statusCode).toBe(200);
    return { authorization: `Bearer ${res.json().token}` };
  }

  async function adminHeaders(email: string) {
    await createAdminDirect(email);
    const res = await login(email, PASSWORD);
    expect(res.statusCode).toBe(200);
    return { authorization: `Bearer ${res.json().token}` };
  }

  it('owner can list admin accounts without password hashes', async () => {
    const headers = await ownerHeaders();
    await createAdminDirect('admin1@example.com');

    const res = await inject({ method: 'GET', url: '/api/v1/admin/users', headers });
    expect(res.statusCode).toBe(200);
    const users = res.json();
    expect(users).toHaveLength(2);
    const owner = users.find((u: { isOwner: boolean }) => u.isOwner);
    expect(owner.email).toBe('owner@example.com');
    expect(JSON.stringify(users)).not.toContain('passwordHash');
  });

  it('owner can create an admin account', async () => {
    const headers = await ownerHeaders();
    const res = await inject({
      method: 'POST',
      url: '/api/v1/admin/users',
      headers,
      payload: {
        name: 'New Admin',
        email: 'newadmin@example.com',
        password: PASSWORD,
      },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().role).toBe('ADMIN');
    expect(res.json().isOwner).toBe(false);
    expect(res.json().isActive).toBe(true);

    const loginRes = await login('newadmin@example.com', PASSWORD);
    expect(loginRes.statusCode).toBe(200);
    expect(loginRes.json().user.role).toBe('ADMIN');
    expect(loginRes.json().user.isOwner).toBe(false);
  });

  it('rejects duplicate admin email', async () => {
    const headers = await ownerHeaders();
    await createAdminDirect('dup@example.com');
    const res = await inject({
      method: 'POST',
      url: '/api/v1/admin/users',
      headers,
      payload: { name: 'Dup', email: 'dup@example.com', password: PASSWORD },
    });
    expect(res.statusCode).toBe(409);
  });

  it('owner can deactivate and reactivate an admin', async () => {
    const headers = await ownerHeaders();
    const admin = await createAdminDirect('toggle@example.com');

    const off = await inject({
      method: 'PATCH',
      url: `/api/v1/admin/users/${admin.id}/status`,
      headers,
      payload: { isActive: false },
    });
    expect(off.statusCode).toBe(200);
    expect(off.json().isActive).toBe(false);

    // Deactivated admin can no longer log in.
    expect((await login('toggle@example.com', PASSWORD)).statusCode).toBe(401);

    const on = await inject({
      method: 'PATCH',
      url: `/api/v1/admin/users/${admin.id}/status`,
      headers,
      payload: { isActive: true },
    });
    expect(on.statusCode).toBe(200);
    expect(on.json().isActive).toBe(true);
  });

  it('owner cannot deactivate the owner account', async () => {
    const headers = await ownerHeaders();
    const owner = await prisma.user.findUniqueOrThrow({
      where: { email: 'owner@example.com' },
    });
    const res = await inject({
      method: 'PATCH',
      url: `/api/v1/admin/users/${owner.id}/status`,
      headers,
      payload: { isActive: false },
    });
    expect(res.statusCode).toBe(400);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: owner.id } })).isActive,
    ).toBe(true);
  });

  it('regular admin cannot use owner-only endpoints', async () => {
    await bootstrapOwner();
    const headers = await adminHeaders('regular@example.com');

    for (const [method, url, payload] of [
      ['GET', '/api/v1/admin/users', undefined],
      [
        'POST',
        '/api/v1/admin/users',
        { name: 'X', email: 'x@example.com', password: PASSWORD },
      ],
      [
        'PATCH',
        '/api/v1/admin/users/00000000-0000-4000-8000-000000000000/status',
        { isActive: false },
      ],
      [
        'POST',
        '/api/v1/admin/transfer-ownership',
        { email: 'regular@example.com', password: PASSWORD, confirmation: 'TRANSFER' },
      ],
    ] as const) {
      const res = await inject({ method, url, headers, payload });
      expect(res.statusCode).toBe(403);
    }
  });

  it('driver cannot use owner-only endpoints', async () => {
    await bootstrapOwner();
    const brand = await prisma.vehicleBrand.upsert({
      where: { name: 'DrvBrand' },
      update: {},
      create: { name: 'DrvBrand' },
    });
    const model = await prisma.vehicleModel.upsert({
      where: { brandId_name: { brandId: brand.id, name: 'DrvModel' } },
      update: {},
      create: { name: 'DrvModel', brandId: brand.id },
    });
    const res = await inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        name: 'Driver',
        email: 'driver@example.com',
        password: PASSWORD,
        vehicleModelId: model.id,
      },
    });
    const headers = { authorization: `Bearer ${res.json().token}` };
    const denied = await inject({
      method: 'GET',
      url: '/api/v1/admin/users',
      headers,
    });
    expect(denied.statusCode).toBe(403);
  });

  it('regular admin retains existing admin access', async () => {
    await bootstrapOwner();
    const headers = await adminHeaders('staff@example.com');
    const res = await inject({ method: 'GET', url: '/api/v1/admin/stats', headers });
    expect(res.statusCode).toBe(200);
  });
});

describe('POST /api/v1/admin/transfer-ownership', () => {
  async function ownerHeaders() {
    await bootstrapOwner();
    const res = await login('owner@example.com', PASSWORD);
    return { authorization: `Bearer ${res.json().token}` };
  }

  function transfer(
    headers: Record<string, string>,
    body: Record<string, unknown>,
  ) {
    return inject({
      method: 'POST',
      url: '/api/v1/admin/transfer-ownership',
      headers,
      payload: body,
    });
  }

  const validTransfer = {
    email: 'heir@example.com',
    password: PASSWORD,
    confirmation: 'TRANSFER',
  };

  it('rejects an incorrect owner password', async () => {
    const headers = await ownerHeaders();
    await createAdminDirect('heir@example.com');
    const res = await transfer(headers, { ...validTransfer, password: 'wrong' });
    expect(res.statusCode).toBe(400);
  });

  it('rejects a missing or wrong confirmation value', async () => {
    const headers = await ownerHeaders();
    await createAdminDirect('heir@example.com');
    const res = await transfer(headers, { ...validTransfer, confirmation: 'yes' });
    expect(res.statusCode).toBe(400);
    const missing = await transfer(headers, {
      email: validTransfer.email,
      password: PASSWORD,
    });
    expect(missing.statusCode).toBe(400);
  });

  it('rejects transfer to an unknown or non-admin email', async () => {
    const headers = await ownerHeaders();
    const unknown = await transfer(headers, {
      ...validTransfer,
      email: 'ghost@example.com',
    });
    expect(unknown.statusCode).toBe(404);

    await prisma.user.create({
      data: {
        name: 'Driver',
        email: 'driver-target@example.com',
        passwordHash: await hashPassword(PASSWORD),
        role: Role.DRIVER,
      },
    });
    const driver = await transfer(headers, {
      ...validTransfer,
      email: 'driver-target@example.com',
    });
    expect(driver.statusCode).toBe(404);
  });

  it('rejects transfer to an inactive admin', async () => {
    const headers = await ownerHeaders();
    await createAdminDirect('inactive@example.com', { isActive: false });
    const res = await transfer(headers, {
      ...validTransfer,
      email: 'inactive@example.com',
    });
    expect(res.statusCode).toBe(404);
  });

  it('rejects transfer to the current owner', async () => {
    const headers = await ownerHeaders();
    const res = await transfer(headers, {
      ...validTransfer,
      email: 'owner@example.com',
    });
    expect(res.statusCode).toBe(404);
  });

  it('transfers ownership atomically and revokes the previous owner', async () => {
    const headers = await ownerHeaders();
    const heir = await createAdminDirect('heir@example.com', { name: 'Heir Admin' });
    const oldOwner = await prisma.user.findUniqueOrThrow({
      where: { email: 'owner@example.com' },
    });

    const res = await transfer(headers, validTransfer);
    expect(res.statusCode).toBe(200);
    expect(res.json().user.isOwner).toBe(true);
    expect(res.json().user.email).toBe('heir@example.com');

    const oldAfter = await prisma.user.findUniqueOrThrow({
      where: { id: oldOwner.id },
    });
    expect(oldAfter.isOwner).toBe(false);
    expect(oldAfter.isActive).toBe(false);
    expect(oldAfter.role).toBe(Role.ADMIN);

    const newAfter = await prisma.user.findUniqueOrThrow({ where: { id: heir.id } });
    expect(newAfter.isOwner).toBe(true);
    expect(newAfter.isActive).toBe(true);

    // Exactly one owner exists.
    expect(await prisma.user.count({ where: { isOwner: true } })).toBe(1);

    // The previous owner's existing JWT is dead: authenticate() re-checks
    // isActive against the database on every request.
    const oldTokenRes = await inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers,
    });
    expect(oldTokenRes.statusCode).toBe(401);
    const oldAdminRes = await inject({
      method: 'GET',
      url: '/api/v1/admin/users',
      headers,
    });
    expect(oldAdminRes.statusCode).toBe(401);
    expect((await login('owner@example.com', PASSWORD)).statusCode).toBe(401);

    // The new owner can log in and uses owner endpoints.
    const newLogin = await login('heir@example.com', PASSWORD);
    expect(newLogin.statusCode).toBe(200);
    const newHeaders = { authorization: `Bearer ${newLogin.json().token}` };
    const users = await inject({
      method: 'GET',
      url: '/api/v1/admin/users',
      headers: newHeaders,
    });
    expect(users.statusCode).toBe(200);
    expect(
      users.json().filter((u: { isOwner: boolean }) => u.isOwner),
    ).toHaveLength(1);
  });

  it('new owner can manage admins but old owner stays deactivated', async () => {
    const headers = await ownerHeaders();
    await createAdminDirect('heir@example.com');
    await createAdminDirect('third@example.com');

    await transfer(headers, validTransfer);

    const newLogin = await login('heir@example.com', PASSWORD);
    const newHeaders = { authorization: `Bearer ${newLogin.json().token}` };

    const third = await prisma.user.findUniqueOrThrow({
      where: { email: 'third@example.com' },
    });
    const deactivate = await inject({
      method: 'PATCH',
      url: `/api/v1/admin/users/${third.id}/status`,
      headers: newHeaders,
      payload: { isActive: false },
    });
    expect(deactivate.statusCode).toBe(200);
    expect(deactivate.json().isActive).toBe(false);
  });
});
