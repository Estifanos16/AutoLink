import type { FastifyInstance } from 'fastify';
import { Prisma, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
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
  guideWriteDocSchema,
  paginatedAdminGuidesResponse,
} from '../schemas/guides.js';
import { uuidSchema } from '../schemas/vehicles.js';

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
} as const;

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
      const { page, pageSize, search, category, isPublished } =
        adminGuideListQuerySchema.parse(request.query);

      const where = {
        ...(category ? { category } : {}),
        ...(isPublished !== undefined ? { isPublished } : {}),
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
          orderBy: { updatedAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.guide.count({ where }),
      ]);

      return { data, pagination: paginationMeta(page, pageSize, total) };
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
      return guide;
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

      try {
        const guide = await prisma.guide.create({
          data: {
            title: input.title,
            slug,
            summary: input.summary,
            content: input.content,
            category: input.category,
            authorId: request.user.sub,
          },
          select: guideSelect,
        });
        return reply.code(201).send(guide);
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
        return await prisma.guide.update({
          where: { id },
          data: {
            ...(input.title !== undefined ? { title: input.title } : {}),
            ...(input.slug !== undefined ? { slug: input.slug } : {}),
            ...(input.summary !== undefined ? { summary: input.summary } : {}),
            ...(input.content !== undefined ? { content: input.content } : {}),
            ...(input.category !== undefined ? { category: input.category } : {}),
          },
          select: guideSelect,
        });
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

      return prisma.guide.update({
        where: { id },
        data: {
          isPublished,
          ...(isPublished ? { publishedAt: new Date() } : {}),
        },
        select: guideSelect,
      });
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
