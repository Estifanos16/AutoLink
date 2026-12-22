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
  toComponentDto,
  toDatasetSourceDto,
  toMediaDto,
  toProblemDto,
  toProcedureDto,
  toSystemDetailDto,
  toSystemDto,
} from '../lib/knowledge.js';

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
        data: data.map((s) => toSystemDto(s)),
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
      return toSystemDetailDto(system);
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
      try {
        const system = await prisma.vehicleSystem.create({
          data: {
            name: input.name,
            slug: input.slug,
            description: input.description,
            category: input.category,
          },
          select: systemSelect,
        });
        return reply.code(201).send(toSystemDto(system));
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
      summary: 'List distinct system categories (admin)',
      description: 'Returns the distinct, non-empty categories used by existing systems.',
      security: [{ bearerAuth: [] }],
      response: {
        200: {
          type: 'object',
          properties: {
            data: { type: 'array', items: { type: 'string' } },
          },
          required: ['data'],
        },
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async () => {
      const rows = await prisma.vehicleSystem.findMany({
        where: { category: { not: null } },
        select: { category: true },
        distinct: ['category'],
        orderBy: { category: 'asc' },
      });
      const categories = rows
        .map((r) => r.category as string)
        .map((c) => c.trim())
        .filter((c) => c.length > 0);
      return { data: [...new Set(categories)].sort((a, b) => a.localeCompare(b)) };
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
          data: created.map((s) => toSystemDto(s)),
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
      const existing = await prisma.vehicleSystem.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'System not found');
      try {
        const system = await prisma.vehicleSystem.update({
          where: { id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.slug !== undefined ? { slug: input.slug } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.category !== undefined ? { category: input.category } : {}),
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          },
          select: systemSelect,
        });
        return toSystemDto(system);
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
        data: data.map(toComponentDto),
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
      return toComponentDto(component);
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
      const system = await prisma.vehicleSystem.findUnique({
        where: { id: input.systemId },
        select: { id: true },
      });
      if (!system) return sendError(reply, 404, 'Not Found', 'System not found');
      try {
        const component = await prisma.vehicleComponent.create({
          data: {
            systemId: input.systemId,
            name: input.name,
            description: input.description,
            purpose: input.purpose,
            location: input.location,
          },
          select: componentSelect,
        });
        return reply.code(201).send(toComponentDto(component));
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
      const existing = await prisma.vehicleComponent.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'Component not found');
      if (input.systemId) {
        const system = await prisma.vehicleSystem.findUnique({
          where: { id: input.systemId },
          select: { id: true },
        });
        if (!system) return sendError(reply, 404, 'Not Found', 'System not found');
      }
      try {
        const component = await prisma.vehicleComponent.update({
          where: { id },
          data: {
            ...(input.systemId !== undefined ? { systemId: input.systemId } : {}),
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.purpose !== undefined ? { purpose: input.purpose } : {}),
            ...(input.location !== undefined ? { location: input.location } : {}),
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          },
          select: componentSelect,
        });
        return toComponentDto(component);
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
        data: data.map(toProcedureDto),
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
      return toProcedureDto(procedure);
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
      const { vehicleModelIds, ...data } = input;
      try {
        const procedure = await prisma.maintenanceProcedure.create({
          data: { ...data, isPublished: false },
          select: procedureSelect,
        });
        if (vehicleModelIds?.length) {
          await syncVehicleLinks('procedureVehicle', 'procedureId', procedure.id, vehicleModelIds);
        }
        const fresh = await prisma.maintenanceProcedure.findUniqueOrThrow({
          where: { id: procedure.id },
          select: procedureSelect,
        });
        return reply.code(201).send(toProcedureDto(fresh));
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
      const { vehicleModelIds, isPublished, ...rest } = input;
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
        if (vehicleModelIds) {
          await syncVehicleLinks('procedureVehicle', 'procedureId', id, vehicleModelIds);
        }
        const fresh = await prisma.maintenanceProcedure.findUniqueOrThrow({
          where: { id },
          select: procedureSelect,
        });
        return toProcedureDto(fresh);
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
        data: data.map(toProblemDto),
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
      return toProblemDto(problem);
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
      const { vehicleModelIds, ...data } = input;
      try {
        const problem = await prisma.vehicleProblem.create({
          data: { ...data, isPublished: false },
          select: problemSelect,
        });
        if (vehicleModelIds?.length) {
          await syncVehicleLinks('problemVehicle', 'problemId', problem.id, vehicleModelIds);
        }
        const fresh = await prisma.vehicleProblem.findUniqueOrThrow({
          where: { id: problem.id },
          select: problemSelect,
        });
        return reply.code(201).send(toProblemDto(fresh));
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
      const { vehicleModelIds, isPublished, ...rest } = input;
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
        if (vehicleModelIds) {
          await syncVehicleLinks('problemVehicle', 'problemId', id, vehicleModelIds);
        }
        const fresh = await prisma.vehicleProblem.findUniqueOrThrow({
          where: { id },
          select: problemSelect,
        });
        return toProblemDto(fresh);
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
        data: data.map(toMediaDto),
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
      try {
        const media = await prisma.mediaAsset.create({
          data: {
            type: input.type,
            url: input.url,
            title: input.title,
            description: input.description,
            altText: input.altText,
            source: input.source,
            license: input.license,
            attribution: input.attribution,
            ownerType: input.ownerType,
            ownerId: input.ownerId ?? null,
          },
          select: mediaSelect,
        });
        return reply.code(201).send(toMediaDto(media));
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
      const existing = await prisma.mediaAsset.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'Media asset not found');
      try {
        const media = await prisma.mediaAsset.update({
          where: { id },
          data: {
            ...(input.type !== undefined ? { type: input.type } : {}),
            ...(input.url !== undefined ? { url: input.url } : {}),
            ...(input.title !== undefined ? { title: input.title } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.altText !== undefined ? { altText: input.altText } : {}),
            ...(input.source !== undefined ? { source: input.source } : {}),
            ...(input.license !== undefined ? { license: input.license } : {}),
            ...(input.attribution !== undefined ? { attribution: input.attribution } : {}),
            ...(input.ownerType !== undefined ? { ownerType: input.ownerType } : {}),
            ...(input.ownerId !== undefined ? { ownerId: input.ownerId } : {}),
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          },
          select: mediaSelect,
        });
        return toMediaDto(media);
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
