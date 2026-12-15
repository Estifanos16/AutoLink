import { z } from 'zod';
import {
  errorJsonSchema,
  paginationMetaJsonSchema,
  uuidSchema,
} from './vehicles.js';

export const assistanceStatusSchema = z.enum([
  'OPEN',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
  'CANCELLED',
]);

export const assistanceCreateSchema = z.object({
  description: z.string().trim().min(10).max(2000),
});

export const assistanceStatusUpdateSchema = z.object({
  status: assistanceStatusSchema,
});

export const driverRequestListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: assistanceStatusSchema.optional(),
});

export const adminRequestListQuerySchema = driverRequestListQuerySchema.extend({
  driverId: uuidSchema.optional(),
});

// Documentation-only schemas (plain types, no coercion/refinements).
export const assistanceCreateDocSchema = z.object({
  description: z
    .string()
    .describe('Description of the assistance needed (10-2000 characters)'),
});

export const assistanceStatusDocSchema = z.object({
  status: assistanceStatusSchema.describe(
    'New status: OPEN, IN_PROGRESS, RESOLVED, CLOSED or CANCELLED',
  ),
});

export const driverListDocSchema = z.object({
  page: z.string().optional().describe('Page number, default 1'),
  pageSize: z.string().optional().describe('Items per page, default 20, max 100'),
  status: z
    .string()
    .optional()
    .describe('Filter by status: OPEN, IN_PROGRESS, RESOLVED, CLOSED, CANCELLED'),
});

export const adminListDocSchema = driverListDocSchema.extend({
  driverId: z.string().uuid().optional().describe('Filter by driver ID'),
});

const driverSummaryJsonSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    phone: { type: ['string', 'null'] },
  },
  required: ['id', 'name', 'phone'],
};

export const assistanceRequestJsonSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    description: { type: 'string' },
    status: {
      type: 'string',
      enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED'],
    },
    driverId: { type: 'string', format: 'uuid' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
  required: ['id', 'description', 'status', 'driverId', 'createdAt', 'updatedAt'],
};

export const adminAssistanceRequestJsonSchema = {
  type: 'object',
  properties: {
    ...assistanceRequestJsonSchema.properties,
    driver: driverSummaryJsonSchema,
  },
  required: [...assistanceRequestJsonSchema.required, 'driver'],
};

export const paginatedAssistanceResponse = {
  type: 'object',
  properties: {
    data: { type: 'array', items: assistanceRequestJsonSchema },
    pagination: paginationMetaJsonSchema,
  },
  required: ['data', 'pagination'],
};

export const paginatedAdminAssistanceResponse = {
  type: 'object',
  properties: {
    data: { type: 'array', items: adminAssistanceRequestJsonSchema },
    pagination: paginationMetaJsonSchema,
  },
  required: ['data', 'pagination'],
};

export { errorJsonSchema };
