import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { env } from '../config/index.js';
import { prisma } from '../lib/prisma.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { authenticate, sendError } from '../plugins/auth.js';
import {
  bootstrapOwnerDocSchema,
  bootstrapOwnerSchema,
  changePasswordDocSchema,
  changePasswordSchema,
  loginDocSchema,
  loginSchema,
  registerDocSchema,
  registerSchema,
  updateProfileDocSchema,
  updateProfileSchema,
} from '../schemas/auth.js';

const userSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  isOwner: true,
  preferredLanguage: true,
  createdAt: true,
  preferredVehicle: {
    select: {
      id: true,
      name: true,
      brand: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.UserSelect;

type UserDto = Prisma.UserGetPayload<{ select: typeof userSelect }>;

const toUserDto = (user: UserDto) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  isOwner: user.isOwner,
  preferredLanguage: user.preferredLanguage,
  vehicle: user.preferredVehicle
    ? {
        id: user.preferredVehicle.id,
        name: user.preferredVehicle.name,
        brand: user.preferredVehicle.brand,
      }
    : null,
  createdAt: user.createdAt.toISOString(),
});

const vehicleSelect = {
  id: true,
  name: true,
  brand: { select: { id: true, name: true } },
} as const;

async function findActiveVehicleModel(vehicleModelId: string) {
  return prisma.vehicleModel.findFirst({
    where: {
      id: vehicleModelId,
      isActive: true,
      brand: { isActive: true },
    },
    select: vehicleSelect,
  });
}

const invalidCredentials = {
  statusCode: 401,
  error: 'Unauthorized',
  message: 'Invalid credentials',
};

const userDtoJsonSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    email: { type: ['string', 'null'] },
    phone: { type: ['string', 'null'] },
    role: { type: 'string', enum: ['DRIVER', 'ADMIN'] },
    isOwner: { type: 'boolean' },
    preferredLanguage: { type: 'string', enum: ['en', 'am'] },
    vehicle: {
      type: ['object', 'null'],
      properties: {
        id: { type: 'string', format: 'uuid' },
        name: { type: 'string' },
        brand: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
          },
          required: ['id', 'name'],
        },
      },
      required: ['id', 'name', 'brand'],
    },
    createdAt: { type: 'string', format: 'date-time' },
  },
  required: [
    'id',
    'name',
    'email',
    'phone',
    'role',
    'isOwner',
    'preferredLanguage',
    'vehicle',
    'createdAt',
  ],
};

const authResponseJsonSchema = {
  type: 'object',
  properties: {
    user: userDtoJsonSchema,
    token: { type: 'string', description: 'JWT access token' },
  },
  required: ['user', 'token'],
};

const errorJsonSchema = {
  type: 'object',
  properties: {
    statusCode: { type: 'number' },
    error: { type: 'string' },
    message: { type: 'string' },
  },
  required: ['statusCode', 'error', 'message'],
};

