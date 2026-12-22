import type { FastifyInstance } from 'fastify';
import { prisma } from '../lib/prisma.js';
import { jsonSchema, paginationMeta } from '../lib/json-schema.js';
import { sendError } from '../plugins/auth.js';
import {
  errorJsonSchema,
  paginationMetaJsonSchema,
  uuidSchema,
} from '../schemas/vehicles.js';
import {
  componentListQuerySchema,
  configurationListQuerySchema,
  generationListQuerySchema,
  knowledgeListQuerySchema,
  mediaListQuerySchema,
  systemListQuerySchema,
} from '../schemas/knowledge.js';
import {
  componentJsonSchema,
  configurationJsonSchema,
  generationJsonSchema,
  mediaJsonSchema,
  modelOverviewJsonSchema,
  problemJsonSchema,
  procedureJsonSchema,
  systemDetailJsonSchema,
  systemJsonSchema,
} from '../schemas/knowledge.js';
import {
  componentSelect,
  configurationSelect,
  generationDetailSelect,
  generationSelect,
  mediaSelect,
  problemSelect,
  procedureSelect,
  systemDetailSelect,
  systemSelect,
  toComponentDto,
  toConfigurationDto,
  toGenerationDto,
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

const dataList = (items: Record<string, unknown>) => ({
  type: 'object',
  properties: { data: { type: 'array', items } },
  required: ['data'],
});

const entityParams = {
  type: 'object',
  properties: { id: { type: 'string', format: 'uuid' } },
  required: ['id'],
} as const;

export async function knowledgeRoutes(app: FastifyInstance): Promise<void> {
  // ---------- Vehicle generations & configurations (public) ----------

  app.get('/vehicles/models/:id/generations', {
    schema: {
      tags: ['Vehicles'],
      summary: 'List active generations for a model',
      security: [],
      params: entityParams,
      querystring: jsonSchema(generationListQuerySchema),
      response: {
        200: dataList(jsonSchema(generationJsonSchema)),
        400: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const query = generationListQuerySchema.parse(request.query);

      const model = await prisma.vehicleModel.findFirst({
        where: { id, isActive: true, brand: { isActive: true } },
        select: { id: true },
      });
      if (!model) return sendError(reply, 404, 'Not Found', 'Model not found');

      const generations = await prisma.vehicleGeneration.findMany({
        where: {
          modelId: id,
          isActive: true,
          ...(query.search
            ? {
                OR: [
                  { name: { contains: query.search, mode: 'insensitive' as const } },
                  { chassisCode: { contains: query.search, mode: 'insensitive' as const } },
                ],
              }
            : {}),
        },
        select: generationSelect,
        orderBy: [{ yearStart: 'asc' }, { name: 'asc' }],
      });
      return { data: generations.map(toGenerationDto) };
    },
  });

  app.get('/vehicles/models/:id/configurations', {
    schema: {
      tags: ['Vehicles'],
      summary: 'List active engine configurations for a model',
      security: [],
      params: entityParams,
      querystring: jsonSchema(configurationListQuerySchema),
      response: {
        200: dataList(jsonSchema(configurationJsonSchema)),
        400: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const query = configurationListQuerySchema.parse(request.query);

      const model = await prisma.vehicleModel.findFirst({
        where: { id, isActive: true, brand: { isActive: true } },
        select: { id: true },
      });
      if (!model) return sendError(reply, 404, 'Not Found', 'Model not found');

      const configurations = await prisma.vehicleConfiguration.findMany({
        where: {
          modelId: id,
          isActive: true,
          ...(query.search
            ? { name: { contains: query.search, mode: 'insensitive' as const } }
            : {}),
        },
        select: configurationSelect,
        orderBy: { name: 'asc' },
      });
      return { data: configurations.map(toConfigurationDto) };
    },
  });

  app.get('/vehicles/generations/:id', {
    schema: {
      tags: ['Vehicles'],
      summary: 'Get a generation with its configurations',
      security: [],
      params: entityParams,
      response: {
        200: (() => {
          const gen = jsonSchema(generationJsonSchema);
          return {
            type: 'object',
            properties: {
              ...(gen.properties as Record<string, unknown>),
              configurations: {
                type: 'array',
                items: jsonSchema(configurationJsonSchema),
              },
            },
            required: [
              ...((gen.required as string[] | undefined) ?? []),
              'configurations',
            ],
          };
        })(),
        400: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const generation = await prisma.vehicleGeneration.findFirst({
        where: { id, isActive: true, model: { isActive: true, brand: { isActive: true } } },
        select: generationDetailSelect,
      });
      if (!generation) return sendError(reply, 404, 'Not Found', 'Generation not found');
      return {
        ...toGenerationDto(generation),
        configurations: generation.configurations.map(toConfigurationDto),
      };
    },
  });

  app.get('/vehicles/models/:id/overview', {
    schema: {
      tags: ['Vehicles'],
      summary: 'Aggregated automotive knowledge for a model',
      description:
        'Returns the model plus its generations, configurations, published procedures and problems linked to it, linked published guides, active systems and related media references.',
      security: [],
      params: entityParams,
      response: {
        200: jsonSchema(modelOverviewJsonSchema),
        400: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);

      const model = await prisma.vehicleModel.findFirst({
        where: { id, isActive: true, brand: { isActive: true } },
        select: {
          id: true,
          name: true,
          description: true,
          isActive: true,
          brand: { select: { id: true, name: true } },
        },
      });
      if (!model) return sendError(reply, 404, 'Not Found', 'Model not found');

      const [generations, configurations, systems, procedures, problems, guides] =
        await Promise.all([
          prisma.vehicleGeneration.findMany({
            where: { modelId: id, isActive: true },
            select: generationSelect,
            orderBy: [{ yearStart: 'asc' }, { name: 'asc' }],
          }),
          prisma.vehicleConfiguration.findMany({
            where: { modelId: id, isActive: true },
            select: configurationSelect,
            orderBy: { name: 'asc' },
          }),
          prisma.vehicleSystem.findMany({
            where: { isActive: true },
            select: systemSelect,
            orderBy: { name: 'asc' },
          }),
          prisma.maintenanceProcedure.findMany({
            where: {
              isPublished: true,
              vehicles: { some: { modelId: id } },
            },
            select: procedureSelect,
            orderBy: { title: 'asc' },
            take: 50,
          }),
          prisma.vehicleProblem.findMany({
            where: {
              isPublished: true,
              vehicles: { some: { modelId: id } },
            },
            select: problemSelect,
            orderBy: { title: 'asc' },
            take: 50,
          }),
          prisma.guide.findMany({
            where: {
              isPublished: true,
              vehicles: { some: { modelId: id } },
            },
            select: {
              id: true,
              title: true,
              slug: true,
              summary: true,
              category: true,
              publishedAt: true,
            },
            orderBy: { publishedAt: 'desc' },
            take: 50,
          }),
        ]);

      const ownerIds = [
        id,
        ...generations.map((g) => g.id),
        ...configurations.map((c) => c.id),
      ];
      const ownerTypes = ['VehicleModel', 'VehicleGeneration', 'VehicleConfiguration'];
      const media = await prisma.mediaAsset.findMany({
        where: {
          isActive: true,
          OR: ownerIds.flatMap((oid, i) =>
            ownerTypes.map((t) => ({ ownerType: t, ownerId: oid })),
          ),
        },
        select: mediaSelect,
        orderBy: { createdAt: 'desc' },
        take: 50,
      });

      return {
        model,
        generations: generations.map(toGenerationDto),
        configurations: configurations.map(toConfigurationDto),
        systems: systems.map((s) => toSystemDto(s)),
        procedures: procedures.map(toProcedureDto),
        problems: problems.map(toProblemDto),
        guides: guides.map((g) => ({
          ...g,
          publishedAt: g.publishedAt?.toISOString() ?? null,
        })),
        media: media.map(toMediaDto),
      };
    },
  });

  // ---------- Systems & components (public) ----------

  app.get('/knowledge/systems', {
    schema: {
      tags: ['Knowledge'],
      summary: 'List vehicle systems',
      security: [],
      querystring: jsonSchema(systemListQuerySchema),
      response: {
        200: paginated(jsonSchema(systemJsonSchema)),
        400: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, isActive, category, search } =
        systemListQuerySchema.parse(request.query);
      const where = {
        isActive: isActive ?? true,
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

  app.get('/knowledge/systems/categories', {
    schema: {
      tags: ['Knowledge'],
      summary: 'List vehicle system categories',
      description: 'Returns the distinct, non-empty categories of active systems.',
      security: [],
      response: {
        200: {
          type: 'object',
          properties: {
            data: { type: 'array', items: { type: 'string' } },
          },
          required: ['data'],
        },
        400: errorJsonSchema,
      },
    },
    handler: async () => {
      const rows = await prisma.vehicleSystem.findMany({
        where: { isActive: true, category: { not: null } },
        select: { category: true },
        distinct: ['category'],
      });
      const categories = rows
        .map((r) => (r.category as string).trim())
        .filter((c) => c.length > 0);
      return { data: [...new Set(categories)].sort((a, b) => a.localeCompare(b)) };
    },
  });

  app.get('/knowledge/systems/:id', {
    schema: {
      tags: ['Knowledge'],
      summary: 'Get a system with its components',
      security: [],
      params: entityParams,
      response: {
        200: jsonSchema(systemDetailJsonSchema),
        400: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const system = await prisma.vehicleSystem.findFirst({
        where: { id, isActive: true },
        select: systemDetailSelect,
      });
      if (!system) return sendError(reply, 404, 'Not Found', 'System not found');
      return toSystemDetailDto(system);
    },
  });

  app.get('/knowledge/components', {
    schema: {
      tags: ['Knowledge'],
      summary: 'List vehicle components',
      security: [],
      querystring: jsonSchema(componentListQuerySchema),
      response: {
        200: paginated(jsonSchema(componentJsonSchema)),
        400: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, systemId, isActive, search } =
        componentListQuerySchema.parse(request.query);
      const where = {
        isActive: isActive ?? true,
        ...(systemId ? { systemId } : {}),
        system: { isActive: true },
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
          orderBy: { name: 'asc' },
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

  // ---------- Procedures & problems (public, published only) ----------

  const knowledgeWhere = (q: {
    modelId?: string;
    systemId?: string;
    componentId?: string;
    search?: string;
  }) => ({
    isPublished: true,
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

  app.get('/knowledge/procedures', {
    schema: {
      tags: ['Knowledge'],
      summary: 'List published maintenance procedures',
      security: [],
      querystring: jsonSchema(knowledgeListQuerySchema),
      response: {
        200: paginated(jsonSchema(procedureJsonSchema)),
        400: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, ...filters } = knowledgeListQuerySchema.parse(request.query);
      const where = knowledgeWhere(filters);
      const [data, total] = await Promise.all([
        prisma.maintenanceProcedure.findMany({
          where,
          select: procedureSelect,
          orderBy: { title: 'asc' },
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

  app.get('/knowledge/problems', {
    schema: {
      tags: ['Knowledge'],
      summary: 'List published vehicle problems and diagnostics',
      security: [],
      querystring: jsonSchema(knowledgeListQuerySchema),
      response: {
        200: paginated(jsonSchema(problemJsonSchema)),
        400: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, ...filters } = knowledgeListQuerySchema.parse(request.query);
      const where = knowledgeWhere(filters);
      const [data, total] = await Promise.all([
        prisma.vehicleProblem.findMany({
          where,
          select: problemSelect,
          orderBy: { title: 'asc' },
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

  app.get('/knowledge/media', {
    schema: {
      tags: ['Knowledge'],
      summary: 'List media references',
      description:
        'Returns external media URLs (images, diagrams, video, audio, documents) with license and attribution metadata.',
      security: [],
      querystring: jsonSchema(mediaListQuerySchema),
      response: {
        200: paginated(jsonSchema(mediaJsonSchema)),
        400: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, ownerType, ownerId, type, isActive } =
        mediaListQuerySchema.parse(request.query);
      const where = {
        isActive: isActive ?? true,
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
}
