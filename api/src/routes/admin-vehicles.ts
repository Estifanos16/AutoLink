import type { FastifyInstance } from 'fastify';
import { Prisma } from '@prisma/client';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { jsonSchema } from '../lib/json-schema.js';
import { requireRole, sendError } from '../plugins/auth.js';
import {
  brandCreateDocSchema,
  brandCreateSchema,
  brandJsonSchema,
  brandUpdateSchema,
  brandWriteDocSchema,
  errorJsonSchema,
  modelCreateDocSchema,
  modelCreateSchema,
  modelJsonSchema,
  modelUpdateSchema,
  modelWriteDocSchema,
  uuidSchema,
} from '../schemas/vehicles.js';

const brandSelect = {
  id: true,
  name: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

const modelSelect = {
  id: true,
  name: true,
  description: true,
  isActive: true,
  brandId: true,
  createdAt: true,
  updatedAt: true,
  brand: { select: { id: true, name: true } },
} as const;

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

export async function adminVehicleRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireRole(Role.ADMIN));

  app.post('/brands', {
    schema: {
      tags: ['Admin - Vehicles'],
      summary: 'Create a vehicle brand (admin)',
      security: [{ bearerAuth: [] }],
      body: jsonSchema(brandCreateDocSchema),
      response: {
        201: brandJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = brandCreateSchema.parse(request.body);

      try {
        const brand = await prisma.vehicleBrand.create({
          data: { name: input.name },
          select: brandSelect,
        });
        return reply.code(201).send(brand);
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A brand with this name already exists');
        }
        throw error;
      }
    },
  });

  app.patch('/brands/:id', {
    schema: {
      tags: ['Admin - Vehicles'],
      summary: 'Update or activate/deactivate a vehicle brand (admin)',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: { id: { type: 'string', format: 'uuid' } },
        required: ['id'],
      },
      body: jsonSchema(brandWriteDocSchema),
      response: {
        200: brandJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const input = brandUpdateSchema.parse(request.body);

      const existing = await prisma.vehicleBrand.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) {
        return sendError(reply, 404, 'Not Found', 'Brand not found');
      }

      try {
        return await prisma.vehicleBrand.update({
          where: { id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          },
          select: brandSelect,
        });
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A brand with this name already exists');
        }
        throw error;
      }
    },
  });

  app.post('/models', {
    schema: {
      tags: ['Admin - Vehicles'],
      summary: 'Create a vehicle model under a brand (admin)',
      security: [{ bearerAuth: [] }],
      body: jsonSchema(modelCreateDocSchema),
      response: {
        201: modelJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = modelCreateSchema.parse(request.body);

      const brand = await prisma.vehicleBrand.findUnique({
        where: { id: input.brandId },
        select: { id: true },
      });
      if (!brand) {
        return sendError(reply, 404, 'Not Found', 'Brand not found');
      }

      try {
        const model = await prisma.vehicleModel.create({
          data: {
            name: input.name,
            description: input.description,
            brandId: input.brandId,
          },
          select: modelSelect,
        });
        return reply.code(201).send(model);
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(
            reply,
            409,
            'Conflict',
            'A model with this name already exists for this brand',
          );
        }
        throw error;
      }
    },
  });

  app.patch('/models/:id', {
    schema: {
      tags: ['Admin - Vehicles'],
      summary: 'Update or activate/deactivate a vehicle model (admin)',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: { id: { type: 'string', format: 'uuid' } },
        required: ['id'],
      },
      body: jsonSchema(modelWriteDocSchema),
      response: {
        200: modelJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const input = modelUpdateSchema.parse(request.body);

      const existing = await prisma.vehicleModel.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) {
        return sendError(reply, 404, 'Not Found', 'Model not found');
      }

      if (input.brandId) {
        const brand = await prisma.vehicleBrand.findUnique({
          where: { id: input.brandId },
          select: { id: true },
        });
        if (!brand) {
          return sendError(reply, 404, 'Not Found', 'Brand not found');
        }
      }

      try {
        return await prisma.vehicleModel.update({
          where: { id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.description !== undefined
              ? { description: input.description }
              : {}),
            ...(input.brandId !== undefined ? { brandId: input.brandId } : {}),
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          },
          select: modelSelect,
        });
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(
            reply,
            409,
            'Conflict',
            'A model with this name already exists for this brand',
          );
        }
        throw error;
      }
    },
  });
}
