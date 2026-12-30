import { z } from 'zod';
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES, isLanguageCode } from '../lib/i18n.js';
import { paginationQuerySchema } from './vehicles.js';

const optionalText = (max: number) => z.string().trim().max(max).optional();
const nullableText = (max: number) =>
  z.string().trim().max(max).nullable().optional();
const optionalInt = () => z.number().int().optional();

// ---------- Localization ----------

/** Optional `?lang=` content-language selector for public list endpoints. */
export const langQuerySchema = z.enum(SUPPORTED_LANGUAGES).optional();

const translationText = (max: number) =>
  z.string().trim().max(max).nullish();
const translationTextList = z
  .array(z.string().trim().min(1).max(500))
  .max(50)
  .nullish();

/**
 * Map of language code -> localized fields. Only non-default languages are
 * allowed; English content lives in the base fields of each entity.
 */
export function translationsField<S extends z.ZodTypeAny>(item: S) {
  return z
    .record(z.string(), item)
    .superRefine((rec, ctx) => {
      for (const key of Object.keys(rec)) {
        if (!isLanguageCode(key)) {
          ctx.addIssue({
            code: 'custom',
            message: `Unsupported language code "${key}"`,
          });
        } else if (key === DEFAULT_LANGUAGE) {
          ctx.addIssue({
            code: 'custom',
            message: `Language "${key}" content belongs to the base fields`,
          });
        }
      }
    });
}

const systemTranslationInput = z.object({
  name: translationText(120),
  description: translationText(2000),
});

const componentTranslationInput = z.object({
  name: translationText(160),
  description: translationText(2000),
  purpose: translationText(2000),
  location: translationText(200),
});

const procedureTranslationInput = z.object({
  title: translationText(200),
  summary: translationText(500),
  content: translationText(20000),
  safetyNotes: translationText(2000),
});

const problemTranslationInput = z.object({
  title: translationText(200),
  summary: translationText(500),
  symptoms: translationText(4000),
  possibleCauses: translationTextList,
  diagnosticSteps: translationTextList,
  repairGuidance: translationText(4000),
  safetyWarnings: translationTextList,
});

const mediaTranslationInput = z.object({
  title: translationText(200),
  description: translationText(2000),
  altText: translationText(300),
});

// ---------- Vehicle generations ----------

export const generationCreateSchema = z.object({
  modelId: z.uuid('Invalid model ID'),
  name: z.string().trim().min(1).max(120),
  chassisCode: optionalText(60),
  yearStart: optionalInt(),
  yearEnd: optionalInt(),
  description: optionalText(2000),
});

export const generationUpdateSchema = generationCreateSchema
  .omit({ modelId: true })
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: 'At least one field must be provided',
  });

export const generationListQuerySchema = paginationQuerySchema.extend({
  modelId: z.uuid().optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  search: z.string().trim().min(1).max(100).optional(),
});

// ---------- Vehicle configurations ----------

export const configurationCreateSchema = z.object({
  modelId: z.uuid('Invalid model ID'),
  generationId: z.uuid('Invalid generation ID').nullable().optional(),
  name: z.string().trim().min(1).max(160),
  engineType: optionalText(60),
  fuelType: optionalText(60),
  displacementCc: z.number().int().positive().optional(),
  cylinders: z.number().int().min(1).max(16).optional(),
  horsepower: z.number().int().positive().optional(),
  torqueNm: z.number().int().positive().optional(),
  transmission: optionalText(60),
  drivetrain: optionalText(60),
  trim: optionalText(120),
  yearStart: optionalInt(),
  yearEnd: optionalInt(),
  description: optionalText(2000),
});

export const configurationUpdateSchema = configurationCreateSchema
  .omit({ modelId: true })
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: 'At least one field must be provided',
  });

export const configurationListQuerySchema = paginationQuerySchema.extend({
  modelId: z.uuid().optional(),
  generationId: z.uuid().optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  search: z.string().trim().min(1).max(100).optional(),
});

// ---------- Systems ----------

export const systemCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(140)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase kebab-case'),
  description: optionalText(2000),
  category: optionalText(60),
  translations: translationsField(systemTranslationInput).optional(),
});

export const systemUpdateSchema = systemCreateSchema
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: 'At least one field must be provided',
  });

export const systemListQuerySchema = paginationQuerySchema.extend({
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  category: optionalText(60),
  search: z.string().trim().min(1).max(100).optional(),
  lang: langQuerySchema,
});

