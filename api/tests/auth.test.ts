import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { Role } from '@prisma/client';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword, verifyPassword } from '../src/lib/password.js';
import { requireRole } from '../src/plugins/auth.js';

let app: FastifyInstance;
let testModelId: string;
let inactiveModelId: string;

const PASSWORD = 'correct-horse-battery';

function payloadOf(token: string): { sub: string; role: 'DRIVER' | 'ADMIN' } {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
}

async function register(body: Record<string, unknown>) {
  return app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    payload: { vehicleModelId: testModelId, ...body },
  });
}

async function login(identifier: string, password: string) {
  return app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    payload: { identifier, password },
  });
}

beforeAll(async () => {
  app = await buildApp();

  const brand = await prisma.vehicleBrand.upsert({
    where: { name: 'AuthTestBrand' },
    update: {},
    create: { name: 'AuthTestBrand' },
  });
  const model = await prisma.vehicleModel.upsert({
    where: { brandId_name: { brandId: brand.id, name: 'AuthTestModel' } },
    update: {},
    create: { name: 'AuthTestModel', brandId: brand.id },
  });
  testModelId = model.id;

  const inactiveBrand = await prisma.vehicleBrand.upsert({
    where: { name: 'AuthInactiveBrand' },
    update: {},
    create: { name: 'AuthInactiveBrand', isActive: false },
  });
  const inactiveModel = await prisma.vehicleModel.upsert({
    where: {
      brandId_name: { brandId: inactiveBrand.id, name: 'InactiveModel' },
    },
    update: {},
    create: {
      name: 'InactiveModel',
      brandId: inactiveBrand.id,
      isActive: false,
    },
  });
  inactiveModelId = inactiveModel.id;
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.user.deleteMany({});
});

describe('POST /api/v1/auth/register', () => {
  it('registers a driver with email and returns DTO + token', async () => {
    const res = await register({
      name: 'Test Driver',
      email: 'Driver@Example.com',
      password: PASSWORD,
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.user.role).toBe('DRIVER');
    expect(body.user.email).toBe('driver@example.com');
    expect(body.user.vehicle).toEqual({
      id: testModelId,
      name: 'AuthTestModel',
      brand: { id: expect.any(String), name: 'AuthTestBrand' },
    });
    expect(body.token).toBeTypeOf('string');
    expect(JSON.stringify(body)).not.toContain('passwordHash');
  });

  it('rejects registration without a vehicle model', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        name: 'No Vehicle',
        email: 'novehicle@example.com',
        password: PASSWORD,
      },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects registration with an unknown vehicle model', async () => {
    const res = await register({
      name: 'Bad Vehicle',
      email: 'badvehicle@example.com',
      password: PASSWORD,
      vehicleModelId: '00000000-0000-4000-8000-000000000000',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().message).toBe('Selected vehicle is not available');
  });

  it('rejects registration with an inactive vehicle model', async () => {
    const res = await register({
      name: 'Inactive Vehicle',
      email: 'inactiveveh@example.com',
      password: PASSWORD,
      vehicleModelId: inactiveModelId,
    });
    expect(res.statusCode).toBe(400);
  });

  it('registers a driver with phone only', async () => {
    const res = await register({
      name: 'Phone Driver',
      phone: '+251 911 223 344',
      password: PASSWORD,
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().user.phone).toBe('+251911223344');
  });

  it('rejects registration without email and phone', async () => {
    const res = await register({ name: 'No Contact', password: PASSWORD });
    expect(res.statusCode).toBe(400);
  });

  it('rejects duplicate email', async () => {
    await register({ name: 'First', email: 'dup@example.com', password: PASSWORD });
    const res = await register({
      name: 'Second',
      email: 'dup@example.com',
      password: PASSWORD,
    });
    expect(res.statusCode).toBe(409);
  });

  it('rejects duplicate phone', async () => {
    await register({ name: 'First', phone: '+251911000001', password: PASSWORD });
    const res = await register({
      name: 'Second',
      phone: '+251911000001',
      password: PASSWORD,
    });
    expect(res.statusCode).toBe(409);
  });

  it('cannot create an ADMIN via registration', async () => {
    const res = await register({
      name: 'Sneaky',
      email: 'sneaky@example.com',
      password: PASSWORD,
      role: 'ADMIN',
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().user.role).toBe('DRIVER');
    expect(payloadOf(res.json().token).role).toBe('DRIVER');
  });

  it('stores only a versioned scrypt hash, never plaintext', async () => {
    await register({ name: 'Hash Check', email: 'hash@example.com', password: PASSWORD });
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: 'hash@example.com' },
    });
    expect(user.passwordHash).toMatch(/^v1\$scrypt\$/);
    expect(user.passwordHash).not.toContain(PASSWORD);
  });
});

