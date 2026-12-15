import type { FastifyInstance } from 'fastify';
import { AssistanceStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { jsonSchema, paginationMeta } from '../lib/json-schema.js';
import { requireRole, sendError } from '../plugins/auth.js';
import { Role } from '@prisma/client';
import {
  assistanceCreateDocSchema,
  assistanceCreateSchema,
  assistanceRequestJsonSchema,
  driverListDocSchema,
  driverRequestListQuerySchema,
  errorJsonSchema,
  paginatedAssistanceResponse,
} from '../schemas/assistance.js';
import { uuidSchema } from '../schemas/vehicles.js';

const requestSelect = {
  id: true,
  description: true,
  status: true,
  driverId: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function assistanceRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireRole(Role.DRIVER));

  app.post('/', {
    schema: {
      tags: ['Assistance Requests'],
      summary: 'Submit an assistance request',
      description:
        'Drivers create an assistance request. driverId is taken from the authenticated user; status always starts as OPEN.',
      security: [{ bearerAuth: [] }],
      body: jsonSchema(assistanceCreateDocSchema),
      response: {
        201: assistanceRequestJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const { description } = assistanceCreateSchema.parse(request.body);

      const created = await prisma.assistanceRequest.create({
        data: { description, driverId: request.user.sub },
        select: requestSelect,
      });
      return reply.code(201).send(created);
    },
  });

  app.get('/', {
    schema: {
      tags: ['Assistance Requests'],
      summary: 'List my assistance requests',
      description:
        'Returns the authenticated driver\'s own requests with optional status filter and pagination.',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(driverListDocSchema),
      response: {
        200: paginatedAssistanceResponse,
        400: errorJsonSchema,
        401: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, status } = driverRequestListQuerySchema.parse(
        request.query,
      );

      const where = {
        driverId: request.user.sub,
        ...(status ? { status: status as AssistanceStatus } : {}),
      };

      const [data, total] = await Promise.all([
        prisma.assistanceRequest.findMany({
          where,
          select: requestSelect,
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
      tags: ['Assistance Requests'],
      summary: 'Get my assistance request',
      description:
        'Returns a single request owned by the authenticated driver. Requests belonging to other drivers return 404.',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: { id: { type: 'string', format: 'uuid' } },
        required: ['id'],
      },
      response: {
        200: assistanceRequestJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);

      const found = await prisma.assistanceRequest.findFirst({
        where: { id, driverId: request.user.sub },
        select: requestSelect,
      });

      if (!found) {
        return sendError(reply, 404, 'Not Found', 'Assistance request not found');
      }
      return found;
    },
  });
}