const jsonSchema = (schema: z.ZodType) => {
  const json = z.toJSONSchema(schema, { unrepresentable: 'any' }) as Record<
    string,
    unknown
  >;
  delete json.$schema;
  return json;
};

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post('/register', {
    config: {
      // 30 registrations/min/IP: limits bulk account creation while
      // tolerating shared carrier-grade NAT addresses.
      rateLimit: { max: 30, timeWindow: '1 minute' },
    },
    schema: {
      tags: ['Auth'],
      summary: 'Register a new driver account',
      description:
        'Creates a DRIVER account. Role is always assigned server-side and cannot be set by the client.',
      security: [],
      body: jsonSchema(registerDocSchema),
      response: {
        201: authResponseJsonSchema,
        400: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = registerSchema.parse(request.body);

      const existing = await prisma.user.findFirst({
        where: {
          OR: [
            ...(input.email ? [{ email: input.email }] : []),
            ...(input.phone ? [{ phone: input.phone }] : []),
          ],
        },
        select: { id: true },
      });

      if (existing) {
        return reply.code(409).send({
          statusCode: 409,
          error: 'Conflict',
          message: 'An account with this email or phone already exists',
        });
      }

      const vehicle = await findActiveVehicleModel(input.vehicleModelId);
      if (!vehicle) {
        return reply.code(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Selected vehicle is not available',
        });
      }

      const user = await prisma.user.create({
        data: {
          name: input.name,
          email: input.email,
          phone: input.phone,
          passwordHash: await hashPassword(input.password),
          vehicleModelId: vehicle.id,
          preferredLanguage: input.preferredLanguage ?? 'en',
        },
        select: userSelect,
      });

      const token = app.jwt.sign({ sub: user.id, role: user.role });

      return reply.code(201).send({ user: toUserDto(user), token });
    },
  });

  app.post('/bootstrap-owner', {
    config: {
      // 10 attempts/min/IP: the endpoint is one-time use, so a tight limit
      // is appropriate.
      rateLimit: { max: 10, timeWindow: '1 minute' },
    },
    schema: {
      tags: ['Auth'],
      summary: 'Create the first platform Owner (one-time bootstrap)',
      description:
        'Creates the initial ADMIN account with isOwner = true. Only works while no Owner exists and requires the OWNER_BOOTSTRAP_SECRET env var to be configured; the secret must be sent in the x-owner-bootstrap-secret header. Remove the env var after setup.',
      security: [],
      body: jsonSchema(bootstrapOwnerDocSchema),
      response: {
        201: authResponseJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      // Fail closed: endpoint is inert unless the secret is configured.
      const expected = env.OWNER_BOOTSTRAP_SECRET;
      if (!expected) {
        return sendError(reply, 404, 'Not Found', 'Not found');
      }

      const provided = request.headers['x-owner-bootstrap-secret'];
      const providedStr = Array.isArray(provided) ? provided[0] : provided;
      const providedHash = createHash('sha256')
        .update(providedStr ?? '')
        .digest();
      const expectedHash = createHash('sha256').update(expected).digest();
      if (!timingSafeEqual(providedHash, expectedHash)) {
        return sendError(reply, 401, 'Unauthorized', 'Invalid bootstrap secret');
      }

      const input = bootstrapOwnerSchema.parse(request.body);
      const passwordHash = await hashPassword(input.password);

      // Serializable transaction + partial unique index on isOwner make the
      // "exactly one owner" guarantee safe under concurrent requests.
      let outcome: { kind: 'owner-exists' } | { kind: 'email-exists' } | { kind: 'created'; user: UserDto };
      try {
        outcome = await prisma.$transaction(
          async (tx) => {
            const existingOwner = await tx.user.findFirst({
              where: { isOwner: true },
              select: { id: true },
            });
            if (existingOwner) return { kind: 'owner-exists' } as const;

            const emailTaken = await tx.user.findUnique({
              where: { email: input.email },
              select: { id: true },
            });
            if (emailTaken) return { kind: 'email-exists' } as const;

            const user = await tx.user.create({
              data: {
                name: input.name,
                email: input.email,
                passwordHash,
                role: 'ADMIN',
                isOwner: true,
              },
              select: userSelect,
            });
            return { kind: 'created', user } as const;
          },
          { isolationLevel: 'Serializable' },
        );
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          (error.code === 'P2002' || error.code === 'P2034')
        ) {
          return sendError(
            reply,
            409,
            'Conflict',
            'An owner account already exists or a concurrent request won the race',
          );
        }
        throw error;
      }

      if (outcome.kind === 'owner-exists') {
        return sendError(reply, 409, 'Conflict', 'An owner account already exists');
      }
      if (outcome.kind === 'email-exists') {
        return sendError(reply, 409, 'Conflict', 'An account with this email already exists');
      }

      const token = app.jwt.sign({
        sub: outcome.user.id,
        role: outcome.user.role,
      });
      return reply.code(201).send({ user: toUserDto(outcome.user), token });
    },
  });

  app.post('/login', {
    config: {
      // 10 login attempts/min/IP: brakes credential stuffing without
      // blocking legitimate retries.
      rateLimit: { max: 10, timeWindow: '1 minute' },
    },
    schema: {
      tags: ['Auth'],
      summary: 'Log in with email or phone',
      description:
        'Returns a JWT access token and the user profile. Works for DRIVER and ADMIN accounts.',
      security: [],
      body: jsonSchema(loginDocSchema),
      response: {
        200: authResponseJsonSchema,
        401: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = loginSchema.parse(request.body);
      const isEmail = input.identifier.includes('@');
      const identifier = isEmail
        ? input.identifier.trim().toLowerCase()
        : input.identifier.replace(/[\s\-()]/g, '');

      const user = await prisma.user.findFirst({
        where: isEmail ? { email: identifier } : { phone: identifier },
        select: { ...userSelect, passwordHash: true, isActive: true },
      });

      const passwordOk =
        user !== null && (await verifyPassword(input.password, user.passwordHash));

      if (!user || !passwordOk || !user.isActive) {
        return reply.code(401).send(invalidCredentials);
      }

      const token = app.jwt.sign({ sub: user.id, role: user.role });
      const { passwordHash: _ph, isActive: _ia, ...dto } = user;

      return reply.send({ user: toUserDto(dto), token });
    },
  });

  app.get('/me', {
    schema: {
      tags: ['Auth'],
      summary: 'Get the authenticated user profile',
      security: [{ bearerAuth: [] }],
      response: {
        200: userDtoJsonSchema,
        401: errorJsonSchema,
      },
    },
    preHandler: authenticate,
    handler: async (request) => {
      const user = await prisma.user.findUniqueOrThrow({
        where: { id: request.user.sub },
        select: userSelect,
      });
      return toUserDto(user);
    },
  });

  app.patch('/me', {
    schema: {
      tags: ['Auth'],
      summary: 'Update the authenticated user profile',
      description:
        'Only name, email, phone, preferred vehicle and language preference may be updated. Role, password and account status cannot be changed here.',
      security: [{ bearerAuth: [] }],
      body: jsonSchema(updateProfileDocSchema),
      response: {
        200: userDtoJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    preHandler: authenticate,
    handler: async (request, reply) => {
      const input = updateProfileSchema.parse(request.body);

      if (input.email || input.phone) {
        const conflict = await prisma.user.findFirst({
          where: {
            id: { not: request.user.sub },
            OR: [
              ...(input.email ? [{ email: input.email }] : []),
              ...(input.phone ? [{ phone: input.phone }] : []),
            ],
          },
          select: { id: true },
        });
        if (conflict) {
          return reply.code(409).send({
            statusCode: 409,
            error: 'Conflict',
            message: 'The provided email or phone is already in use',
          });
        }
      }

      if (input.vehicleModelId) {
        const vehicle = await findActiveVehicleModel(input.vehicleModelId);
        if (!vehicle) {
          return reply.code(400).send({
            statusCode: 400,
            error: 'Bad Request',
            message: 'Selected vehicle is not available',
          });
        }
      }

      const user = await prisma.user.update({
        where: { id: request.user.sub },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.email !== undefined ? { email: input.email } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.vehicleModelId !== undefined
            ? { vehicleModelId: input.vehicleModelId }
            : {}),
          ...(input.preferredLanguage !== undefined
            ? { preferredLanguage: input.preferredLanguage }
            : {}),
        },
        select: userSelect,
      });

      return toUserDto(user);
    },
  });

  app.post('/change-password', {
    config: {
      rateLimit: { max: 10, timeWindow: '1 minute' },
    },
    schema: {
      tags: ['Auth'],
      summary: 'Change the authenticated user password',
      description:
        'Requires the current password. The new password must be 8-128 characters.',
      security: [{ bearerAuth: [] }],
      body: jsonSchema(changePasswordDocSchema),
      response: {
        200: {
          type: 'object',
          properties: { message: { type: 'string' } },
          required: ['message'],
        },
        400: errorJsonSchema,
        401: errorJsonSchema,
      },
    },
    preHandler: authenticate,
    handler: async (request, reply) => {
      const input = changePasswordSchema.parse(request.body);

      const user = await prisma.user.findUniqueOrThrow({
        where: { id: request.user.sub },
        select: { passwordHash: true },
      });

      const currentOk = await verifyPassword(
        input.currentPassword,
        user.passwordHash,
      );
      if (!currentOk) {
        return reply.code(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Current password is incorrect',
        });
      }

      await prisma.user.update({
        where: { id: request.user.sub },
        data: { passwordHash: await hashPassword(input.newPassword) },
      });

      return { message: 'Password updated' };
    },
  });
}