describe('POST /api/v1/auth/login', () => {
  it('logs in with email', async () => {
    await register({ name: 'Email Login', email: 'login@example.com', password: PASSWORD });
    const res = await login('LOGIN@example.com', PASSWORD);
    expect(res.statusCode).toBe(200);
    expect(res.json().token).toBeTypeOf('string');
    expect(res.json().user.email).toBe('login@example.com');
  });

  it('logs in with phone', async () => {
    await register({ name: 'Phone Login', phone: '+251911222333', password: PASSWORD });
    const res = await login('+251 911 222 333', PASSWORD);
    expect(res.statusCode).toBe(200);
    expect(res.json().user.phone).toBe('+251911222333');
  });

  it('rejects incorrect password with generic error', async () => {
    await register({ name: 'Wrong Pw', email: 'wrong@example.com', password: PASSWORD });
    const res = await login('wrong@example.com', 'not-the-password');
    expect(res.statusCode).toBe(401);
    expect(res.json().message).toBe('Invalid credentials');
  });

  it('rejects unknown account', async () => {
    const res = await login('ghost@example.com', PASSWORD);
    expect(res.statusCode).toBe(401);
    expect(res.json().message).toBe('Invalid credentials');
  });

  it('rejects inactive account', async () => {
    const reg = await register({
      name: 'Inactive',
      email: 'inactive@example.com',
      password: PASSWORD,
    });
    const { sub } = payloadOf(reg.json().token);
    await prisma.user.update({ where: { id: sub }, data: { isActive: false } });

    const res = await login('inactive@example.com', PASSWORD);
    expect(res.statusCode).toBe(401);
    expect(res.json().message).toBe('Invalid credentials');
  });

  it('admin login returns ADMIN role in token', async () => {
    await prisma.user.create({
      data: {
        name: 'Admin',
        email: 'admin@example.com',
        passwordHash: await hashPassword(PASSWORD),
        role: Role.ADMIN,
      },
    });
    const res = await login('admin@example.com', PASSWORD);
    expect(res.statusCode).toBe(200);
    expect(res.json().user.role).toBe('ADMIN');
    expect(payloadOf(res.json().token).role).toBe('ADMIN');
  });
});

describe('GET/PATCH /api/v1/auth/me', () => {
  async function authHeaders() {
    const res = await register({
      name: 'Profile User',
      email: 'profile@example.com',
      password: PASSWORD,
    });
    return { authorization: `Bearer ${res.json().token}` };
  }

  it('returns profile with valid JWT', async () => {
    const headers = await authHeaders();
    const res = await app.inject({ method: 'GET', url: '/api/v1/auth/me', headers });
    expect(res.statusCode).toBe(200);
    expect(res.json().email).toBe('profile@example.com');
    expect(JSON.stringify(res.json())).not.toContain('passwordHash');
  });

  it('rejects missing JWT', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/auth/me' });
    expect(res.statusCode).toBe(401);
  });

  it('rejects invalid JWT', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: 'Bearer not.a.real.token' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('rejects expired JWT', async () => {
    const headers = await authHeaders();
    const payload = payloadOf(headers.authorization.slice(7));
    const expired = app.jwt.sign(payload, { expiresIn: '1ms' });
    await new Promise((r) => setTimeout(r, 50));
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${expired}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('updates allowed profile fields', async () => {
    const headers = await authHeaders();
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/v1/auth/me',
      headers,
      payload: { name: 'Updated Name', phone: '+251911999888' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().name).toBe('Updated Name');
    expect(res.json().phone).toBe('+251911999888');
  });

  it('rejects profile update to a taken email', async () => {
    await register({ name: 'Other', email: 'other@example.com', password: PASSWORD });
    const headers = await authHeaders();
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/v1/auth/me',
      headers,
      payload: { email: 'other@example.com' },
    });
    expect(res.statusCode).toBe(409);
  });

  it('updates and clears the preferred vehicle', async () => {
    const headers = await authHeaders();

    const set = await app.inject({
      method: 'PATCH',
      url: '/api/v1/auth/me',
      headers,
      payload: { vehicleModelId: testModelId },
    });
    expect(set.statusCode).toBe(200);
    expect(set.json().vehicle.id).toBe(testModelId);

    const cleared = await app.inject({
      method: 'PATCH',
      url: '/api/v1/auth/me',
      headers,
      payload: { vehicleModelId: null },
    });
    expect(cleared.statusCode).toBe(200);
    expect(cleared.json().vehicle).toBeNull();
  });

  it('rejects an unavailable preferred vehicle', async () => {
    const headers = await authHeaders();
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/v1/auth/me',
      headers,
      payload: { vehicleModelId: inactiveModelId },
    });
    expect(res.statusCode).toBe(400);
  });

  it('ignores attempts to change role or sensitive fields', async () => {
    const headers = await authHeaders();
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/v1/auth/me',
      headers,
      payload: { role: 'ADMIN', isActive: false, passwordHash: 'x', name: 'Still Driver' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().role).toBe('DRIVER');
    expect(res.json().name).toBe('Still Driver');

    const me = await app.inject({ method: 'GET', url: '/api/v1/auth/me', headers });
    expect(me.json().role).toBe('DRIVER');
  });
});

