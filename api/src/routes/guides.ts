import type { FastifyInstance } from 'fastify';
import { prisma } from '../lib/prisma.js';
import { jsonSchema, paginationMeta } from '../lib/json-schema.js';
import { sendError } from '../plugins/auth.js';
import {
  errorJsonSchema,
  guideJsonSchema,
  guideListDocSchema,
  guideListQuerySchema,
  paginatedGuidesResponse,
} from '../schemas/guides.js';
import { uuidSchema } from '../schemas/vehicles.js';

const guideVehicleSelect = {
  select: {
    model: {
      select: {
        id: true,
        name: true,
        brand: { select: { id: true, name: true } },
      },
    },
  },
} as const;

const guideSelect = {
  id: true,
  title: true,
  slug: true,
  summary: true,
  content: true,
  category: true,
  isPublished: true,
  publishedAt: true,
  authorId: true,
  createdAt: true,
  updatedAt: true,
  vehicles: guideVehicleSelect,
} as const;

const toGuideDto = <T extends { vehicles: { model: unknown }[] }>(guide: T) => ({
  ...guide,
  vehicles: guide.vehicles.map((v) => v.model),
});

export async function guideRoutes(app: FastifyInstance): Promise<void> {
  app.get('/categories', {
    schema: {
      tags: ['Guides'],
      summary: 'List guide categories',
      description: 'Returns distinct categories of published guides.',
      security: [],
      response: {
        200: {
          type: 'object',
          properties: {
            data: { type: 'array', items: { type: 'string' } },
          },
          required: ['data'],
        },
      },
    },
    handler: async () => {
      const rows = await prisma.guide.findMany({
        where: { isPublished: true },
        select: { category: true },
        distinct: ['category'],
        orderBy: { category: 'asc' },
      });
      return { data: rows.map((r) => r.category) };
    },
  });

  app.get('/', {
    schema: {
      tags: ['Guides'],
      summary: 'List published guides',
      description:
        'Public endpoint. Supports full-text style search over title and content, category filter and pagination. Only published guides are returned.',
      security: [],
      querystring: jsonSchema(guideListDocSchema),
      response: {
        200: paginatedGuidesResponse,
        400: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, search, category, modelId } =
        guideListQuerySchema.parse(request.query);

      const where = {
        isPublished: true,
        ...(category ? { category } : {}),
        ...(modelId ? { vehicles: { some: { modelId } } } : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: 'insensitive' as const } },
                { content: { contains: search, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      };

      const [data, total] = await Promise.all([
        prisma.guide.findMany({
          where,
          select: guideSelect,
          orderBy: { publishedAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.guide.count({ where }),
      ]);

      return {
        data: data.map(toGuideDto),
        pagination: paginationMeta(page, pageSize, total),
      };
    },
  });

  app.get('/:id', {
    schema: {
      tags: ['Guides'],
      summary: 'Get a published guide',
      security: [],
      params: {
        type: 'object',
        properties: { id: { type: 'string', format: 'uuid' } },
        required: ['id'],
      },
      response: {
        200: guideJsonSchema,
        400: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);

      const guide = await prisma.guide.findFirst({
        where: { id, isPublished: true },
        select: guideSelect,
      });

      if (!guide) {
        return sendError(reply, 404, 'Not Found', 'Guide not found');
      }
      return toGuideDto(guide);
    },
  });
}