export const systemBulkCreateSchema = z.object({
  systems: z
    .array(
      systemCreateSchema.extend({
        category: z.string().trim().min(1).max(60),
      }),
    )
    .min(1)
    .max(100),
});

// ---------- Components ----------

export const componentCreateSchema = z.object({
  systemId: z.uuid('Invalid system ID'),
  name: z.string().trim().min(1).max(160),
  description: optionalText(2000),
  purpose: optionalText(2000),
  location: optionalText(200),
  translations: translationsField(componentTranslationInput).optional(),
});

export const componentUpdateSchema = componentCreateSchema
  .omit({ systemId: true })
  .partial()
  .extend({
    systemId: z.uuid('Invalid system ID').optional(),
    isActive: z.boolean().optional(),
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: 'At least one field must be provided',
  });

export const componentListQuerySchema = paginationQuerySchema.extend({
  systemId: z.uuid().optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  search: z.string().trim().min(1).max(100).optional(),
  lang: langQuerySchema,
});

// ---------- Procedures ----------

const stringList = z.array(z.string().trim().min(1).max(500)).max(50).optional();

export const procedureCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  summary: optionalText(500),
  content: z.string().trim().min(1).max(20000),
  systemId: z.uuid('Invalid system ID').nullable().optional(),
  componentId: z.uuid('Invalid component ID').nullable().optional(),
  intervalKm: z.number().int().positive().optional(),
  intervalMonths: z.number().int().positive().optional(),
  safetyNotes: optionalText(2000),
  source: optionalText(300),
  vehicleModelIds: z.array(z.uuid()).max(100).optional(),
  translations: translationsField(procedureTranslationInput).optional(),
});

export const procedureUpdateSchema = procedureCreateSchema
  .partial()
  .extend({ isPublished: z.boolean().optional() })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: 'At least one field must be provided',
  });

export const knowledgeListQuerySchema = paginationQuerySchema.extend({
  modelId: z.uuid().optional(),
  systemId: z.uuid().optional(),
  componentId: z.uuid().optional(),
  search: z.string().trim().min(1).max(100).optional(),
  lang: langQuerySchema,
});

// ---------- Problems ----------

export const problemCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  summary: optionalText(500),
  symptoms: optionalText(4000),
  possibleCauses: stringList,
  diagnosticSteps: stringList,
  repairGuidance: optionalText(4000),
  safetyWarnings: stringList,
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  systemId: z.uuid('Invalid system ID').nullable().optional(),
  componentId: z.uuid('Invalid component ID').nullable().optional(),
  source: optionalText(300),
  vehicleModelIds: z.array(z.uuid()).max(100).optional(),
  translations: translationsField(problemTranslationInput).optional(),
});

export const problemUpdateSchema = problemCreateSchema
  .partial()
  .extend({ isPublished: z.boolean().optional() })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: 'At least one field must be provided',
  });

// ---------- Media ----------

export const mediaCreateSchema = z.object({
  type: z.enum(['IMAGE', 'DIAGRAM', 'VIDEO', 'AUDIO', 'DOCUMENT']),
  url: z.string().trim().url('Invalid URL').max(1000),
  title: optionalText(200),
  description: optionalText(2000),
  altText: optionalText(300),
  source: optionalText(300),
  license: optionalText(200),
  attribution: optionalText(300),
  ownerType: optionalText(60),
  ownerId: z.uuid('Invalid owner ID').nullable().optional(),
  translations: translationsField(mediaTranslationInput).optional(),
});

export const mediaUpdateSchema = mediaCreateSchema
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: 'At least one field must be provided',
  });

export const mediaListQuerySchema = paginationQuerySchema.extend({
  ownerType: optionalText(60),
  ownerId: z.uuid().optional(),
  type: z.enum(['IMAGE', 'DIAGRAM', 'VIDEO', 'AUDIO', 'DOCUMENT']).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  lang: langQuerySchema,
});

// ---------- Dataset sources ----------

export const datasetSourceCreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  license: optionalText(300),
  attribution: optionalText(500),
  url: z.string().trim().url('Invalid URL').max(1000).optional(),
  description: optionalText(2000),
});

export const datasetSourceUpdateSchema = datasetSourceCreateSchema
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: 'At least one field must be provided',
  });

// ---------- Imports ----------

export const importEntityTypes = [
  'vehicle-brands',
  'vehicle-models',
  'vehicle-generations',
  'vehicle-configurations',
  'systems',
  'components',
  'procedures',
  'problems',
  'guides',
  'media',
] as const;