describe('security hardening', () => {
  it('rate limits login attempts per IP', async () => {
    const ip = '10.77.0.1';
    let lastStatus = 0;
    for (let i = 0; i < 11; i++) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        remoteAddress: ip,
        payload: { identifier: 'nobody@example.com', password: 'wrong' },
      });
      lastStatus = res.statusCode;
    }
    expect(lastStatus).toBe(429);
  });

  it('uses the current database role, not the stale JWT claim', async () => {
    const reg = await register({
      name: 'Role Fresh',
      email: 'rolefresh@example.com',
      password: PASSWORD,
    });
    const { sub } = payloadOf(reg.json().token);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: sub } });

    // Promote in DB after the token was issued; JWT still claims DRIVER.
    await prisma.user.update({ where: { id: sub }, data: { role: Role.ADMIN } });

    const request = {
      jwtVerify: async () => {},
      user: { sub: user.id, role: 'DRIVER' }, // stale claim
    } as { jwtVerify: () => Promise<void>; user: { sub: string; role: string } };

    const reply = {
      sent: false,
      code(c: number) {
        (this as { statusCode?: number }).statusCode = c;
        return this;
      },
      send(body: unknown) {
        this.sent = true;
        (this as { body?: unknown }).body = body;
        return this;
      },
    };

    await requireRole(Role.ADMIN)(
      request as never,
      reply as never,
    );
    expect(reply.sent).toBe(false);
    expect(request.user.role).toBe('ADMIN'); // refreshed from DB
  });

  it('blocks a demoted admin even though the JWT still claims ADMIN', async () => {
    const admin = await prisma.user.create({
      data: {
        name: 'Demoted',
        email: 'demoted@example.com',
        passwordHash: await hashPassword(PASSWORD),
        role: Role.ADMIN,
      },
    });
    await prisma.user.update({
      where: { id: admin.id },
      data: { role: Role.DRIVER },
    });

    const request = {
      jwtVerify: async () => {},
      user: { sub: admin.id, role: 'ADMIN' }, // stale claim
    } as never;

    const reply = {
      sent: false,
      statusCode: undefined as number | undefined,
      code(c: number) {
        this.statusCode = c;
        return this;
      },
      send() {
        this.sent = true;
        return this;
      },
    };

    await requireRole(Role.ADMIN)(request, reply as never);
    expect(reply.sent).toBe(true);
    expect(reply.statusCode).toBe(403);
  });
});

