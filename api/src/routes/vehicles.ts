import type { FastifyInstance } from 'fastify';
import { prisma } from '../lib/prisma.js';
import { jsonSchema, paginationMeta } from '../lib/json-schema.js';
import { sendError } from '../plugins/auth.js';
import {
  brandDetailResponse,
  errorJsonSchema,
  modelJsonSchema,
  modelListDocSchema,
  modelListQuerySchema,
  paginatedBrandsResponse,
  paginatedModelsResponse,
  paginationDocSchema,
  paginationQuerySchema,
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

export async function vehicleRoutes(app: FastifyInstance): Promise<void> {
  app.get('/brands', {
    schema: {
      tags: ['Vehicles'],
      summary: 'List active vehicle brands',
      description: 'Public catalog endpoint. Returns only active brands.',
      security: [],
      querystring: jsonSchema(paginationDocSchema),
      response: {
        200: paginatedBrandsResponse,
        400: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize } = paginationQuerySchema.parse(request.query);
      const where = { isActive: true };

      const [data, total] = await Promise.all([
        prisma.vehicleBrand.findMany({
          where,
          select: brandSelect,
          orderBy: { name: 'asc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.vehicleBrand.count({ where }),
      ]);

      return { data, pagination: paginationMeta(page, pageSize, total) };
    },
  });

  app.get('/brands/:id', {
    schema: {
      tags: ['Vehicles'],
      summary: 'Get a brand with its active models',
      security: [],
      params: {
        type: 'object',
        properties: { id: { type: 'string', format: 'uuid' } },
        required: ['id'],
      },
      response: {
        200: brandDetailResponse,
        400: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);

      const brand = await prisma.vehicleBrand.findFirst({
        where: { id, isActive: true },
        select: {
          ...brandSelect,
          models: {
            where: { isActive: true },
            select: modelSelect,
            orderBy: { name: 'asc' },
          },
        },
      });

      if (!brand) {
        return sendError(reply, 404, 'Not Found', 'Brand not found');
      }
      return brand;
    },
  });

  app.get('/models', {
    schema: {
      tags: ['Vehicles'],
      summary: 'List active vehicle models',
      description:
        'Public catalog endpoint. Supports search by name, brand filter and pagination.',
      security: [],
      querystring: jsonSchema(modelListDocSchema),
      response: {
        200: paginatedModelsResponse,
        400: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const query = modelListQuerySchema.parse(request.query);
      const { page, pageSize, search, brandId } = query;

      const where = {
        isActive: true,
        brand: { isActive: true },
        ...(brandId ? { brandId } : {}),
        ...(search ? { name: { contains: search, mode: 'insensitive' as const } } : {}),
      };

      const [data, total] = await Promise.all([
        prisma.vehicleModel.findMany({
          where,
          select: modelSelect,
          orderBy: { name: 'asc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.vehicleModel.count({ where }),
      ]);

      return { data, pagination: paginationMeta(page, pageSize, total) };
    },
  });

  app.get('/models/:id', {
    schema: {
      tags: ['Vehicles'],
      summary: 'Get vehicle model details',
      security: [],
      params: {
        type: 'object',
        properties: { id: { type: 'string', format: 'uuid' } },
        required: ['id'],
      },
      response: {
        200: modelJsonSchema,
        400: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);

      const model = await prisma.vehicleModel.findFirst({
        where: { id, isActive: true, brand: { isActive: true } },
        select: modelSelect,
      });

      if (!model) {
        return sendError(reply, 404, 'Not Found', 'Model not found');
      }
      return model;
    },
  });
}

