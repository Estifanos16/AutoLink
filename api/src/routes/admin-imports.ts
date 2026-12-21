import type { FastifyInstance } from 'fastify';
import { Prisma, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { jsonSchema, paginationMeta } from '../lib/json-schema.js';
import { requireRole, sendError } from '../plugins/auth.js';
import { parseCsv } from '../lib/csv.js';
import { runImport, type ImportEntityType, type ImportRecord } from '../lib/importer.js';
import { errorJsonSchema, paginationMetaJsonSchema, uuidSchema } from '../schemas/vehicles.js';
import {
  importBatchJsonSchema,
  importBatchListQuerySchema,
  importRequestDocSchema,
  importRequestSchema,
} from '../schemas/knowledge.js';
import { importBatchSelect, toImportBatchDto } from '../lib/knowledge.js';

const paginatedBatches = {
  type: 'object',
  properties: {
    data: { type: 'array', items: jsonSchema(importBatchJsonSchema) },
    pagination: paginationMetaJsonSchema,
  },
  required: ['data', 'pagination'],
};

const entityParams = {
  type: 'object',
  properties: { id: { type: 'string', format: 'uuid' } },
  required: ['id'],
} as const;

export async function adminImportRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireRole(Role.ADMIN));

  app.post('/', {
    schema: {
      tags: ['Admin - Imports'],
      summary: 'Run a bulk import (admin)',
      description:
        'Imports records for the given entityType. Accepts a JSON records array or CSV text with a header row. Set dryRun=true to validate without writing. Existing records are skipped unless updateExisting=true. Imported guides, procedures and problems are always created unpublished for review.',
      security: [{ bearerAuth: [] }],
      body: jsonSchema(importRequestDocSchema),
      response: {
        200: jsonSchema(importBatchJsonSchema),
        201: jsonSchema(importBatchJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const input = importRequestSchema.parse(request.body);

      let records: ImportRecord[];
      if (input.csv && input.csv.trim() !== '') {
        const { rows } = parseCsv(input.csv);
        records = rows.map((data, i) => ({ row: i + 2, data }));
      } else {
        records = (input.records ?? []).map((data, i) => ({
          row: i + 1,
          data,
        }));
      }

      if (records.length === 0) {
        return sendError(reply, 400, 'Bad Request', 'No records to import');
      }

      if (input.sourceId) {
        const source = await prisma.datasetSource.findUnique({
          where: { id: input.sourceId },
          select: { id: true },
        });
        if (!source) {
          return sendError(reply, 404, 'Not Found', 'Dataset source not found');
        }
      }

      const dryRun = input.dryRun ?? false;
      const batch = await prisma.importBatch.create({
        data: {
          entityType: input.entityType,
          status: 'VALIDATED',
          dryRun,
          sourceId: input.sourceId ?? null,
          sourceName: input.sourceName,
          license: input.license,
          attribution: input.attribution,
          fileName: input.fileName,
          totalRecords: records.length,
          createdById: request.user.sub,
        },
        select: importBatchSelect,
      });

      const stats = await runImport(input.entityType as ImportEntityType, records, {
        dryRun,
        updateExisting: input.updateExisting ?? false,
      });

      const status = dryRun
        ? 'VALIDATED'
        : stats.imported === 0 && stats.skipped === 0 && stats.failed > 0
          ? 'FAILED'
          : 'IMPORTED';

      const updated = await prisma.importBatch.update({
        where: { id: batch.id },
        data: {
          status,
          imported: stats.imported,
          skipped: stats.skipped,
          failed: stats.failed,
          errors: stats.errors.length
            ? (stats.errors as unknown as Prisma.InputJsonValue)
            : undefined,
          completedAt: new Date(),
        },
        select: importBatchSelect,
      });

      return reply.code(dryRun ? 200 : 201).send(toImportBatchDto(updated));
    },
  });

  app.get('/', {
    schema: {
      tags: ['Admin - Imports'],
      summary: 'List import batches (admin)',
      security: [{ bearerAuth: [] }],
      querystring: jsonSchema(importBatchListQuerySchema),
      response: {
        200: paginatedBatches,
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async (request) => {
      const { page, pageSize, entityType, status } =
        importBatchListQuerySchema.parse(request.query);
      const where = {
        ...(entityType ? { entityType } : {}),
        ...(status ? { status } : {}),
      };
      const [data, total] = await Promise.all([
        prisma.importBatch.findMany({
          where,
          select: importBatchSelect,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.importBatch.count({ where }),
      ]);
      return {
        data: data.map(toImportBatchDto),
        pagination: paginationMeta(page, pageSize, total),
      };
    },
  });

  app.get('/:id', {
    schema: {
      tags: ['Admin - Imports'],
      summary: 'Get an import batch with errors (admin)',
      security: [{ bearerAuth: [] }],
      params: entityParams,
      response: {
        200: jsonSchema(importBatchJsonSchema),
        400: errorJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const batch = await prisma.importBatch.findUnique({
        where: { id },
        select: importBatchSelect,
      });
      if (!batch) return sendError(reply, 404, 'Not Found', 'Import batch not found');
      return toImportBatchDto(batch);
    },
  });
}