describe('POST /api/v1/auth/change-password', () => {
  async function authHeaders() {
    const res = await register({
      name: 'Pw User',
      email: 'pwchange@example.com',
      password: PASSWORD,
    });
    return { authorization: `Bearer ${res.json().token}` };
  }

  function changePassword(headers: Record<string, string>, payload: Record<string, unknown>) {
    return app.inject({
      method: 'POST',
      url: '/api/v1/auth/change-password',
      headers,
      payload,
    });
  }

  it('changes the password and allows login with the new one', async () => {
    const headers = await authHeaders();
    const res = await changePassword(headers, {
      currentPassword: PASSWORD,
      newPassword: 'brand-new-password',
    });
    expect(res.statusCode).toBe(200);

    expect((await login('pwchange@example.com', PASSWORD)).statusCode).toBe(401);
    const relogin = await login('pwchange@example.com', 'brand-new-password');
    expect(relogin.statusCode).toBe(200);
  });

  it('rejects an incorrect current password', async () => {
    const headers = await authHeaders();
    const res = await changePassword(headers, {
      currentPassword: 'wrong-password',
      newPassword: 'brand-new-password',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().message).toBe('Current password is incorrect');
  });

  it('rejects a too-short new password', async () => {
    const headers = await authHeaders();
    const res = await changePassword(headers, {
      currentPassword: PASSWORD,
      newPassword: 'short',
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects unauthenticated requests', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/change-password',
      payload: { currentPassword: PASSWORD, newPassword: 'brand-new-password' },
    });
    expect(res.statusCode).toBe(401);
  });
});

describe('verifyPassword hardening', () => {
  const validSalt = Buffer.alloc(16, 7).toString('base64');
  const validHash = Buffer.alloc(64, 9).toString('base64');

  it('rejects malformed stored hashes', async () => {
    for (const bad of [
      'not-a-hash',
      'v2$scrypt$16384$8$1$' + validSalt + '$' + validHash,
      'v1$argon2$16384$8$1$' + validSalt + '$' + validHash,
      'v1$scrypt$abc$8$1$' + validSalt + '$' + validHash,
      'v1$scrypt$16384$8$1$short$' + validHash,
      'v1$scrypt$16384$8$1$' + validSalt + '$c2hvcnQ=',
      'v1$scrypt$16384$8',
      '',
    ]) {
      expect(await verifyPassword('anything', bad)).toBe(false);
    }
  });

  it('rejects excessive scrypt parameters without heavy computation', async () => {
    const hugeN = 'v1$scrypt$1073741824$8$1$' + validSalt + '$' + validHash;
    const start = Date.now();
    expect(await verifyPassword('anything', hugeN)).toBe(false);
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it('rejects non-power-of-two and out-of-range N', async () => {
    for (const n of ['1000', '16385', '999999999999']) {
      const bad = `v1$scrypt$${n}$8$1$${validSalt}$${validHash}`;
      expect(await verifyPassword('anything', bad)).toBe(false);
    }
  });

  it('still verifies a genuine hash correctly', async () => {
    const stored = await hashPassword(PASSWORD);
    expect(await verifyPassword(PASSWORD, stored)).toBe(true);
    expect(await verifyPassword('wrong', stored)).toBe(false);
  });
});

describe('requireRole guard', () => {
  function mockReply() {
    const reply: Record<string, unknown> = { sent: false };
    reply.code = (c: number) => {
      reply.statusCode = c;
      return reply;
    };
    reply.send = (body: unknown) => {
      reply.sent = true;
      reply.body = body;
      return reply;
    };
    return reply as never;
  }

  it('blocks DRIVER from ADMIN-only guard', async () => {
    const reg = await register({
      name: 'Guard Driver',
      email: 'guard@example.com',
      password: PASSWORD,
    });
    const user = await prisma.user.findFirstOrThrow({
      where: { email: 'guard@example.com' },
    });
    const request = {
      jwtVerify: async () => {},
      user: { sub: user.id, role: 'DRIVER' },
    } as never;

    const reply = mockReply();
    await requireRole(Role.ADMIN)(request, reply);
    expect((reply as { statusCode?: number }).statusCode).toBe(403);
    expect(reg.statusCode).toBe(201);
  });

  it('allows ADMIN through ADMIN-only guard', async () => {
    const admin = await prisma.user.create({
      data: {
        name: 'Guard Admin',
        email: 'guardadmin@example.com',
        passwordHash: await hashPassword(PASSWORD),
        role: Role.ADMIN,
      },
    });
    const request = {
      jwtVerify: async () => {},
      user: { sub: admin.id, role: 'ADMIN' },
    } as never;

    const reply = mockReply();
    await requireRole(Role.ADMIN)(request, reply);
    expect((reply as { sent: boolean }).sent).toBe(false);
  });
});
