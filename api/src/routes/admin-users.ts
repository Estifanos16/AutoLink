import type { FastifyInstance } from 'fastify';
import { Prisma, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { jsonSchema } from '../lib/json-schema.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { requireOwner, sendError } from '../plugins/auth.js';
import {
  adminStatusDocSchema,
  adminStatusSchema,
  adminUserJsonSchema,
  adminUsersResponseJsonSchema,
  createAdminDocSchema,
  createAdminSchema,
  transferOwnershipDocSchema,
  transferOwnershipResponseJsonSchema,
  transferOwnershipSchema,
} from '../schemas/users.js';
import { errorJsonSchema, uuidSchema } from '../schemas/vehicles.js';

const adminUserSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  isOwner: true,
  isActive: true,
  createdAt: true,
} as const;

type AdminUser = Prisma.UserGetPayload<{ select: typeof adminUserSelect }>;

const toAdminUserDto = (user: AdminUser) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  isOwner: user.isOwner,
  isActive: user.isActive,
  createdAt: user.createdAt.toISOString(),
});

const paramsSchema = {
  type: 'object',
  properties: { id: { type: 'string', format: 'uuid' } },
  required: ['id'],
} as const;

export async function adminUsersRoutes(app: FastifyInstance): Promise<void> {
  // Every route in this plugin is owner-only: regular admins keep their
  // existing content-management abilities but cannot manage accounts.
  app.addHook('preHandler', requireOwner);

  app.get('/users', {
    schema: {
      tags: ['Admin - Users'],
      summary: 'List admin accounts (owner only)',
      description:
        'Returns all ADMIN accounts including the owner flag and active status. Never includes password hashes.',
      security: [{ bearerAuth: [] }],
      response: {
        200: adminUsersResponseJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async () => {
      const users = await prisma.user.findMany({
        where: { role: Role.ADMIN },
        select: adminUserSelect,
        orderBy: { createdAt: 'asc' },
      });
      return users.map(toAdminUserDto);
    },
  });

  app.post('/users', {
    config: {
      rateLimit: { max: 30, timeWindow: '1 minute' },
    },
    schema: {
      tags: ['Admin - Users'],
      summary: 'Create an admin account (owner only)',
      description:
        'Creates an ADMIN account with isOwner = false. Admin accounts cannot be created through public registration.',
      security: [{ bearerAuth: [] }],
      body: jsonSchema(createAdminDocSchema),
      response: {
        201: adminUserJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = createAdminSchema.parse(request.body);

      const existing = await prisma.user.findUnique({
        where: { email: input.email },
        select: { id: true },
      });
      if (existing) {
        return sendError(reply, 409, 'Conflict', 'An account with this email already exists');
      }

      const user = await prisma.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash: await hashPassword(input.password),
          role: Role.ADMIN,
          isOwner: false,
        },
        select: adminUserSelect,
      });

      return reply.code(201).send(toAdminUserDto(user));
    },
  });

  app.patch('/users/:id/status', {
    config: {
      rateLimit: { max: 30, timeWindow: '1 minute' },
    },
    schema: {
      tags: ['Admin - Users'],
      summary: 'Activate or deactivate an admin account (owner only)',
      description:
        'The platform owner can never be deactivated, which guarantees the platform always retains an accessible owner.',
      security: [{ bearerAuth: [] }],
      params: paramsSchema,
      body: jsonSchema(adminStatusDocSchema),
      response: {
        200: adminUserJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const { isActive } = adminStatusSchema.parse(request.body);

      const target = await prisma.user.findUnique({
        where: { id },
        select: adminUserSelect,
      });
      if (!target || target.role !== Role.ADMIN) {
        return sendError(reply, 404, 'Not Found', 'Admin account not found');
      }

      if (target.isOwner && !isActive) {
        return sendError(
          reply,
          400,
          'Bad Request',
          'The platform owner cannot be deactivated',
        );
      }

      const user = await prisma.user.update({
        where: { id },
        data: { isActive },
        select: adminUserSelect,
      });
      return toAdminUserDto(user);
    },
  });

  app.post('/transfer-ownership', {
    config: {
      rateLimit: { max: 10, timeWindow: '1 minute' },
    },
    schema: {
      tags: ['Admin - Users'],
      summary: 'Transfer platform ownership to another admin (owner only)',
      description:
        'Atomically promotes the target ADMIN to Owner and deactivates the previous owner account, revoking their access immediately. Requires the current owner password and confirmation set to "TRANSFER".',
      security: [{ bearerAuth: [] }],
      body: jsonSchema(transferOwnershipDocSchema),
      response: {
        200: transferOwnershipResponseJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = transferOwnershipSchema.parse(request.body);

      const owner = await prisma.user.findUnique({
        where: { id: request.user.sub },
        select: { id: true, isOwner: true, isActive: true, passwordHash: true },
      });
      if (!owner?.isOwner || !owner.isActive) {
        return sendError(reply, 403, 'Forbidden', 'Insufficient permissions');
      }

      const passwordOk = await verifyPassword(input.password, owner.passwordHash);
      if (!passwordOk) {
        return sendError(reply, 400, 'Bad Request', 'Password is incorrect');
      }

      // Serializable transaction: re-verify ownership inside the transaction
      // so a concurrent transfer cannot interleave, then flip ownership and
      // deactivate the outgoing owner in one atomic commit. Because
      // authenticate() re-checks isActive on every request, deactivating the
      // previous owner immediately invalidates all of their JWTs.
      let result:
        | { kind: 'ok'; user: AdminUser }
        | { kind: 'stale-owner' }
        | { kind: 'target'; };
      try {
        result = await prisma.$transaction(
          async (tx) => {
            const current = await tx.user.findUnique({
              where: { id: owner.id },
              select: { isOwner: true, isActive: true },
            });
            if (!current?.isOwner || !current.isActive) {
              return { kind: 'stale-owner' } as const;
            }

            const target = await tx.user.findFirst({
              where: { email: input.email, role: Role.ADMIN, isActive: true },
              select: { id: true },
            });
            if (!target || target.id === owner.id) {
              return { kind: 'target' } as const;
            }

            // Clear the old owner's flag first so the partial unique index
            // never observes two owners.
            await tx.user.update({
              where: { id: owner.id },
              data: { isOwner: false, isActive: false },
            });
            const promoted = await tx.user.update({
              where: { id: target.id },
              data: { isOwner: true },
              select: adminUserSelect,
            });
            return { kind: 'ok', user: promoted } as const;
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
            'Ownership changed concurrently, please retry',
          );
        }
        throw error;
      }

      if (result.kind === 'stale-owner') {
        return sendError(reply, 403, 'Forbidden', 'Insufficient permissions');
      }
      if (result.kind === 'target') {
        return sendError(
          reply,
          404,
          'Not Found',
          'No active admin account found with that email',
        );
      }

      return {
        message: 'Ownership transferred successfully',
        user: toAdminUserDto(result.user),
      };
    },
  });
}
