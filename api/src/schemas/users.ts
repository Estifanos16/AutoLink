import { z } from 'zod';

const adminEmailSchema = z
  .string()
  .trim()
  .transform((v) => v.toLowerCase())
  .pipe(z.email('Invalid email address').max(255));

export const createAdminSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: adminEmailSchema,
  password: z.string().min(8).max(128),
});

export const adminStatusSchema = z.object({
  isActive: z.boolean(),
});

export const transferOwnershipSchema = z.object({
  email: adminEmailSchema,
  password: z.string().min(1).max(128),
  confirmation: z
    .literal('TRANSFER')
    .describe("Must be exactly 'TRANSFER' to confirm the ownership handover"),
});

// Documentation-only schemas (no transforms/refinements) for Swagger + Ajv.
export const createAdminDocSchema = z.object({
  name: z.string().describe('Full name of the admin account'),
  email: z.string().describe('Email address; also used to log in'),
  password: z
    .string()
    .describe('Write-only. Minimum 8 characters. Never returned by the API.'),
});

export const adminStatusDocSchema = z.object({
  isActive: z.boolean().describe('true to activate, false to deactivate'),
});

export const transferOwnershipDocSchema = z.object({
  email: z.string().describe('Email of the active ADMIN account that becomes the new Owner'),
  password: z.string().describe('Write-only. Current owner password confirmation.'),
  confirmation: z
    .string()
    .describe("Must be exactly 'TRANSFER'"),
});

export const adminUserJsonSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    name: { type: 'string' },
    email: { type: ['string', 'null'] },
    phone: { type: ['string', 'null'] },
    role: { type: 'string', enum: ['DRIVER', 'ADMIN'] },
    isOwner: { type: 'boolean' },
    isActive: { type: 'boolean' },
    createdAt: { type: 'string', format: 'date-time' },
  },
  required: [
    'id',
    'name',
    'email',
    'phone',
    'role',
    'isOwner',
    'isActive',
    'createdAt',
  ],
} as const;

export const adminUsersResponseJsonSchema = {
  type: 'array',
  items: adminUserJsonSchema,
} as const;

export const transferOwnershipResponseJsonSchema = {
  type: 'object',
  properties: {
    message: { type: 'string' },
    user: adminUserJsonSchema,
  },
  required: ['message', 'user'],
} as const;

export type CreateAdminInput = z.infer<typeof createAdminSchema>;
export type AdminStatusInput = z.infer<typeof adminStatusSchema>;
export type TransferOwnershipInput = z.infer<typeof transferOwnershipSchema>;
