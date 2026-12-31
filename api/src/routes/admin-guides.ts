import type { FastifyInstance } from 'fastify';
import { Prisma, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { availableLanguages, DEFAULT_LANGUAGE } from '../lib/i18n.js';
import {
  isLegacyCategoryRequest,
  legacyCategoryValues,
  listCategoryOptions,
} from '../lib/categories.js';
import { langQuerySchema } from '../schemas/knowledge.js';
import { syncTranslations } from '../lib/translations.js';
import { jsonSchema, paginationMeta } from '../lib/json-schema.js';
import { requireRole, sendError } from '../plugins/auth.js';
import {
  adminGuideListDocSchema,
  adminGuideListQuerySchema,
  errorJsonSchema,
  guideCreateSchema,
  guideJsonSchema,
  guideStatusDocSchema,
  guideStatusSchema,
  guideUpdateSchema,
  guideVehiclesDocSchema,
  guideVehiclesSchema,
  guideWriteDocSchema,
  paginatedAdminGuidesResponse,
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
  translations: {
    select: { language: true, title: true, summary: true, content: true },
  },
} as const;

type GuideRow = Prisma.GuideGetPayload<{ select: typeof guideSelect }>;

const toGuideDto = (guide: GuideRow) => {
  const { translations, vehicles, ...rest } = guide;
  return {
    ...rest,
    categoryKey: guide.category,
    vehicles: vehicles.map((v) => v.model),
    translations: translations.map((t) => ({
      language: t.language,
      title: t.title,
      summary: t.summary,
      content: t.content,
    })),
    availableLanguages: availableLanguages(translations),
  };
};

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = base || 'guide';
  let candidate = slug;
  let suffix = 2;
  while (
    await prisma.guide.findUnique({ where: { slug: candidate }, select: { id: true } })
  ) {
    candidate = `${slug}-${suffix++}`;
  }
  return candidate;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
  );
}