export const importRequestSchema = z
  .object({
    entityType: z.enum(importEntityTypes),
    records: z.array(z.record(z.string(), z.unknown())).max(10000).optional(),
    csv: z.string().max(5_000_000).optional(),
    fileName: z.string().trim().max(300).optional(),
    sourceId: z.uuid().nullable().optional(),
    sourceName: z.string().trim().max(200).optional(),
    license: z.string().trim().max(300).optional(),
    attribution: z.string().trim().max(500).optional(),
    dryRun: z.boolean().optional(),
    updateExisting: z.boolean().optional(),
  })
  .refine((d) => (d.records && d.records.length > 0) || (d.csv && d.csv.trim() !== ''), {
    message: 'Provide either records or csv content',
  });

export const importBatchListQuerySchema = paginationQuerySchema.extend({
  entityType: z.enum(importEntityTypes).optional(),
  status: z.enum(['VALIDATED', 'IMPORTED', 'FAILED']).optional(),
});

// ---------- Documentation schemas (Swagger/Ajv) ----------

const translationsDocField = z
  .record(z.string(), z.record(z.string(), z.any()))
  .optional()
  .describe(
    'Optional translations keyed by language code (e.g. "am"). English content belongs to the base fields.',
  );

const str = z.string();
const strOrNull = z.union([z.string(), z.null()]);
const intOrNull = z.union([z.number().int(), z.null()]);
const bool = z.boolean();
const isoDate = z.string();

const modelRefJson = z.object({
  id: str,
  name: str,
  brand: z.object({ id: str, name: str }),
});

const namedRefJson = z.object({ id: str, name: str });
const systemRefJson = namedRefJson;
const componentRefJson = z.object({
  id: str,
  name: str,
  system: systemRefJson,
});
const vehicleRefJson = z.object({
  id: str,
  name: str,
  brand: z.object({ id: str, name: str }),
});

export const generationJsonSchema = z.object({
  id: str,
  modelId: str,
  name: str,
  chassisCode: strOrNull,
  yearStart: intOrNull,
  yearEnd: intOrNull,
  description: strOrNull,
  isActive: bool,
  model: modelRefJson,
  configurationCount: z.number().int(),
  createdAt: isoDate,
  updatedAt: isoDate,
});

export const configurationJsonSchema = z.object({
  id: str,
  modelId: str,
  generationId: strOrNull,
  name: str,
  engineType: strOrNull,
  fuelType: strOrNull,
  displacementCc: intOrNull,
  cylinders: intOrNull,
  horsepower: intOrNull,
  torqueNm: intOrNull,
  transmission: strOrNull,
  drivetrain: strOrNull,
  trim: strOrNull,
  yearStart: intOrNull,
  yearEnd: intOrNull,
  description: strOrNull,
  isActive: bool,
  model: modelRefJson,
  generation: namedRefJson.nullable(),
  createdAt: isoDate,
  updatedAt: isoDate,
});

const languageMetaJson = {
  language: str.optional().describe('Resolved content language (falls back to en)'),
  availableLanguages: z
    .array(str)
    .optional()
    .describe('Languages with content for this entity'),
};

const systemTranslationJson = z.object({
  language: str,
  name: strOrNull,
  description: strOrNull,
});

const componentTranslationJson = z.object({
  language: str,
  name: strOrNull,
  description: strOrNull,
  purpose: strOrNull,
  location: strOrNull,
});

const procedureTranslationJson = z.object({
  language: str,
  title: strOrNull,
  summary: strOrNull,
  content: strOrNull,
  safetyNotes: strOrNull,
});

const problemTranslationJson = z.object({
  language: str,
  title: strOrNull,
  summary: strOrNull,
  symptoms: strOrNull,
  possibleCauses: z.array(str),
  diagnosticSteps: z.array(str),
  repairGuidance: strOrNull,
  safetyWarnings: z.array(str),
});

const mediaTranslationJson = z.object({
  language: str,
  title: strOrNull,
  description: strOrNull,
  altText: strOrNull,
});

export const systemJsonSchema = z.object({
  id: str,
  name: str,
  slug: str,
  description: strOrNull,
  category: strOrNull.describe('Category display label in the resolved language'),
  categoryKey: strOrNull.describe('Canonical English category value used for filtering'),
  isActive: bool,
  componentCount: z.number().int(),
  createdAt: isoDate,
  updatedAt: isoDate,
  ...languageMetaJson,
  translations: z.array(systemTranslationJson).optional(),
});

