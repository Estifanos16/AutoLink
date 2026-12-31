import type { FastifyInstance } from 'fastify';
import { Prisma, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { jsonSchema, paginationMeta } from '../lib/json-schema.js';
import { requireRole, sendError } from '../plugins/auth.js';
import {
  errorJsonSchema,
  paginationMetaJsonSchema,
  paginationQuerySchema,
  uuidSchema,
} from '../schemas/vehicles.js';
import {
  componentCreateSchema,
  componentJsonSchema,
  componentListQuerySchema,
  componentUpdateSchema,
  datasetSourceCreateSchema,
  langQuerySchema,
  datasetSourceJsonSchema,
  datasetSourceUpdateSchema,
  mediaCreateSchema,
  mediaJsonSchema,
  mediaListQuerySchema,
  mediaUpdateSchema,
  problemCreateSchema,
  problemJsonSchema,
  problemUpdateSchema,
  procedureCreateSchema,
  procedureJsonSchema,
  procedureUpdateSchema,
  systemBulkCreateSchema,
  systemCreateSchema,
  systemDetailJsonSchema,
  systemJsonSchema,
  systemListQuerySchema,
  systemUpdateSchema,
} from '../schemas/knowledge.js';
import {
  componentSelect,
  datasetSourceSelect,
  importBatchSelect,
  mediaSelect,
  problemSelect,
  procedureSelect,
  systemDetailSelect,
  systemSelect,
  toComponentAdminDto,
  toDatasetSourceDto,
  toMediaAdminDto,
  toProblemAdminDto,
  toProcedureAdminDto,
  toSystemAdminDto,
  toSystemDetailAdminDto,
} from '../lib/knowledge.js';
import { syncTranslations } from '../lib/translations.js';
import {
  deleteCategoryTranslations,
  isCategoryScope,
  isLegacyCategoryRequest,
  legacyCategoryValues,
  listCategoryOptions,
  listManagedCategories,
  upsertCategoryTranslation,
} from '../lib/categories.js';
import { DEFAULT_LANGUAGE, isLanguageCode } from '../lib/i18n.js';

const paginated = (items: Record<string, unknown>) => ({
  type: 'object',
  properties: {
    data: { type: 'array', items },
    pagination: paginationMetaJsonSchema,
  },
  required: ['data', 'pagination'],
});

const entityParams = {
  type: 'object',
  properties: { id: { type: 'string', format: 'uuid' } },
  required: ['id'],
} as const;

const isActiveQuery = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();

const adminKnowledgeListQuerySchema = z
  .object({
    modelId: uuidSchema.optional(),
    systemId: uuidSchema.optional(),
    componentId: uuidSchema.optional(),
    isPublished: isActiveQuery,
    search: z.string().trim().min(1).max(100).optional(),
  })
  .merge(paginationQuerySchema);

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
  );
}

async function syncVehicleLinks(
  table: 'procedureVehicle' | 'problemVehicle',
  ownerField: 'procedureId' | 'problemId',
  ownerId: string,
  modelIds: string[],
) {
  await prisma.$transaction(async (tx) => {
    await (tx as any)[table].deleteMany({ where: { [ownerField]: ownerId } });
    if (modelIds.length) {
      const models = await tx.vehicleModel.findMany({
        where: { id: { in: modelIds } },
        select: { id: true },
      });
      if (models.length !== modelIds.length) {
        throw new Error('INVALID_MODEL_IDS');
      }
      await (tx as any)[table].createMany({
        data: models.map((m: { id: string }) => ({
          [ownerField]: ownerId,
          modelId: m.id,
        })),
      });
    }
  });
}

const doc = (properties: Record<string, unknown>) => ({ type: 'object', properties });