export async function adminGuideRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireRole(Role.ADMIN));

  app.get('/categories', {
    schema: {
      tags: ['Admin - Guides'],
      summary: 'List guide categories (admin)',
      description:
        'Returns categories used by guides plus admin-managed categories, with display labels resolved for the requested language.',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(z.object({ lang: langQuerySchema })),
      response: {
        200: {
          type: 'object',
          properties: {
            data: {
              type: 'array',
              // Legacy clients (no `lang` param) receive plain strings.
              items: {
                anyOf: [
                  { type: 'string' },
                  {
                    type: 'object',
                    properties: {
                      value: { type: 'string' },
                      label: { type: 'string' },
                      language: { type: 'string' },
                    },
                    required: ['value', 'label', 'language'],
                  },
                ],
              },
            },
          },
          required: ['data'],
        },
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const legacy = isLegacyCategoryRequest(request.query);
      const { lang } = z.object({ lang: langQuerySchema }).parse(request.query ?? {});
      const options = await listCategoryOptions('guide', {
        lang: lang ?? DEFAULT_LANGUAGE,
        includeManaged: true,
      });
      return { data: legacy ? legacyCategoryValues(options) : options };
    },
  });

  app.get('/', {
    schema: {
      tags: ['Admin - Guides'],
      summary: 'List all guides (admin)',
      description:
        'Returns published and unpublished guides with search, category and isPublished filters plus pagination.',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(adminGuideListDocSchema),
      response: {
        200: paginatedAdminGuidesResponse,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, search, category, isPublished, modelId } =
        adminGuideListQuerySchema.parse(request.query);

      const where = {
        ...(category ? { category } : {}),
        ...(isPublished !== undefined ? { isPublished } : {}),
        ...(modelId ? { vehicles: { some: { modelId } } } : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: 'insensitive' as const } },
                { content: { contains: search, mode: 'insensitive' as const } },
                {
                  translations: {
                    some: {
                      OR: [
                        { title: { contains: search, mode: 'insensitive' as const } },
                        { content: { contains: search, mode: 'insensitive' as const } },
                      ],
                    },
                  },
                },
              ],
            }
          : {}),
      };

      const [data, total] = await Promise.all([
        prisma.guide.findMany({
          where,
          select: guideSelect,
          orderBy: { updatedAt: 'desc' },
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
      tags: ['Admin - Guides'],
      summary: 'Get a guide regardless of publication status (admin)',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: { id: { type: 'string', format: 'uuid' } },
        required: ['id'],
      },
      response: {
        200: guideJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);

      const guide = await prisma.guide.findUnique({
        where: { id },
        select: guideSelect,
      });

      if (!guide) {
        return sendError(reply, 404, 'Not Found', 'Guide not found');
      }
      return toGuideDto(guide);
    },
  });

  app.post('/', {
    schema: {
      tags: ['Admin - Guides'],
      summary: 'Create a guide (admin)',
      description:
        'Creates a guide. If slug is omitted it is generated from the title. New guides are unpublished by default.',
      security: [{ bearerAuth: [] }],
      body: jsonSchema(guideWriteDocSchema),
      response: {
        201: guideJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = guideCreateSchema.parse(request.body);
      // Explicit slugs are used verbatim (duplicates -> 409); omitted slugs
      // are generated from the title with automatic deduplication.
      const slug = input.slug ?? (await uniqueSlug(slugify(input.title)));
      const { translations, ...data } = input;

      try {
        const guide = await prisma.guide.create({
          data: {
            ...data,
            slug,
            authorId: request.user.sub,
          },
          select: guideSelect,
        });
        await syncTranslations(prisma, 'guide', guide.id, translations);
        const fresh = await prisma.guide.findUniqueOrThrow({
          where: { id: guide.id },
          select: guideSelect,
        });
        return reply.code(201).send(toGuideDto(fresh));
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A guide with this slug already exists');
        }
        throw error;
      }
    },
  });

  app.patch('/:id', {
    schema: {
      tags: ['Admin - Guides'],
      summary: 'Update a guide (admin)',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: { id: { type: 'string', format: 'uuid' } },
        required: ['id'],
      },
      body: jsonSchema(guideWriteDocSchema),
      response: {
        200: guideJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const input = guideUpdateSchema.parse(request.body);

      const existing = await prisma.guide.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) {
        return sendError(reply, 404, 'Not Found', 'Guide not found');
      }

      try {
        const { translations, ...fields } = input;
        const updated = await prisma.guide.update({
          where: { id },
          data: {
            ...(fields.title !== undefined ? { title: fields.title } : {}),
            ...(fields.slug !== undefined ? { slug: fields.slug } : {}),
            ...(fields.summary !== undefined ? { summary: fields.summary } : {}),
            ...(fields.content !== undefined ? { content: fields.content } : {}),
            ...(fields.category !== undefined ? { category: fields.category } : {}),
          },
          select: guideSelect,
        });
        await syncTranslations(prisma, 'guide', id, translations);
        const fresh = await prisma.guide.findUniqueOrThrow({
          where: { id },
          select: guideSelect,
        });
        return toGuideDto(fresh);
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A guide with this slug already exists');
        }
        throw error;
      }
    },
  });

  app.patch('/:id/status', {
    schema: {
      tags: ['Admin - Guides'],
      summary: 'Publish or unpublish a guide (admin)',
      description:
        'Sets isPublished. Publishing stamps publishedAt; unpublishing keeps it.',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: { id: { type: 'string', format: 'uuid' } },
        required: ['id'],
      },
      body: jsonSchema(guideStatusDocSchema),
      response: {
        200: guideJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const { isPublished } = guideStatusSchema.parse(request.body);

      const existing = await prisma.guide.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) {
        return sendError(reply, 404, 'Not Found', 'Guide not found');
      }

      const updated = await prisma.guide.update({
        where: { id },
        data: {
          isPublished,
          ...(isPublished ? { publishedAt: new Date() } : {}),
        },
        select: guideSelect,
      });
      return toGuideDto(updated);
    },
  });

  app.put('/:id/vehicles', {
    schema: {
      tags: ['Admin - Guides'],
      summary: 'Replace vehicle links on a guide (admin)',
      description:
        'Sets the full list of vehicle models this guide applies to. Pass an empty array to unlink all vehicles.',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: { id: { type: 'string', format: 'uuid' } },
        required: ['id'],
      },
      body: jsonSchema(guideVehiclesDocSchema),
      response: {
        200: guideJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const { modelIds } = guideVehiclesSchema.parse(request.body);

      const guide = await prisma.guide.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!guide) {
        return sendError(reply, 404, 'Not Found', 'Guide not found');
      }

      const uniqueIds = [...new Set(modelIds)];
      if (uniqueIds.length) {
        const models = await prisma.vehicleModel.findMany({
          where: { id: { in: uniqueIds } },
          select: { id: true },
        });
        if (models.length !== uniqueIds.length) {
          return sendError(reply, 404, 'Not Found', 'One or more vehicle models not found');
        }
      }

      await prisma.$transaction(async (tx) => {
        await tx.guideVehicle.deleteMany({ where: { guideId: id } });
        if (uniqueIds.length) {
          await tx.guideVehicle.createMany({
            data: uniqueIds.map((modelId) => ({ guideId: id, modelId })),
          });
        }
      });

      const updated = await prisma.guide.findUniqueOrThrow({
        where: { id },
        select: guideSelect,
      });
      return toGuideDto(updated);
    },
  });

  app.delete('/:id', {
    schema: {
      tags: ['Admin - Guides'],
      summary: 'Delete a guide (admin)',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: { id: { type: 'string', format: 'uuid' } },
        required: ['id'],
      },
      response: {
        204: { type: 'null' },
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);

      const existing = await prisma.guide.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) {
        return sendError(reply, 404, 'Not Found', 'Guide not found');
      }

      await prisma.guide.delete({ where: { id } });
      return reply.code(204).send();
    },
  });
}