const localizedComponentJson = z.object({
  id: str,
  systemId: str,
  name: str,
  description: strOrNull,
  purpose: strOrNull,
  location: strOrNull,
  isActive: bool,
  system: systemRefJson,
  procedureCount: z.number().int(),
  problemCount: z.number().int(),
  createdAt: isoDate,
  updatedAt: isoDate,
  ...languageMetaJson,
  translations: z.array(componentTranslationJson).optional(),
});

export const systemDetailJsonSchema = systemJsonSchema.extend({
  components: z.array(localizedComponentJson),
});

export const componentJsonSchema = localizedComponentJson;

const linkedVehicleJson = z.object({
  id: str,
  name: str,
  brand: z.object({ id: str, name: str }),
});

export const procedureJsonSchema = z.object({
  id: str,
  title: str,
  summary: strOrNull,
  content: str,
  systemId: strOrNull,
  componentId: strOrNull,
  intervalKm: intOrNull,
  intervalMonths: intOrNull,
  safetyNotes: strOrNull,
  source: strOrNull,
  isPublished: bool,
  publishedAt: strOrNull,
  system: systemRefJson.nullable(),
  component: namedRefJson.nullable(),
  vehicles: z.array(linkedVehicleJson),
  createdAt: isoDate,
  updatedAt: isoDate,
  ...languageMetaJson,
  translations: z.array(procedureTranslationJson).optional(),
});

export const problemJsonSchema = z.object({
  id: str,
  title: str,
  summary: strOrNull,
  symptoms: strOrNull,
  possibleCauses: z.array(str),
  diagnosticSteps: z.array(str),
  repairGuidance: strOrNull,
  safetyWarnings: z.array(str),
  severity: strOrNull,
  systemId: strOrNull,
  componentId: strOrNull,
  source: strOrNull,
  isPublished: bool,
  publishedAt: strOrNull,
  system: systemRefJson.nullable(),
  component: namedRefJson.nullable(),
  vehicles: z.array(linkedVehicleJson),
  createdAt: isoDate,
  updatedAt: isoDate,
  ...languageMetaJson,
  translations: z.array(problemTranslationJson).optional(),
});

export const mediaJsonSchema = z.object({
  id: str,
  type: z.enum(['IMAGE', 'DIAGRAM', 'VIDEO', 'AUDIO', 'DOCUMENT']),
  url: str,
  title: strOrNull,
  description: strOrNull,
  altText: strOrNull,
  source: strOrNull,
  license: strOrNull,
  attribution: strOrNull,
  ownerType: strOrNull,
  ownerId: strOrNull,
  isActive: bool,
  createdAt: isoDate,
  updatedAt: isoDate,
  ...languageMetaJson,
  translations: z.array(mediaTranslationJson).optional(),
});

export const datasetSourceJsonSchema = z.object({
  id: str,
  name: str,
  license: strOrNull,
  attribution: strOrNull,
  url: strOrNull,
  description: strOrNull,
  isActive: bool,
  createdAt: isoDate,
  updatedAt: isoDate,
});

export const importBatchJsonSchema = z.object({
  id: str,
  entityType: str,
  status: z.enum(['VALIDATED', 'IMPORTED', 'FAILED']),
  dryRun: bool,
  sourceId: strOrNull,
  sourceName: strOrNull,
  license: strOrNull,
  attribution: strOrNull,
  fileName: strOrNull,
  totalRecords: z.number().int(),
  imported: z.number().int(),
  skipped: z.number().int(),
  failed: z.number().int(),
  errors: z.any().nullable(),
  createdById: strOrNull,
  createdAt: isoDate,
  completedAt: strOrNull,
});

export const modelOverviewJsonSchema = z.object({
  model: modelRefJson.extend({
    description: strOrNull,
    isActive: bool,
  }),
  generations: z.array(generationJsonSchema.omit({ model: true })),
  configurations: z.array(configurationJsonSchema.omit({ model: true })),
  systems: z.array(systemJsonSchema),
  procedures: z.array(procedureJsonSchema),
  problems: z.array(problemJsonSchema),
  guides: z.array(
    z.object({
      id: str,
      title: str,
      slug: str,
      summary: strOrNull,
      category: str.describe('Category display label in the resolved language'),
      categoryKey: str.describe('Canonical English category value'),
      publishedAt: strOrNull,
      language: str.optional(),
      availableLanguages: z.array(str).optional(),
    }),
  ),
  media: z.array(mediaJsonSchema),
});

