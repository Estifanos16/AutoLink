import { z } from 'zod';

export const uuidSchema = z.uuid('Invalid ID format');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const modelListQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().min(1).max(100).optional(),
  brandId: uuidSchema.optional(),
});

export const adminBrandListQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().min(1).max(100).optional(),
});

export const adminModelListQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().min(1).max(100).optional(),
  brandId: uuidSchema.optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const brandCreateSchema = z.object({
  name: z.string().trim().min(1).max(100),
});

export const brandUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((d) => d.name !== undefined || d.isActive !== undefined, {
    message: 'At least one field must be provided',
  });

export const modelCreateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(1000).optional(),
  brandId: uuidSchema,
});

export const modelUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    brandId: uuidSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (d) =>
      d.name !== undefined ||
      d.description !== undefined ||
      d.brandId !== undefined ||
      d.isActive !== undefined,
    { message: 'At least one field must be provided' },
  );

// Documentation-only schemas (plain types, no coercion/refinements).
export const paginationDocSchema = z.object({
  page: z.string().optional().describe('Page number, default 1'),
  pageSize: z
    .string()
    .optional()
    .describe('Items per page, default 20, max 100'),
});

export const modelListDocSchema = paginationDocSchema.extend({
  search: z.string().optional().describe('Case-insensitive model name search'),
  brandId: z.string().uuid().optional().describe('Filter by brand ID'),
});

export const adminBrandListDocSchema = paginationDocSchema.extend({
  search: z.string().optional().describe('Case-insensitive brand name search'),
});

export const adminModelListDocSchema = paginationDocSchema.extend({
  search: z.string().optional().describe('Case-insensitive model name search'),
  brandId: z.string().uuid().optional().describe('Filter by brand ID'),
  isActive: z
    .enum(['true', 'false'])
    .optional()
    .describe('Filter by active status'),
});

export const brandCreateDocSchema = z.object({
  name: z.string().describe('Brand name (unique)'),
});

export const brandWriteDocSchema = z.object({
  name: z.string().optional().describe('Brand name (unique)'),
  isActive: z
    .boolean()
    .optional()
    .describe('Admin only: activate or deactivate the brand'),
});

export const modelCreateDocSchema = z.object({
  name: z.string().describe('Model name (unique within its brand)'),
  description: z.string().optional(),
  brandId: z.string().uuid().describe('Parent brand ID'),
});

export const modelWriteDocSchema = z.object({
  name: z.string().optional().describe('Model name (unique within its brand)'),
  description: z.string().nullable().optional(),
  brandId: z.string().uuid().optional().describe('Parent brand ID'),
  isActive: z
    .boolean()
    .optional()
    .describe('Admin only: activate or deactivate the model'),
});

export const paginationMetaJsonSchema = {
  type: 'object',
  properties: {
    page: { type: 'number' },
    pageSize: { type: 'number' },
    total: { type: 'number' },
    totalPages: { type: 'number' },
  },
  required: ['page', 'pageSize', 'total', 'totalPages'],
};

export const brandJsonSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    isActive: { type: 'boolean' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
  required: ['id', 'name', 'isActive', 'createdAt', 'updatedAt'],
};

export const modelJsonSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    description: { type: ['string', 'null'] },
    isActive: { type: 'boolean' },
    brandId: { type: 'string', format: 'uuid' },
    brand: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        name: { type: 'string' },
      },
    },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
  required: ['id', 'name', 'description', 'isActive', 'brandId', 'createdAt', 'updatedAt'],
};

export const paginatedBrandsResponse = {
  type: 'object',
  properties: {
    data: { type: 'array', items: brandJsonSchema },
    pagination: paginationMetaJsonSchema,
  },
  required: ['data', 'pagination'],
};

export const paginatedModelsResponse = {
  type: 'object',
  properties: {
    data: { type: 'array', items: modelJsonSchema },
    pagination: paginationMetaJsonSchema,
  },
  required: ['data', 'pagination'],
};

export const brandDetailResponse = {
  type: 'object',
  properties: {
    ...brandJsonSchema.properties,
    models: { type: 'array', items: modelJsonSchema },
  },
  required: [...brandJsonSchema.required, 'models'],
};

export const errorJsonSchema = {
  type: 'object',
  properties: {
    statusCode: { type: 'number' },
    error: { type: 'string' },
    message: { type: 'string' },
  },
  required: ['statusCode', 'error', 'message'],
};
