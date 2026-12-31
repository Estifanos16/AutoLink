import { z } from 'zod';
import { SUPPORTED_LANGUAGES } from '../lib/i18n.js';

const languageSchema = z.enum(SUPPORTED_LANGUAGES);

const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s\-()]/g, ''))
  .pipe(
    z
      .string()
      .regex(/^\+?[0-9]{7,15}$/, 'Phone must be 7-15 digits, optionally starting with +'),
  );

const emailSchema = z
  .string()
  .trim()
  .transform((v) => v.toLowerCase())
  .pipe(z.email('Invalid email address').max(255));

const registerObject = z.object({
  name: z.string().trim().min(1).max(120),
  password: z.string().min(8).max(128),
  email: emailSchema.optional(),
  phone: phoneSchema.optional(),
  vehicleModelId: z.uuid('Invalid vehicle model'),
  preferredLanguage: languageSchema.optional(),
});

export const registerSchema = registerObject.refine(
  (d) => d.email !== undefined || d.phone !== undefined,
  { message: 'Either email or phone is required' },
);

export const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(255),
  password: z.string().min(1).max(128),
});

const updateProfileObject = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  email: emailSchema.optional(),
  phone: phoneSchema.optional(),
  vehicleModelId: z.uuid('Invalid vehicle model').nullable().optional(),
  preferredLanguage: languageSchema.optional(),
});

export const updateProfileSchema = updateProfileObject.refine(
  (d) => Object.values(d).some((v) => v !== undefined),
  { message: 'At least one field must be provided' },
);

// Documentation-only schemas (no transforms/refinements) for Swagger + Ajv.
export const registerDocSchema = z.object({
  name: z.string(),
  password: z
    .string()
    .describe('Write-only. Minimum 8 characters. Never returned by the API.'),
  email: z.string().optional(),
  phone: z.string().optional(),
  vehicleModelId: z
    .string()
    .uuid()
    .describe('Preferred vehicle model ID from the active catalog'),
  preferredLanguage: z
    .enum(SUPPORTED_LANGUAGES)
    .optional()
    .describe('Interface/content language preference (en, am). Defaults to en.'),
});

export const loginDocSchema = z.object({
  identifier: z.string().describe('Email address or phone number'),
  password: z.string().describe('Write-only.'),
});

export const updateProfileDocSchema = z.object({
  name: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  vehicleModelId: z
    .string()
    .uuid()
    .nullable()
    .optional()
    .describe('Preferred vehicle model ID; null clears the selection'),
  preferredLanguage: z
    .enum(SUPPORTED_LANGUAGES)
    .optional()
    .describe('Interface/content language preference (en, am)'),
});

export const bootstrapOwnerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: emailSchema,
  password: z.string().min(8).max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

export const bootstrapOwnerDocSchema = z.object({
  name: z.string().describe('Full name of the platform owner'),
  email: z.string().describe('Email address; also used to log in'),
  password: z
    .string()
    .describe('Write-only. Minimum 8 characters. Never returned by the API.'),
});

export const changePasswordDocSchema = z.object({
  currentPassword: z.string().describe('Write-only. Current account password.'),
  newPassword: z
    .string()
    .describe('Write-only. Minimum 8 characters.'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type BootstrapOwnerInput = z.infer<typeof bootstrapOwnerSchema>;