// Doc schemas for request bodies
export const generationDocSchema = z.object({
  modelId: str.describe('Vehicle model UUID'),
  name: str.describe('Generation name or chassis code label'),
  chassisCode: str.optional(),
  yearStart: z.number().int().optional(),
  yearEnd: z.number().int().optional(),
  description: str.optional(),
});

export const configurationDocSchema = z.object({
  modelId: str.describe('Vehicle model UUID'),
  generationId: str.nullable().optional(),
  name: str,
  engineType: str.optional(),
  fuelType: str.optional(),
  displacementCc: z.number().int().optional(),
  cylinders: z.number().int().optional(),
  horsepower: z.number().int().optional(),
  torqueNm: z.number().int().optional(),
  transmission: str.optional(),
  drivetrain: str.optional(),
  trim: str.optional(),
  yearStart: z.number().int().optional(),
  yearEnd: z.number().int().optional(),
  description: str.optional(),
});

export const systemDocSchema = z.object({
  name: str,
  slug: str.describe('Lowercase kebab-case identifier'),
  description: str.optional(),
  category: str.optional(),
  translations: translationsDocField,
});

export const componentDocSchema = z.object({
  systemId: str,
  name: str,
  description: str.optional(),
  purpose: str.optional(),
  location: str.optional(),
  translations: translationsDocField,
});

export const procedureDocSchema = z.object({
  title: str,
  summary: str.optional(),
  content: str.describe('Full procedure text/steps'),
  systemId: str.nullable().optional(),
  componentId: str.nullable().optional(),
  intervalKm: z.number().int().optional(),
  intervalMonths: z.number().int().optional(),
  safetyNotes: str.optional(),
  source: str.optional(),
  vehicleModelIds: z.array(str).optional(),
  translations: translationsDocField,
});

export const problemDocSchema = z.object({
  title: str,
  summary: str.optional(),
  symptoms: str.optional(),
  possibleCauses: z.array(str).optional(),
  diagnosticSteps: z.array(str).optional(),
  repairGuidance: str.optional(),
  safetyWarnings: z.array(str).optional(),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  systemId: str.nullable().optional(),
  componentId: str.nullable().optional(),
  source: str.optional(),
  vehicleModelIds: z.array(str).optional(),
  translations: translationsDocField,
});

export const mediaDocSchema = z.object({
  type: z.enum(['IMAGE', 'DIAGRAM', 'VIDEO', 'AUDIO', 'DOCUMENT']),
  url: str,
  title: str.optional(),
  description: str.optional(),
  altText: str.optional(),
  source: str.optional(),
  license: str.optional(),
  attribution: str.optional(),
  ownerType: str.optional(),
  ownerId: str.nullable().optional(),
  translations: translationsDocField,
});

export const datasetSourceDocSchema = z.object({
  name: str,
  license: str.optional(),
  attribution: str.optional(),
  url: str.optional(),
  description: str.optional(),
});

export const guideVehiclesDocSchema = z.object({
  modelIds: z.array(str).describe('Vehicle model UUIDs to link to the guide'),
});export const importRequestDocSchema = z.object({
  entityType: z
    .enum([
      'vehicle-brands',
      'vehicle-models',
      'vehicle-generations',
      'vehicle-configurations',
      'systems',
      'components',
      'procedures',
      'problems',
      'guides',
      'media',
    ])
    .describe('Which entity the records belong to'),
  records: z
    .array(z.record(z.string(), z.unknown()))
    .optional()
    .describe('JSON records; provide either records or csv'),
  csv: z.string().optional().describe('CSV text with a header row'),
  fileName: str.optional(),
  sourceId: str.nullable().optional(),
  sourceName: str.optional(),
  license: str.optional(),
  attribution: str.optional(),
  dryRun: z.boolean().optional().describe('Validate only; write nothing'),
  updateExisting: z
    .boolean()
    .optional()
    .describe('Update matched records instead of skipping them'),
});

export type GenerationCreateInput = z.infer<typeof generationCreateSchema>;
export type ConfigurationCreateInput = z.infer<typeof configurationCreateSchema>;
export type SystemCreateInput = z.infer<typeof systemCreateSchema>;
export type SystemBulkCreateInput = z.infer<typeof systemBulkCreateSchema>;
export type ComponentCreateInput = z.infer<typeof componentCreateSchema>;
export type ProcedureCreateInput = z.infer<typeof procedureCreateSchema>;
export type ProblemCreateInput = z.infer<typeof problemCreateSchema>;
export type MediaCreateInput = z.infer<typeof mediaCreateSchema>;
export type DatasetSourceCreateInput = z.infer<typeof datasetSourceCreateSchema>;
