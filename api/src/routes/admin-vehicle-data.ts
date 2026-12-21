import type { FastifyInstance } from 'fastify';
import { Prisma, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { jsonSchema, paginationMeta } from '../lib/json-schema.js';
import { requireRole, sendError } from '../plugins/auth.js';
import { errorJsonSchema, paginationMetaJsonSchema, uuidSchema } from '../schemas/vehicles.js';
import {
  configurationCreateSchema,
  configurationJsonSchema,
  configurationListQuerySchema,
  configurationUpdateSchema,
  generationCreateSchema,
  generationJsonSchema,
  generationListQuerySchema,
  generationUpdateSchema,
} from '../schemas/knowledge.js';
import {
  configurationSelect,
  generationDetailSelect,
  generationSelect,
  toConfigurationDto,
  toGenerationDto,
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

const generationDocSchema = {
  type: 'object',
  properties: {
    modelId: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    chassisCode: { type: 'string' },
    yearStart: { type: 'integer' },
    yearEnd: { type: 'integer' },
    description: { type: 'string' },
    isActive: { type: 'boolean' },
  },
};

const configurationDocSchema = {
  type: 'object',
  properties: {
    modelId: { type: 'string', format: 'uuid' },
    generationId: { type: ['string', 'null'], format: 'uuid' },
    name: { type: 'string' },
    engineType: { type: 'string' },
    fuelType: { type: 'string' },
    displacementCc: { type: 'integer' },
    cylinders: { type: 'integer' },
    horsepower: { type: 'integer' },
    torqueNm: { type: 'integer' },
    transmission: { type: 'string' },
    drivetrain: { type: 'string' },
    trim: { type: 'string' },
    yearStart: { type: 'integer' },
    yearEnd: { type: 'integer' },
    description: { type: 'string' },
    isActive: { type: 'boolean' },
  },
};

const generationDetailJsonSchema = {
  ...jsonSchema(generationJsonSchema),
  properties: {
    ...(jsonSchema(generationJsonSchema).properties as Record<string, unknown>),
    configurations: {
      type: 'array',
      items: jsonSchema(configurationJsonSchema),
    },
  },
};

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
  );
}

function isFkViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003'
  );
}

async function modelExists(modelId: string) {
  return prisma.vehicleModel.findUnique({
    where: { id: modelId },
    select: { id: true },
  });
}

