import { z } from 'zod';
import {
  errorJsonSchema,
  paginationMetaJsonSchema,
} from './vehicles.js';

export const guideListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().min(1).max(50).optional(),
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
  })
  .refine(
    (d) =>
      d.title !== undefined ||
      d.slug !== undefined ||
      d.summary !== undefined ||
      d.content !== undefined ||
      d.category !== undefined,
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
});

export const guideStatusSchema = z.object({
  isPublished: z.boolean(),
});

// Documentation-only schemas (plain types, no coercion/refinements).
export const guideListDocSchema = z.object({
  page: z.string().optional().describe('Page number, default 1'),
  pageSize: z.string().optional().describe('Items per page, default 20, max 100'),
  search: z.string().optional().describe('Search guide title and content'),
  category: z.string().optional().describe('Filter by category'),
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
});

export const guideStatusDocSchema = z.object({
  isPublished: z.boolean().describe('true to publish, false to unpublish'),
});

export const guideJsonSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    title: { type: 'string' },
    slug: { type: 'string' },
    summary: { type: ['string', 'null'] },
    content: { type: 'string' },
    category: { type: 'string' },
    isPublished: { type: 'boolean' },
    publishedAt: { type: ['string', 'null'], format: 'date-time' },
    authorId: { type: ['string', 'null'], format: 'uuid' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
  required: [
    'id',
    'title',
    'slug',
    'summary',
    'content',
    'category',
    'isPublished',
    'publishedAt',
    'authorId',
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
