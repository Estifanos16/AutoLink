import type { FastifyInstance } from 'fastify';
import { AssistanceStatus, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { jsonSchema, paginationMeta } from '../lib/json-schema.js';
import { requireRole, sendError } from '../plugins/auth.js';
import {
  adminAssistanceRequestJsonSchema,
  adminListDocSchema,
  adminRequestListQuerySchema,
  assistanceRequestJsonSchema,
  assistanceStatusDocSchema,
  assistanceStatusUpdateSchema,
  errorJsonSchema,
  paginatedAdminAssistanceResponse,
} from '../schemas/assistance.js';
import { uuidSchema } from '../schemas/vehicles.js';

const adminSelect = {
  id: true,
  description: true,
  status: true,
  driverId: true,
  createdAt: true,
  updatedAt: true,
  driver: { select: { id: true, name: true, phone: true } },
} as const;

export async function adminAssistanceRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireRole(Role.ADMIN));

  app.get('/', {
    schema: {
      tags: ['Admin - Assistance Requests'],
      summary: 'List all assistance requests (admin)',
      description:
        'Returns all assistance requests with optional status and driverId filters and pagination. Includes a driver summary.',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(adminListDocSchema),
      response: {
        200: paginatedAdminAssistanceResponse,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, status, driverId } =
        adminRequestListQuerySchema.parse(request.query);

      const where = {
        ...(status ? { status: status as AssistanceStatus } : {}),
        ...(driverId ? { driverId } : {}),
      };

      const [data, total] = await Promise.all([
        prisma.assistanceRequest.findMany({
          where,
          select: adminSelect,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.assistanceRequest.count({ where }),
      ]);

      return { data, pagination: paginationMeta(page, pageSize, total) };
    },
  });

  app.get('/:id', {
    schema: {
      tags: ['Admin - Assistance Requests'],
      summary: 'Get assistance request details (admin)',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: { id: { type: 'string', format: 'uuid' } },
        required: ['id'],
      },
      response: {
        200: adminAssistanceRequestJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);

      const found = await prisma.assistanceRequest.findUnique({
        where: { id },
        select: adminSelect,
      });

      if (!found) {
        return sendError(reply, 404, 'Not Found', 'Assistance request not found');
      }
      return found;
    },
  });

  app.patch('/:id/status', {
    schema: {
      tags: ['Admin - Assistance Requests'],
      summary: 'Update assistance request status (admin)',
      description:
        'Sets the request status to any valid AssistanceStatus value (OPEN, IN_PROGRESS, RESOLVED, CLOSED, CANCELLED).',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: { id: { type: 'string', format: 'uuid' } },
        required: ['id'],
      },
      body: jsonSchema(assistanceStatusDocSchema),
      response: {
        200: assistanceRequestJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const { status } = assistanceStatusUpdateSchema.parse(request.body);

      const existing = await prisma.assistanceRequest.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) {
        return sendError(reply, 404, 'Not Found', 'Assistance request not found');
      }

      return prisma.assistanceRequest.update({
        where: { id },
        data: { status: status as AssistanceStatus },
        select: {
          id: true,
          description: true,
          status: true,
          driverId: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    },
  });
}