export async function adminVehicleDataRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireRole(Role.ADMIN));

  // ---------- Generations ----------

  app.get('/vehicles/generations', {
    schema: {
      tags: ['Admin - Vehicle Data'],
      summary: 'List vehicle generations (admin)',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(generationListQuerySchema),
      response: {
        200: paginated(jsonSchema(generationJsonSchema)),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, modelId, isActive, search } =
        generationListQuerySchema.parse(request.query);
      const where = {
        ...(modelId ? { modelId } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' as const } },
                { chassisCode: { contains: search, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      };
      const [data, total] = await Promise.all([
        prisma.vehicleGeneration.findMany({
          where,
          select: generationSelect,
          orderBy: [{ modelId: 'asc' }, { yearStart: 'asc' }, { name: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.vehicleGeneration.count({ where }),
      ]);
      return {
        data: data.map(toGenerationDto),
        pagination: paginationMeta(page, pageSize, total),
      };
    },
  });

  app.get('/vehicles/generations/:id', {
    schema: {
      tags: ['Admin - Vehicle Data'],
      summary: 'Get a generation with configurations (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      response: {
        200: generationDetailJsonSchema,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const generation = await prisma.vehicleGeneration.findUnique({
        where: { id },
        select: generationDetailSelect,
      });
      if (!generation) return sendError(reply, 404, 'Not Found', 'Generation not found');
      return {
        ...toGenerationDto(generation),
        configurations: generation.configurations.map(toConfigurationDto),
      };
    },
  });

  app.post('/vehicles/generations', {
    schema: {
      tags: ['Admin - Vehicle Data'],
      summary: 'Create a vehicle generation (admin)',
      security: [{ bearerAuth: [] }],
      body: generationDocSchema,
      response: {
        201: jsonSchema(generationJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = generationCreateSchema.parse(request.body);
      if (!(await modelExists(input.modelId))) {
        return sendError(reply, 404, 'Not Found', 'Model not found');
      }
      try {
        const generation = await prisma.vehicleGeneration.create({
          data: {
            modelId: input.modelId,
            name: input.name,
            chassisCode: input.chassisCode,
            yearStart: input.yearStart,
            yearEnd: input.yearEnd,
            description: input.description,
          },
          select: generationSelect,
        });
        return reply.code(201).send(toGenerationDto(generation));
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A generation with this name already exists for this model');
        }
        if (isFkViolation(error)) {
          return sendError(reply, 404, 'Not Found', 'Model not found');
        }
        throw error;
      }
    },
  });

  app.patch('/vehicles/generations/:id', {
    schema: {
      tags: ['Admin - Vehicle Data'],
      summary: 'Update or activate/deactivate a generation (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      body: generationDocSchema,
      response: {
        200: jsonSchema(generationJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const input = generationUpdateSchema.parse(request.body);
      const existing = await prisma.vehicleGeneration.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'Generation not found');
      try {
        const generation = await prisma.vehicleGeneration.update({
          where: { id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.chassisCode !== undefined ? { chassisCode: input.chassisCode } : {}),
            ...(input.yearStart !== undefined ? { yearStart: input.yearStart } : {}),
            ...(input.yearEnd !== undefined ? { yearEnd: input.yearEnd } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          },
          select: generationSelect,
        });
        return toGenerationDto(generation);
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A generation with this name already exists for this model');
        }
        throw error;
      }
    },
  });

  app.delete('/vehicles/generations/:id', {
    schema: {
      tags: ['Admin - Vehicle Data'],
      summary: 'Delete a generation (admin)',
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
      const existing = await prisma.vehicleGeneration.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) return sendError(reply, 404, 'Not Found', 'Generation not found');
      await prisma.vehicleGeneration.delete({ where: { id } });
      return reply.code(204).send();
    },
  });

  // ---------- Configurations ----------

  app.get('/vehicles/configurations', {
    schema: {
      tags: ['Admin - Vehicle Data'],
      summary: 'List vehicle configurations (admin)',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(configurationListQuerySchema),
      response: {
        200: paginated(jsonSchema(configurationJsonSchema)),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, modelId, generationId, isActive, search } =
        configurationListQuerySchema.parse(request.query);
      const where = {
        ...(modelId ? { modelId } : {}),
        ...(generationId ? { generationId } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        ...(search
          ? { name: { contains: search, mode: 'insensitive' as const } }
          : {}),
      };
      const [data, total] = await Promise.all([
        prisma.vehicleConfiguration.findMany({
          where,
          select: configurationSelect,
          orderBy: [{ modelId: 'asc' }, { name: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.vehicleConfiguration.count({ where }),
      ]);
      return {
        data: data.map(toConfigurationDto),
        pagination: paginationMeta(page, pageSize, total),
      };
    },
  });

  app.get('/vehicles/configurations/:id', {
    schema: {
      tags: ['Admin - Vehicle Data'],
      summary: 'Get a configuration (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      response: {
        200: jsonSchema(configurationJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const configuration = await prisma.vehicleConfiguration.findUnique({
        where: { id },
        select: configurationSelect,
      });
      if (!configuration) {
        return sendError(reply, 404, 'Not Found', 'Configuration not found');
      }
      return toConfigurationDto(configuration);
    },
  });

  app.post('/vehicles/configurations', {
    schema: {
      tags: ['Admin - Vehicle Data'],
      summary: 'Create a vehicle configuration (admin)',
      security: [{ bearerAuth: [] }],
      body: configurationDocSchema,
      response: {
        201: jsonSchema(configurationJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = configurationCreateSchema.parse(request.body);
      if (!(await modelExists(input.modelId))) {
        return sendError(reply, 404, 'Not Found', 'Model not found');
      }
      if (input.generationId) {
        const gen = await prisma.vehicleGeneration.findFirst({
          where: { id: input.generationId, modelId: input.modelId },
          select: { id: true },
        });
        if (!gen) {
          return sendError(reply, 404, 'Not Found', 'Generation not found for this model');
        }
      }
      try {
        const configuration = await prisma.vehicleConfiguration.create({
          data: {
            modelId: input.modelId,
            generationId: input.generationId ?? null,
            name: input.name,
            engineType: input.engineType,
            fuelType: input.fuelType,
            displacementCc: input.displacementCc,
            cylinders: input.cylinders,
            horsepower: input.horsepower,
            torqueNm: input.torqueNm,
            transmission: input.transmission,
            drivetrain: input.drivetrain,
            trim: input.trim,
            yearStart: input.yearStart,
            yearEnd: input.yearEnd,
            description: input.description,
          },
          select: configurationSelect,
        });
        return reply.code(201).send(toConfigurationDto(configuration));
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A configuration with this name already exists for this model');
        }
        if (isFkViolation(error)) {
          return sendError(reply, 404, 'Not Found', 'Referenced record not found');
        }
        throw error;
      }
    },
  });

  app.patch('/vehicles/configurations/:id', {
    schema: {
      tags: ['Admin - Vehicle Data'],
      summary: 'Update or activate/deactivate a configuration (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      body: configurationDocSchema,
      response: {
        200: jsonSchema(configurationJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
        409: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const input = configurationUpdateSchema.parse(request.body);
      const existing = await prisma.vehicleConfiguration.findUnique({
        where: { id },
        select: { id: true, modelId: true },
      });
      if (!existing) {
        return sendError(reply, 404, 'Not Found', 'Configuration not found');
      }
      if (input.generationId) {
        const gen = await prisma.vehicleGeneration.findFirst({
          where: { id: input.generationId, modelId: existing.modelId },
          select: { id: true },
        });
        if (!gen) {
          return sendError(reply, 404, 'Not Found', 'Generation not found for this model');
        }
      }
      try {
        const configuration = await prisma.vehicleConfiguration.update({
          where: { id },
          data: {
            ...(input.generationId !== undefined ? { generationId: input.generationId } : {}),
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.engineType !== undefined ? { engineType: input.engineType } : {}),
            ...(input.fuelType !== undefined ? { fuelType: input.fuelType } : {}),
            ...(input.displacementCc !== undefined ? { displacementCc: input.displacementCc } : {}),
            ...(input.cylinders !== undefined ? { cylinders: input.cylinders } : {}),
            ...(input.horsepower !== undefined ? { horsepower: input.horsepower } : {}),
            ...(input.torqueNm !== undefined ? { torqueNm: input.torqueNm } : {}),
            ...(input.transmission !== undefined ? { transmission: input.transmission } : {}),
            ...(input.drivetrain !== undefined ? { drivetrain: input.drivetrain } : {}),
            ...(input.trim !== undefined ? { trim: input.trim } : {}),
            ...(input.yearStart !== undefined ? { yearStart: input.yearStart } : {}),
            ...(input.yearEnd !== undefined ? { yearEnd: input.yearEnd } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          },
          select: configurationSelect,
        });
        return toConfigurationDto(configuration);
      } catch (error) {
        if (isUniqueViolation(error)) {
          return sendError(reply, 409, 'Conflict', 'A configuration with this name already exists for this model');
        }
        throw error;
      }
    },
  });

  app.delete('/vehicles/configurations/:id', {
    schema: {
      tags: ['Admin - Vehicle Data'],
      summary: 'Delete a configuration (admin)',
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
      const existing = await prisma.vehicleConfiguration.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) {
        return sendError(reply, 404, 'Not Found', 'Configuration not found');
      }
      await prisma.vehicleConfiguration.delete({ where: { id } });
      return reply.code(204).send();
    },
  });
}