export async function adminKnowledgeRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireRole(Role.ADMIN));

  // ---------- Systems ----------

  app.get('/systems', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'List vehicle systems (admin)',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(systemListQuerySchema),
      response: {
        200: paginated(jsonSchema(systemJsonSchema)),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, isActive, category, search } =
        systemListQuerySchema.parse(request.query);
      const where = {
        ...(isActive !== undefined ? { isActive } : {}),
        ...(category ? { category } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' as const } },
                { slug: { contains: search, mode: 'insensitive' as const } },
                { description: { contains: search, mode: 'insensitive' as const } },
                { category: { contains: search, mode: 'insensitive' as const } },
                {
                  translations: {
                    some: {
                      OR: [
                        { name: { contains: search, mode: 'insensitive' as const } },
                        { description: { contains: search, mode: 'insensitive' as const } },
                      ],
                    },
                  },
                },
              ],
            }
          : {}),
      };
      const [data, total] = await Promise.all([
        prisma.vehicleSystem.findMany({
          where,
          select: systemSelect,
          orderBy: { name: 'asc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.vehicleSystem.count({ where }),
      ]);
      return {
        data: data.map(toSystemAdminDto),
        pagination: paginationMeta(page, pageSize, total),
      };
    },
  });

  app.get('/systems/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Get a system with components (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      response: {
        200: jsonSchema(systemDetailJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const system = await prisma.vehicleSystem.findUnique({
        where: { id },
        select: systemDetailSelect,
      });
      if (!system) return sendError(reply, 404, 'Not Found', 'System not found');
      return toSystemDetailAdminDto(system);
    },
  });

  app.post('/systems', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Create a vehicle system (admin)',
      security: [{ bearerAuth: [] }],
      body: doc({
        name: { type: 'string' },
        slug: { type: 'string', description: 'Lowercase kebab-case' },
        description: { type: 'string' },
        category: { type: 'string' },
      }),
      response: {
        201: jsonSchema(systemJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = systemCreateSchema.parse(request.body);
      const { translations, ...data } = input;
      try {
        const system = await prisma.vehicleSystem.create({
          data: {
            name: data.name,
            slug: data.slug,
            description: data.description,
            category: data.category,
          },
          select: systemSelect,
        });
        await syncTranslations(prisma, 'vehicleSystem', system.id, translations);
        const fresh = await prisma.vehicleSystem.findUniqueOrThrow({
          where: { id: system.id },
          select: systemSelect,
        });
        return reply.code(201).send(toSystemAdminDto(fresh));
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A system with this name or slug already exists');
        }
        throw error;
      }
    },
  });

  app.get('/systems/categories', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'List system categories (admin)',
      description:
        'Returns categories used by systems plus admin-managed categories, with display labels resolved for the requested language.',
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
      const options = await listCategoryOptions('system', {
        lang: lang ?? DEFAULT_LANGUAGE,
        includeManaged: true,
      });
      return { data: legacy ? legacyCategoryValues(options) : options };
    },
  });

  // ---------- Category translation management ----------

  const categoryScopeQuery = z.object({ scope: z.string() });

  app.get('/categories', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'List managed knowledge categories (admin)',
      description:
        'Returns every system/guide category with its stored translations and usage count.',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(categoryScopeQuery),
      response: {
        200: {
          type: 'object',
          properties: {
            data: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  category: { type: 'string' },
                  usageCount: { type: 'integer' },
                  inUse: { type: 'boolean' },
                  managed: { type: 'boolean' },
                  translations: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        language: { type: 'string' },
                        name: { type: 'string' },
                      },
                      required: ['language', 'name'],
                    },
                  },
                },
                required: ['category', 'usageCount', 'inUse', 'managed', 'translations'],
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
    handler: async (request, reply) => {
      const { scope } = categoryScopeQuery.parse(request.query);
      if (!isCategoryScope(scope)) {
        return sendError(reply, 400, 'Bad Request', 'scope must be "system" or "guide"');
      }
      return { data: await listManagedCategories(scope) };
    },
  });

  app.put('/categories', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Upsert a category translation (admin)',
      description:
        'Creates or updates the display name for one (scope, category, language). The category string itself is the canonical English value stored on entities.',
      security: [{ bearerAuth: [] }],
      body: doc({
        scope: { type: 'string', enum: ['system', 'guide'] },
        category: { type: 'string', description: 'Canonical English category value' },
        language: { type: 'string', description: 'Language code (e.g. "am")' },
        name: { type: 'string', description: 'Display name in that language' },
      }),
      response: {
        200: {
          type: 'object',
          properties: {
            data: {
              type: 'object',
              properties: {
                scope: { type: 'string' },
                category: { type: 'string' },
                language: { type: 'string' },
                name: { type: 'string' },
              },
              required: ['scope', 'category', 'language', 'name'],
            },
          },
          required: ['data'],
        },
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = z
        .object({
          scope: z.string(),
          category: z.string().trim().min(1).max(120),
          language: z.string().trim().min(1).max(10),
          name: z.string().trim().min(1).max(120),
        })
        .parse(request.body);
      if (!isCategoryScope(input.scope)) {
        return sendError(reply, 400, 'Bad Request', 'scope must be "system" or "guide"');
      }
      if (!isLanguageCode(input.language)) {
        return sendError(reply, 400, 'Bad Request', `Unsupported language "${input.language}"`);
      }
      const row = await upsertCategoryTranslation(
        prisma,
        input.scope,
        input.category,
        input.language,
        input.name,
      );
      return {
        data: {
          scope: row.scope,
          category: row.category,
          language: row.language,
          name: row.name,
        },
      };
    },
  });

  app.delete('/categories', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Delete category translations (admin)',
      description:
        'Removes translation rows for a category. Entities keep their canonical category value; only managed display names are removed. Omit `language` to remove all rows for the category.',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(
        z.object({
          scope: z.string(),
          category: z.string().trim().min(1).max(120),
          language: z.string().trim().min(1).max(10).optional(),
        }),
      ),
      response: {
        200: {
          type: 'object',
          properties: { data: { type: 'object', properties: { deleted: { type: 'integer' } } } },
          required: ['data'],
        },
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = z
        .object({
          scope: z.string(),
          category: z.string().trim().min(1).max(120),
          language: z.string().trim().min(1).max(10).optional(),
        })
        .parse(request.query);
      if (!isCategoryScope(input.scope)) {
        return sendError(reply, 400, 'Bad Request', 'scope must be "system" or "guide"');
      }
      if (input.language && !isLanguageCode(input.language)) {
        return sendError(reply, 400, 'Bad Request', `Unsupported language "${input.language}"`);
      }
      const result = await deleteCategoryTranslations(
        prisma,
        input.scope,
        input.category,
        input.language,
      );
      return { data: { deleted: result.count } };
    },
  });

  app.post('/systems/bulk', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Bulk create vehicle systems (admin)',
      description:
        'Creates multiple systems atomically. The whole batch is rejected if any record is invalid or conflicts with an existing name or slug.',
      security: [{ bearerAuth: [] }],
      body: doc({
        systems: {
          type: 'array',
          minItems: 1,
          maxItems: 100,
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              slug: { type: 'string', description: 'Lowercase kebab-case' },
              description: { type: 'string' },
              category: { type: 'string' },
            },
            required: ['name', 'slug', 'category'],
          },
        },
      }),
      response: {
        201: {
          type: 'object',
          properties: {
            data: { type: 'array', items: jsonSchema(systemJsonSchema) },
            count: { type: 'integer' },
          },
          required: ['data', 'count'],
        },
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const { systems } = systemBulkCreateSchema.parse(request.body);

      const seenNames = new Set<string>();
      const seenSlugs = new Set<string>();
      for (const s of systems) {
        if (seenNames.has(s.name)) {
          return sendError(reply, 400, 'Bad Request', `Duplicate system name in batch: "${s.name}"`);
        }
        if (seenSlugs.has(s.slug)) {
          return sendError(reply, 400, 'Bad Request', `Duplicate system slug in batch: "${s.slug}"`);
        }
        seenNames.add(s.name);
        seenSlugs.add(s.slug);
      }

      const existing = await prisma.vehicleSystem.findMany({
        where: {
          OR: [
            { name: { in: systems.map((s) => s.name) } },
            { slug: { in: systems.map((s) => s.slug) } },
          ],
        },
        select: { name: true, slug: true },
      });
      if (existing.length > 0) {
        const conflicts = existing
          .map((e) => `"${e.name}" (${e.slug})`)
          .join(', ');
        return sendError(
          reply,
          409,
          'Conflict',
          `A system with this name or slug already exists: ${conflicts}`,
        );
      }

      try {
        const createdIds = await prisma.$transaction(async (tx) => {
          const ids: string[] = [];
          for (const s of systems) {
            const row = await tx.vehicleSystem.create({
              data: {
                name: s.name,
                slug: s.slug,
                description: s.description,
                category: s.category,
              },
              select: { id: true },
            });
            await syncTranslations(tx, 'vehicleSystem', row.id, s.translations);
            ids.push(row.id);
          }
          return ids;
        });

        const created = await prisma.vehicleSystem.findMany({
          where: { id: { in: createdIds } },
          select: systemSelect,
          orderBy: { name: 'asc' },
        });
        return reply.code(201).send({
          data: created.map(toSystemAdminDto),
          count: created.length,
        });
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A system with this name or slug already exists');
        }
        throw error;
      }
    },
  });

  app.patch('/systems/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Update or activate/deactivate a system (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      body: doc({
        name: { type: 'string' },
        slug: { type: 'string' },
        description: { type: 'string' },
        category: { type: 'string' },
        isActive: { type: 'boolean' },
      }),
      response: {
        200: jsonSchema(systemJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const input = systemUpdateSchema.parse(request.body);
      const { translations, ...fields } = input;
      const existing = await prisma.vehicleSystem.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'System not found');
      try {
        const system = await prisma.vehicleSystem.update({
          where: { id },
          data: {
            ...(fields.name !== undefined ? { name: fields.name } : {}),
            ...(fields.slug !== undefined ? { slug: fields.slug } : {}),
            ...(fields.description !== undefined ? { description: fields.description } : {}),
            ...(fields.category !== undefined ? { category: fields.category } : {}),
            ...(fields.isActive !== undefined ? { isActive: fields.isActive } : {}),
          },
          select: systemSelect,
        });
        await syncTranslations(prisma, 'vehicleSystem', id, translations);
        const fresh = await prisma.vehicleSystem.findUniqueOrThrow({
          where: { id },
          select: systemSelect,
        });
        return toSystemAdminDto(fresh);
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A system with this name or slug already exists');
        }
        throw error;
      }
    },
  });

  app.delete('/systems/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Delete a system (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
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
      const existing = await prisma.vehicleSystem.findUnique({
        where: { id },
        select: { id: true, _count: { select: { components: true } } },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'System not found');
      if (existing._count.components > 0) {
        return sendError(reply, 409, 'Conflict', 'System still has components; delete or reassign them first');
      }
      await prisma.vehicleSystem.delete({ where: { id } });
      return reply.code(204).send();
    },
  });

  // ---------- Components ----------

  app.get('/components', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'List vehicle components (admin)',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(componentListQuerySchema),
      response: {
        200: paginated(jsonSchema(componentJsonSchema)),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, systemId, isActive, search } =
        componentListQuerySchema.parse(request.query);
      const where = {
        ...(systemId ? { systemId } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' as const } },
                { description: { contains: search, mode: 'insensitive' as const } },
                {
                  translations: {
                    some: {
                      OR: [
                        { name: { contains: search, mode: 'insensitive' as const } },
                        { description: { contains: search, mode: 'insensitive' as const } },
                        { purpose: { contains: search, mode: 'insensitive' as const } },
                        { location: { contains: search, mode: 'insensitive' as const } },
                      ],
                    },
                  },
                },
              ],
            }
          : {}),
      };
      const [data, total] = await Promise.all([
        prisma.vehicleComponent.findMany({
          where,
          select: componentSelect,
          orderBy: [{ systemId: 'asc' }, { name: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.vehicleComponent.count({ where }),
      ]);
      return {
        data: data.map(toComponentAdminDto),
        pagination: paginationMeta(page, pageSize, total),
      };
    },
  });

  app.get('/components/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Get a component (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      response: {
        200: jsonSchema(componentJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const component = await prisma.vehicleComponent.findUnique({
        where: { id },
        select: componentSelect,
      });
      if (!component) return sendError(reply, 404, 'Not Found', 'Component not found');
      return toComponentAdminDto(component);
    },
  });

  app.post('/components', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Create a vehicle component (admin)',
      security: [{ bearerAuth: [] }],
      body: doc({
        systemId: { type: 'string', format: 'uuid' },
        name: { type: 'string' },
        description: { type: 'string' },
        purpose: { type: 'string' },
        location: { type: 'string' },
      }),
      response: {
        201: jsonSchema(componentJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = componentCreateSchema.parse(request.body);
      const { translations, ...data } = input;
      const system = await prisma.vehicleSystem.findUnique({
        where: { id: data.systemId },
        select: { id: true },
      });
      if (!system) return sendError(reply, 404, 'Not Found', 'System not found');
      try {
        const component = await prisma.vehicleComponent.create({
          data: {
            systemId: data.systemId,
            name: data.name,
            description: data.description,
            purpose: data.purpose,
            location: data.location,
          },
          select: componentSelect,
        });
        await syncTranslations(prisma, 'vehicleComponent', component.id, translations);
        const fresh = await prisma.vehicleComponent.findUniqueOrThrow({
          where: { id: component.id },
          select: componentSelect,
        });
        return reply.code(201).send(toComponentAdminDto(fresh));
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A component with this name already exists in this system');
        }
        throw error;
      }
    },
  });

  app.patch('/components/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Update or activate/deactivate a component (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      body: doc({
        systemId: { type: 'string', format: 'uuid' },
        name: { type: 'string' },
        description: { type: 'string' },
        purpose: { type: 'string' },
        location: { type: 'string' },
        isActive: { type: 'boolean' },
      }),
      response: {
        200: jsonSchema(componentJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const input = componentUpdateSchema.parse(request.body);
      const { translations, ...fields } = input;
      const existing = await prisma.vehicleComponent.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'Component not found');
      if (fields.systemId) {
        const system = await prisma.vehicleSystem.findUnique({
          where: { id: fields.systemId },
          select: { id: true },
        });
        if (!system) return sendError(reply, 404, 'Not Found', 'System not found');
      }
      try {
        const component = await prisma.vehicleComponent.update({
          where: { id },
          data: {
            ...(fields.systemId !== undefined ? { systemId: fields.systemId } : {}),
            ...(fields.name !== undefined ? { name: fields.name } : {}),
            ...(fields.description !== undefined ? { description: fields.description } : {}),
            ...(fields.purpose !== undefined ? { purpose: fields.purpose } : {}),
            ...(fields.location !== undefined ? { location: fields.location } : {}),
            ...(fields.isActive !== undefined ? { isActive: fields.isActive } : {}),
          },
          select: componentSelect,
        });
        await syncTranslations(prisma, 'vehicleComponent', id, translations);
        const fresh = await prisma.vehicleComponent.findUniqueOrThrow({
          where: { id },
          select: componentSelect,
        });
        return toComponentAdminDto(fresh);
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A component with this name already exists in this system');
        }
        throw error;
      }
    },
  });

  app.delete('/components/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Delete a component (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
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
      const existing = await prisma.vehicleComponent.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'Component not found');
      await prisma.vehicleComponent.delete({ where: { id } });
      return reply.code(204).send();
    },
  });

  // ---------- Procedures ----------

  const procedureWriteDoc = doc({
    title: { type: 'string' },
    summary: { type: 'string' },
    content: { type: 'string' },
    systemId: { type: ['string', 'null'], format: 'uuid' },
    componentId: { type: ['string', 'null'], format: 'uuid' },
    intervalKm: { type: 'integer' },
    intervalMonths: { type: 'integer' },
    safetyNotes: { type: 'string' },
    source: { type: 'string' },
    vehicleModelIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
    isPublished: { type: 'boolean' },
  });

  const procedureWhere = (q: {
    modelId?: string;
    systemId?: string;
    componentId?: string;
    isPublished?: boolean;
    search?: string;
  }) => ({
    ...(q.isPublished !== undefined ? { isPublished: q.isPublished } : {}),
    ...(q.modelId ? { vehicles: { some: { modelId: q.modelId } } } : {}),
    ...(q.systemId ? { systemId: q.systemId } : {}),
    ...(q.componentId ? { componentId: q.componentId } : {}),
    ...(q.search
      ? {
          OR: [
            { title: { contains: q.search, mode: 'insensitive' as const } },
            { summary: { contains: q.search, mode: 'insensitive' as const } },
            {
              translations: {
                some: {
                  OR: [
                    { title: { contains: q.search, mode: 'insensitive' as const } },
                    { summary: { contains: q.search, mode: 'insensitive' as const } },
                  ],
                },
              },
            },
          ],
        }
      : {}),
  });

  app.get('/procedures', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'List maintenance procedures (admin)',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(adminKnowledgeListQuerySchema),
      response: {
        200: paginated(jsonSchema(procedureJsonSchema)),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, ...filters } = adminKnowledgeListQuerySchema.parse(request.query);
      const where = procedureWhere(filters);
      const [data, total] = await Promise.all([
        prisma.maintenanceProcedure.findMany({
          where,
          select: procedureSelect,
          orderBy: { updatedAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.maintenanceProcedure.count({ where }),
      ]);
      return {
        data: data.map(toProcedureAdminDto),
        pagination: paginationMeta(page, pageSize, total),
      };
    },
  });

  app.get('/procedures/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Get a procedure (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      response: {
        200: jsonSchema(procedureJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const procedure = await prisma.maintenanceProcedure.findUnique({
        where: { id },
        select: procedureSelect,
      });
      if (!procedure) return sendError(reply, 404, 'Not Found', 'Procedure not found');
      return toProcedureAdminDto(procedure);
    },
  });

  app.post('/procedures', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Create a maintenance procedure (admin)',
      description: 'New procedures are always unpublished until an admin publishes them.',
      security: [{ bearerAuth: [] }],
      body: procedureWriteDoc,
      response: {
        201: jsonSchema(procedureJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = procedureCreateSchema.parse(request.body);
      if (input.systemId) {
        const sys = await prisma.vehicleSystem.findUnique({ where: { id: input.systemId }, select: { id: true } });
        if (!sys) return sendError(reply, 404, 'Not Found', 'System not found');
      }
      if (input.componentId) {
        const comp = await prisma.vehicleComponent.findUnique({ where: { id: input.componentId }, select: { id: true } });
        if (!comp) return sendError(reply, 404, 'Not Found', 'Component not found');
      }
      const { vehicleModelIds, translations, ...data } = input;
      try {
        const procedure = await prisma.maintenanceProcedure.create({
          data: { ...data, isPublished: false },
          select: procedureSelect,
        });
        await syncTranslations(prisma, 'maintenanceProcedure', procedure.id, translations);
        if (vehicleModelIds?.length) {
          await syncVehicleLinks('procedureVehicle', 'procedureId', procedure.id, vehicleModelIds);
        }
        const fresh = await prisma.maintenanceProcedure.findUniqueOrThrow({
          where: { id: procedure.id },
          select: procedureSelect,
        });
        return reply.code(201).send(toProcedureAdminDto(fresh));
      } catch (error) {
        if (error instanceof Error && error.message === 'INVALID_MODEL_IDS') {
          return sendError(reply, 404, 'Not Found', 'One or more vehicle models not found');
        }
        throw error;
      }
    },
  });

  app.patch('/procedures/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Update or publish/unpublish a procedure (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      body: procedureWriteDoc,
      response: {
        200: jsonSchema(procedureJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const input = procedureUpdateSchema.parse(request.body);
      const existing = await prisma.maintenanceProcedure.findUnique({
        where: { id },
        select: { id: true, isPublished: true, publishedAt: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'Procedure not found');
      const { vehicleModelIds, isPublished, translations, ...rest } = input;
      try {
        await prisma.maintenanceProcedure.update({
          where: { id },
          data: {
            ...Object.fromEntries(
              Object.entries(rest).filter(([, v]) => v !== undefined),
            ),
            ...(isPublished !== undefined
              ? {
                  isPublished,
                  ...(isPublished && !existing.publishedAt ? { publishedAt: new Date() } : {}),
                }
              : {}),
          },
        });
        await syncTranslations(prisma, 'maintenanceProcedure', id, translations);
        if (vehicleModelIds) {
          await syncVehicleLinks('procedureVehicle', 'procedureId', id, vehicleModelIds);
        }
        const fresh = await prisma.maintenanceProcedure.findUniqueOrThrow({
          where: { id },
          select: procedureSelect,
        });
        return toProcedureAdminDto(fresh);
      } catch (error) {
        if (error instanceof Error && error.message === 'INVALID_MODEL_IDS') {
          return sendError(reply, 404, 'Not Found', 'One or more vehicle models not found');
        }
        throw error;
      }
    },
  });

  app.delete('/procedures/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Delete a procedure (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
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
      const existing = await prisma.maintenanceProcedure.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'Procedure not found');
      await prisma.maintenanceProcedure.delete({ where: { id } });
      return reply.code(204).send();
    },
  });

  // ---------- Problems ----------

  const problemWriteDoc = doc({
    title: { type: 'string' },
    summary: { type: 'string' },
    symptoms: { type: 'string' },
    possibleCauses: { type: 'array', items: { type: 'string' } },
    diagnosticSteps: { type: 'array', items: { type: 'string' } },
    repairGuidance: { type: 'string' },
    safetyWarnings: { type: 'array', items: { type: 'string' } },
    severity: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] },
    systemId: { type: ['string', 'null'], format: 'uuid' },
    componentId: { type: ['string', 'null'], format: 'uuid' },
    source: { type: 'string' },
    vehicleModelIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
    isPublished: { type: 'boolean' },
  });

  app.get('/problems', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'List vehicle problems (admin)',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(adminKnowledgeListQuerySchema),
      response: {
        200: paginated(jsonSchema(problemJsonSchema)),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, ...filters } = adminKnowledgeListQuerySchema.parse(request.query);
      const where = procedureWhere(filters);
      const [data, total] = await Promise.all([
        prisma.vehicleProblem.findMany({
          where,
          select: problemSelect,
          orderBy: { updatedAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.vehicleProblem.count({ where }),
      ]);
      return {
        data: data.map(toProblemAdminDto),
        pagination: paginationMeta(page, pageSize, total),
      };
    },
  });

  app.get('/problems/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Get a problem (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      response: {
        200: jsonSchema(problemJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const problem = await prisma.vehicleProblem.findUnique({
        where: { id },
        select: problemSelect,
      });
      if (!problem) return sendError(reply, 404, 'Not Found', 'Problem not found');
      return toProblemAdminDto(problem);
    },
  });

  app.post('/problems', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Create a vehicle problem (admin)',
      description: 'New problems are always unpublished until an admin publishes them.',
      security: [{ bearerAuth: [] }],
      body: problemWriteDoc,
      response: {
        201: jsonSchema(problemJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = problemCreateSchema.parse(request.body);
      if (input.systemId) {
        const sys = await prisma.vehicleSystem.findUnique({ where: { id: input.systemId }, select: { id: true } });
        if (!sys) return sendError(reply, 404, 'Not Found', 'System not found');
      }
      if (input.componentId) {
        const comp = await prisma.vehicleComponent.findUnique({ where: { id: input.componentId }, select: { id: true } });
        if (!comp) return sendError(reply, 404, 'Not Found', 'Component not found');
      }
      const { vehicleModelIds, translations, ...data } = input;
      try {
        const problem = await prisma.vehicleProblem.create({
          data: { ...data, isPublished: false },
          select: problemSelect,
        });
        await syncTranslations(prisma, 'vehicleProblem', problem.id, translations);
        if (vehicleModelIds?.length) {
          await syncVehicleLinks('problemVehicle', 'problemId', problem.id, vehicleModelIds);
        }
        const fresh = await prisma.vehicleProblem.findUniqueOrThrow({
          where: { id: problem.id },
          select: problemSelect,
        });
        return reply.code(201).send(toProblemAdminDto(fresh));
      } catch (error) {
        if (error instanceof Error && error.message === 'INVALID_MODEL_IDS') {
          return sendError(reply, 404, 'Not Found', 'One or more vehicle models not found');
        }
        throw error;
      }
    },
  });

  app.patch('/problems/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Update or publish/unpublish a problem (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      body: problemWriteDoc,
      response: {
        200: jsonSchema(problemJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const input = problemUpdateSchema.parse(request.body);
      const existing = await prisma.vehicleProblem.findUnique({
        where: { id },
        select: { id: true, isPublished: true, publishedAt: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'Problem not found');
      const { vehicleModelIds, isPublished, translations, ...rest } = input;
      try {
        await prisma.vehicleProblem.update({
          where: { id },
          data: {
            ...Object.fromEntries(
              Object.entries(rest).filter(([, v]) => v !== undefined),
            ),
            ...(isPublished !== undefined
              ? {
                  isPublished,
                  ...(isPublished && !existing.publishedAt ? { publishedAt: new Date() } : {}),
                }
              : {}),
          },
        });
        await syncTranslations(prisma, 'vehicleProblem', id, translations);
        if (vehicleModelIds) {
          await syncVehicleLinks('problemVehicle', 'problemId', id, vehicleModelIds);
        }
        const fresh = await prisma.vehicleProblem.findUniqueOrThrow({
          where: { id },
          select: problemSelect,
        });
        return toProblemAdminDto(fresh);
      } catch (error) {
        if (error instanceof Error && error.message === 'INVALID_MODEL_IDS') {
          return sendError(reply, 404, 'Not Found', 'One or more vehicle models not found');
        }
        throw error;
      }
    },
  });

  app.delete('/problems/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Delete a problem (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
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
      const existing = await prisma.vehicleProblem.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'Problem not found');
      await prisma.vehicleProblem.delete({ where: { id } });
      return reply.code(204).send();
    },
  });

  // ---------- Media ----------

  app.get('/media', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'List media assets (admin)',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(mediaListQuerySchema),
      response: {
        200: paginated(jsonSchema(mediaJsonSchema)),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, ownerType, ownerId, type, isActive } =
        mediaListQuerySchema.parse(request.query);
      const where = {
        ...(isActive !== undefined ? { isActive } : {}),
        ...(ownerType ? { ownerType } : {}),
        ...(ownerId ? { ownerId } : {}),
        ...(type ? { type } : {}),
      };
      const [data, total] = await Promise.all([
        prisma.mediaAsset.findMany({
          where,
          select: mediaSelect,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.mediaAsset.count({ where }),
      ]);
      return {
        data: data.map(toMediaAdminDto),
        pagination: paginationMeta(page, pageSize, total),
      };
    },
  });

  app.post('/media', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Create a media reference (admin)',
      description: 'References an external media URL; no files are uploaded or hosted.',
      security: [{ bearerAuth: [] }],
      body: doc({
        type: { type: 'string', enum: ['IMAGE', 'DIAGRAM', 'VIDEO', 'AUDIO', 'DOCUMENT'] },
        url: { type: 'string' },
        title: { type: 'string' },
        description: { type: 'string' },
        altText: { type: 'string' },
        source: { type: 'string' },
        license: { type: 'string' },
        attribution: { type: 'string' },
        ownerType: { type: 'string' },
        ownerId: { type: ['string', 'null'], format: 'uuid' },
      }),
      response: {
        201: jsonSchema(mediaJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = mediaCreateSchema.parse(request.body);
      const { translations, ...data } = input;
      try {
        const media = await prisma.mediaAsset.create({
          data: {
            type: data.type,
            url: data.url,
            title: data.title,
            description: data.description,
            altText: data.altText,
            source: data.source,
            license: data.license,
            attribution: data.attribution,
            ownerType: data.ownerType,
            ownerId: data.ownerId ?? null,
          },
          select: mediaSelect,
        });
        await syncTranslations(prisma, 'mediaAsset', media.id, translations);
        const fresh = await prisma.mediaAsset.findUniqueOrThrow({
          where: { id: media.id },
          select: mediaSelect,
        });
        return reply.code(201).send(toMediaAdminDto(fresh));
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A media asset with this URL already exists');
        }
        throw error;
      }
    },
  });

  app.patch('/media/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Update or activate/deactivate a media reference (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      body: doc({
        type: { type: 'string', enum: ['IMAGE', 'DIAGRAM', 'VIDEO', 'AUDIO', 'DOCUMENT'] },
        url: { type: 'string' },
        title: { type: 'string' },
        description: { type: 'string' },
        altText: { type: 'string' },
        source: { type: 'string' },
        license: { type: 'string' },
        attribution: { type: 'string' },
        ownerType: { type: 'string' },
        ownerId: { type: ['string', 'null'], format: 'uuid' },
        isActive: { type: 'boolean' },
      }),
      response: {
        200: jsonSchema(mediaJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const input = mediaUpdateSchema.parse(request.body);
      const { translations, ...fields } = input;
      const existing = await prisma.mediaAsset.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'Media asset not found');
      try {
        const media = await prisma.mediaAsset.update({
          where: { id },
          data: {
            ...(fields.type !== undefined ? { type: fields.type } : {}),
            ...(fields.url !== undefined ? { url: fields.url } : {}),
            ...(fields.title !== undefined ? { title: fields.title } : {}),
            ...(fields.description !== undefined ? { description: fields.description } : {}),
            ...(fields.altText !== undefined ? { altText: fields.altText } : {}),
            ...(fields.source !== undefined ? { source: fields.source } : {}),
            ...(fields.license !== undefined ? { license: fields.license } : {}),
            ...(fields.attribution !== undefined ? { attribution: fields.attribution } : {}),
            ...(fields.ownerType !== undefined ? { ownerType: fields.ownerType } : {}),
            ...(fields.ownerId !== undefined ? { ownerId: fields.ownerId } : {}),
            ...(fields.isActive !== undefined ? { isActive: fields.isActive } : {}),
          },
          select: mediaSelect,
        });
        await syncTranslations(prisma, 'mediaAsset', id, translations);
        const fresh = await prisma.mediaAsset.findUniqueOrThrow({
          where: { id },
          select: mediaSelect,
        });
        return toMediaAdminDto(fresh);
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A media asset with this URL already exists');
        }
        throw error;
      }
    },
  });

  app.delete('/media/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Delete a media reference (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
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
      const existing = await prisma.mediaAsset.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'Media asset not found');
      await prisma.mediaAsset.delete({ where: { id } });
      return reply.code(204).send();
    },
  });

  // ---------- Dataset sources ----------

  app.get('/dataset-sources', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'List dataset sources (admin)',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(paginationQuerySchema),
      response: {
        200: paginated(jsonSchema(datasetSourceJsonSchema)),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize } = paginationQuerySchema.parse(request.query);
      const [data, total] = await Promise.all([
        prisma.datasetSource.findMany({
          select: datasetSourceSelect,
          orderBy: { name: 'asc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.datasetSource.count(),
      ]);
      return {
        data: data.map(toDatasetSourceDto),
        pagination: paginationMeta(page, pageSize, total),
      };
    },
  });

  app.post('/dataset-sources', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Create a dataset source (admin)',
      security: [{ bearerAuth: [] }],
      body: doc({
        name: { type: 'string' },
        license: { type: 'string' },
        attribution: { type: 'string' },
        url: { type: 'string' },
        description: { type: 'string' },
      }),
      response: {
        201: jsonSchema(datasetSourceJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = datasetSourceCreateSchema.parse(request.body);
      try {
        const source = await prisma.datasetSource.create({
          data: {
            name: input.name,
            license: input.license,
            attribution: input.attribution,
            url: input.url,
            description: input.description,
          },
          select: datasetSourceSelect,
        });
        return reply.code(201).send(toDatasetSourceDto(source));
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A dataset source with this name already exists');
        }
        throw error;
      }
    },
  });

  app.patch('/dataset-sources/:id', {
    schema: {
      tags: ['Admin - Knowledge'],
      summary: 'Update a dataset source (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      body: doc({
        name: { type: 'string' },
        license: { type: 'string' },
        attribution: { type: 'string' },
        url: { type: 'string' },
        description: { type: 'string' },
        isActive: { type: 'boolean' },
      }),
      response: {
        200: jsonSchema(datasetSourceJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const input = datasetSourceUpdateSchema.parse(request.body);
      const existing = await prisma.datasetSource.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'Dataset source not found');
      try {
        const source = await prisma.datasetSource.update({
          where: { id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.license !== undefined ? { license: input.license } : {}),
            ...(input.attribution !== undefined ? { attribution: input.attribution } : {}),
            ...(input.url !== undefined ? { url: input.url } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          },
          select: datasetSourceSelect,
        });
        return toDatasetSourceDto(source);
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A dataset source with this name already exists');
        }
        throw error;
      }
    },
  });

  // Import batches are listed via /admin/imports; expose select for reuse.
  void importBatchSelect;
}
