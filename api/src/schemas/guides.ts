import { z } from 'zod';
import { SUPPORTED_LANGUAGES } from '../lib/i18n.js';
import { translationsField } from './knowledge.js';
import {
  errorJsonSchema,
  paginationMetaJsonSchema,
} from './vehicles.js';

const langQuery = z.enum(SUPPORTED_LANGUAGES).optional();

const translationText = (max: number) => z.string().trim().max(max).nullish();

const guideTranslationInput = z.object({
  title: translationText(200),
  summary: translationText(500),
  content: translationText(50000),
});

export const guideListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().min(1).max(50).optional(),
  modelId: z.uuid('Invalid model ID').optional(),
  lang: langQuery,
});

export const guideCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase letters, numbers and hyphens')
    .optional(),
  summary: z.string().trim().max(500).optional(),
  content: z.string().trim().min(1).max(50000),
  category: z.string().trim().min(1).max(50),
  translations: translationsField(guideTranslationInput).optional(),
});

export const guideUpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    slug: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase letters, numbers and hyphens')
      .optional(),
    summary: z.string().trim().max(500).nullable().optional(),
    content: z.string().trim().min(1).max(50000).optional(),
    category: z.string().trim().min(1).max(50).optional(),
    translations: translationsField(guideTranslationInput).optional(),
  })
  .refine(
    (d) =>
      d.title !== undefined ||
      d.slug !== undefined ||
      d.summary !== undefined ||
      d.content !== undefined ||
      d.category !== undefined ||
      d.translations !== undefined,
    { message: 'At least one field must be provided' },
  );

export const adminGuideListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().min(1).max(50).optional(),
  isPublished: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  modelId: z.uuid('Invalid model ID').optional(),
});

export const guideStatusSchema = z.object({
  isPublished: z.boolean(),
});

export const guideVehiclesSchema = z.object({
  modelIds: z.array(z.uuid('Invalid model ID')).max(100),
});

// Documentation-only schemas (plain types, no coercion/refinements).
export const guideListDocSchema = z.object({
  page: z.string().optional().describe('Page number, default 1'),
  pageSize: z.string().optional().describe('Items per page, default 20, max 100'),
  search: z.string().optional().describe('Search guide title and content'),
  category: z.string().optional().describe('Filter by category'),
  modelId: z.string().uuid().optional().describe('Filter by linked vehicle model ID'),
  lang: z
    .enum(SUPPORTED_LANGUAGES)
    .optional()
    .describe('Content language (en, am). Falls back to Accept-Language header, then en.'),
});

export const adminGuideListDocSchema = z.object({
  page: z.string().optional().describe('Page number, default 1'),
  pageSize: z.string().optional().describe('Items per page, default 20, max 100'),
  search: z.string().optional().describe('Search guide title and content'),
  category: z.string().optional().describe('Filter by category'),
  isPublished: z
    .enum(['true', 'false'])
    .optional()
    .describe('Filter by publication status'),
  modelId: z.string().uuid().optional().describe('Filter by linked vehicle model ID'),
});

export const guideWriteDocSchema = z.object({
  title: z.string().optional().describe('Guide title'),
  slug: z
    .string()
    .optional()
    .describe('URL slug; auto-generated from title when omitted'),
  summary: z.string().nullable().optional(),
  content: z.string().optional().describe('Guide body (required on create)'),
  category: z.string().optional().describe('Category name'),
  translations: z
    .record(z.string(), z.record(z.string(), z.any()))
    .optional()
    .describe('Optional translations keyed by language code (e.g. "am")'),
});

export const guideStatusDocSchema = z.object({
  isPublished: z.boolean().describe('true to publish, false to unpublish'),
});

export const guideVehiclesDocSchema = z.object({
  modelIds: z
    .array(z.string().uuid())
    .describe('Vehicle model UUIDs to link to the guide; replaces existing links'),
});

export const guideJsonSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    title: { type: 'string' },
    slug: { type: 'string' },
    summary: { type: ['string', 'null'] },
    content: { type: 'string' },
    category: { type: 'string', description: 'Category display label in the resolved language' },
    categoryKey: { type: 'string', description: 'Canonical English category value' },
    isPublished: { type: 'boolean' },
    publishedAt: { type: ['string', 'null'], format: 'date-time' },
    authorId: { type: ['string', 'null'], format: 'uuid' },
    vehicles: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          brand: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              name: { type: 'string' },
            },
          },
        },
      },
    },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
    language: { type: 'string', description: 'Resolved content language' },
    availableLanguages: {
      type: 'array',
      items: { type: 'string' },
      description: 'Languages with content for this guide',
    },
    translations: {
      type: 'array',
      description: 'Admin only: all stored translations',
      items: {
        type: 'object',
        properties: {
          language: { type: 'string' },
          title: { type: ['string', 'null'] },
          summary: { type: ['string', 'null'] },
          content: { type: ['string', 'null'] },
        },
      },
    },
  },
  required: [
    'id',
    'title',
    'slug',
    'summary',
    'content',
    'category',
    'categoryKey',
    'isPublished',
    'publishedAt',
    'authorId',
    'vehicles',
    'createdAt',
    'updatedAt',
  ],
};

export const paginatedGuidesResponse = {
  type: 'object',
  properties: {
    data: { type: 'array', items: guideJsonSchema },
    pagination: paginationMetaJsonSchema,
  },
  required: ['data', 'pagination'],
};

// Admin list returns the same guide shape (published and unpublished).
export const paginatedAdminGuidesResponse = paginatedGuidesResponse;

export { errorJsonSchema };
