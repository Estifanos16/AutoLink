import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import {
  overlayTranslation,
  resolveContentLanguage,
  resolveRequestLanguage,
  type LanguageCode,
} from '../lib/i18n.js';
import { SUPPORTED_LANGUAGES } from '../lib/i18n.js';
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
import {
  isLegacyCategoryRequest,
  legacyCategoryValues,
  listCategoryOptions,
  loadCategoryLabelMap,
} from '../lib/categories.js';
import { langQuerySchema } from '../schemas/knowledge.js';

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

const toGuideDto = (
  guide: GuideRow,
  lang: LanguageCode = 'en',
  categoryLabels?: Map<string, string>,
) => {
  const tr = guide.translations.find((t) => t.language === lang);
  const localized = overlayTranslation(
    { title: guide.title, summary: guide.summary, content: guide.content },
    tr,
  );
  const { translations, vehicles, ...rest } = guide;
  return {
    ...rest,
    ...localized,
    // `category` is the display label; `categoryKey` is the canonical value.
    category: categoryLabels?.get(guide.category) ?? guide.category,
    categoryKey: guide.category,
    vehicles: vehicles.map((v) => v.model),
    ...resolveContentLanguage(translations, lang),
  };
};

const langOnlyQuery = z.object({
  lang: z.enum(SUPPORTED_LANGUAGES).optional(),
});

function requestLang(request: FastifyRequest, queryLang?: string) {
  return resolveRequestLanguage(queryLang, request.headers['accept-language']);
}

export async function guideRoutes(app: FastifyInstance): Promise<void> {
  app.get('/categories', {
    schema: {
      tags: ['Guides'],
      summary: 'List guide categories',
      description:
        'Returns distinct categories of published guides with display labels resolved for the requested language.',
      security: [],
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
      },
    },
    handler: async (request) => {
      const legacy = isLegacyCategoryRequest(request.query);
      const { lang: langParam } = z
        .object({ lang: langQuerySchema })
        .parse(request.query ?? {});
      const lang = requestLang(request, langParam);
      const options = await listCategoryOptions('guide', {
        lang,
        activeOnly: true,
      });
      return { data: legacy ? legacyCategoryValues(options) : options };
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
      const { page, pageSize, search, category, modelId, lang: langParam } =
        guideListQuerySchema.parse(request.query);
      const lang = requestLang(request, langParam);

      const where = {
        isPublished: true,
        ...(category ? { category } : {}),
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
          orderBy: { publishedAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.guide.count({ where }),
      ]);
      const categoryLabels = await loadCategoryLabelMap(
        'guide',
        data.map((g) => g.category),
        lang,
      );

      return {
        data: data.map((g) => toGuideDto(g, lang, categoryLabels)),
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
      querystring: jsonSchema(langOnlyQuery),
      response: {
        200: guideJsonSchema,
        400: errorJsonSchema,
        404: errorJsonSchema,
      },
    },
    handler: async (request, reply) => {
      const id = uuidSchema.parse((request.params as { id: string }).id);
      const { lang: langParam } = langOnlyQuery.parse(request.query ?? {});
      const lang = requestLang(request, langParam);

      const guide = await prisma.guide.findFirst({
        where: { id, isPublished: true },
        select: guideSelect,
      });

      if (!guide) {
        return sendError(reply, 404, 'Not Found', 'Guide not found');
      }
      const categoryLabels = await loadCategoryLabelMap(
        'guide',
        [guide.category],
        lang,
      );
      return toGuideDto(guide, lang, categoryLabels);
    },
  });
}
