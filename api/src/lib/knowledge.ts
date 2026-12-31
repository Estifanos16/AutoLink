import type { Prisma } from '@prisma/client';
import {
  DEFAULT_LANGUAGE,
  availableLanguages,
  overlayTranslation,
  type LanguageCode,
} from './i18n.js';

// Shared Prisma selects and DTO mappers for the automotive knowledge
// entities, used by public routes, admin routes and the importer.
//
// Base columns hold English content; `translations` rows hold additional
// languages. Public DTOs resolve the requested language with per-field
// fallback to English; admin DTOs expose every translation for editing.

const modelRefSelect = {
  id: true,
  name: true,
  brand: { select: { id: true, name: true } },
} as const;

export const generationSelect = {
  id: true,
  modelId: true,
  name: true,
  chassisCode: true,
  yearStart: true,
  yearEnd: true,
  description: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  model: { select: modelRefSelect },
  _count: { select: { configurations: true } },
} as const;

export type GenerationRow = Prisma.VehicleGenerationGetPayload<{
  select: typeof generationSelect;
}>;

export const toGenerationDto = (g: GenerationRow) => ({
  id: g.id,
  modelId: g.modelId,
  name: g.name,
  chassisCode: g.chassisCode,
  yearStart: g.yearStart,
  yearEnd: g.yearEnd,
  description: g.description,
  isActive: g.isActive,
  model: g.model,
  configurationCount: g._count.configurations,
  createdAt: g.createdAt.toISOString(),
  updatedAt: g.updatedAt.toISOString(),
});

export const configurationSelect = {
  id: true,
  modelId: true,
  generationId: true,
  name: true,
  engineType: true,
  fuelType: true,
  displacementCc: true,
  cylinders: true,
  horsepower: true,
  torqueNm: true,
  transmission: true,
  drivetrain: true,
  trim: true,
  yearStart: true,
  yearEnd: true,
  description: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  model: { select: modelRefSelect },
  generation: { select: { id: true, name: true } },
} as const;

export type ConfigurationRow = Prisma.VehicleConfigurationGetPayload<{
  select: typeof configurationSelect;
}>;

export const toConfigurationDto = (c: ConfigurationRow) => ({
  id: c.id,
  modelId: c.modelId,
  generationId: c.generationId,
  name: c.name,
  engineType: c.engineType,
  fuelType: c.fuelType,
  displacementCc: c.displacementCc,
  cylinders: c.cylinders,
  horsepower: c.horsepower,
  torqueNm: c.torqueNm,
  transmission: c.transmission,
  drivetrain: c.drivetrain,
  trim: c.trim,
  yearStart: c.yearStart,
  yearEnd: c.yearEnd,
  description: c.description,
  isActive: c.isActive,
  model: c.model,
  generation: c.generation,
  createdAt: c.createdAt.toISOString(),
  updatedAt: c.updatedAt.toISOString(),
});

export const generationDetailSelect = {
  ...generationSelect,
  configurations: {
    select: configurationSelect,
    orderBy: { name: 'asc' as const },
  },
} as const;

// ---------- Translation select fragments ----------

const systemTranslationSelect = {
  language: true,
  name: true,
  description: true,
} as const;

const componentTranslationSelect = {
  language: true,
  name: true,
  description: true,
  purpose: true,
  location: true,
} as const;

const procedureTranslationSelect = {
  language: true,
  title: true,
  summary: true,
  content: true,
  safetyNotes: true,
} as const;

const problemTranslationSelect = {
  language: true,
  title: true,
  summary: true,
  symptoms: true,
  possibleCauses: true,
  diagnosticSteps: true,
  repairGuidance: true,
  safetyWarnings: true,
} as const;

const mediaTranslationSelect = {
  language: true,
  title: true,
  description: true,
  altText: true,
} as const;

const nameTranslationSelect = { language: true, name: true } as const;

const systemRefSelect = {
  id: true,
  name: true,
  translations: { select: nameTranslationSelect },
} as const;

const componentRefSelect = {
  id: true,
  name: true,
  translations: { select: nameTranslationSelect },
} as const;

const linkedVehiclesSelect = {
  select: { model: { select: modelRefSelect } },
} as const;

// ---------- Shared localization helpers ----------

type TranslationRow = { language: string };

function pickTranslation<T extends TranslationRow>(
  translations: T[] | undefined,
  lang: LanguageCode,
): T | undefined {
  return translations?.find((t) => t.language === lang);
}

function languageMeta(
  translations: TranslationRow[] | undefined,
  lang: LanguageCode,
  translation: TranslationRow | undefined,
) {
  return {
    language: translation ? lang : DEFAULT_LANGUAGE,
    availableLanguages: availableLanguages(translations),
  };
}

/** Localize a {id,name} reference (system/component names inside other DTOs). */
function localizeNameRef<T extends { id: string; name: string; translations?: { language: string; name: string | null }[] }>(
  ref: T | null,
  lang: LanguageCode,
): { id: string; name: string } | null {
  if (!ref) return null;
  const tr = pickTranslation(ref.translations, lang);
  return { id: ref.id, name: overlayTranslation({ name: ref.name }, tr).name };
}

// ---------- Systems ----------

export const systemSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  category: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { components: true } },
  translations: { select: systemTranslationSelect },
} as const;

export type SystemRow = Prisma.VehicleSystemGetPayload<{
  select: typeof systemSelect;
}>;

export const toSystemDto = (
  s: SystemRow,
  lang: LanguageCode = DEFAULT_LANGUAGE,
  categoryLabels?: Map<string, string>,
) => {
  const tr = pickTranslation(s.translations, lang);
  const localized = overlayTranslation(
    { name: s.name, description: s.description },
    tr,
  );
  return {
    id: s.id,
    slug: s.slug,
    ...localized,
    // `category` is the display label for the requested language;
    // `categoryKey` is the canonical English value used for filtering.
    category: s.category ? (categoryLabels?.get(s.category) ?? s.category) : s.category,
    categoryKey: s.category,
    isActive: s.isActive,
    componentCount: s._count.components,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    ...languageMeta(s.translations, lang, tr),
  };
};

export const toSystemAdminDto = (s: SystemRow) => ({
  id: s.id,
  name: s.name,
  slug: s.slug,
  description: s.description,
  category: s.category,
  categoryKey: s.category,
  isActive: s.isActive,
  componentCount: s._count.components,
  translations: s.translations.map((t) => ({
    language: t.language,
    name: t.name,
    description: t.description,
  })),
  availableLanguages: availableLanguages(s.translations),
  createdAt: s.createdAt.toISOString(),
  updatedAt: s.updatedAt.toISOString(),
});

// ---------- Components ----------

export const componentSelect = {
  id: true,
  systemId: true,
  name: true,
  description: true,
  purpose: true,
  location: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  system: { select: systemRefSelect },
  _count: { select: { procedures: true, problems: true } },
  translations: { select: componentTranslationSelect },
} as const;

export type ComponentRow = Prisma.VehicleComponentGetPayload<{
  select: typeof componentSelect;
}>;

export const toComponentDto = (
  c: ComponentRow,
  lang: LanguageCode = DEFAULT_LANGUAGE,
) => {
  const tr = pickTranslation(c.translations, lang);
  const localized = overlayTranslation(
    {
      name: c.name,
      description: c.description,
      purpose: c.purpose,
      location: c.location,
    },
    tr,
  );
  return {
    id: c.id,
    systemId: c.systemId,
    ...localized,
    isActive: c.isActive,
    system: localizeNameRef(c.system, lang),
    procedureCount: c._count.procedures,
    problemCount: c._count.problems,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    ...languageMeta(c.translations, lang, tr),
  };
};

export const toComponentAdminDto = (c: ComponentRow) => ({
  id: c.id,
  systemId: c.systemId,
  name: c.name,
  description: c.description,
  purpose: c.purpose,
  location: c.location,
  isActive: c.isActive,
  system: c.system ? { id: c.system.id, name: c.system.name } : null,
  procedureCount: c._count.procedures,
  problemCount: c._count.problems,
  translations: c.translations.map((t) => ({
    language: t.language,
    name: t.name,
    description: t.description,
    purpose: t.purpose,
    location: t.location,
  })),
  availableLanguages: availableLanguages(c.translations),
  createdAt: c.createdAt.toISOString(),
  updatedAt: c.updatedAt.toISOString(),
});

export const systemDetailSelect = {
  ...systemSelect,
  components: {
    select: componentSelect,
    orderBy: { name: 'asc' as const },
  },
} as const;

export type SystemDetailRow = Prisma.VehicleSystemGetPayload<{
  select: typeof systemDetailSelect;
}>;

export const toSystemDetailDto = (
  s: SystemDetailRow,
  lang: LanguageCode = DEFAULT_LANGUAGE,
  categoryLabels?: Map<string, string>,
) => ({
  ...toSystemDto(s, lang, categoryLabels),
  components: s.components.map((c) => toComponentDto(c, lang)),
});

export const toSystemDetailAdminDto = (s: SystemDetailRow) => ({
  ...toSystemAdminDto(s),
  components: s.components.map(toComponentAdminDto),
});

// ---------- Procedures ----------

export const procedureSelect = {
  id: true,
  title: true,
  summary: true,
  content: true,
  systemId: true,
  componentId: true,
  intervalKm: true,
  intervalMonths: true,
  safetyNotes: true,
  source: true,
  isPublished: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  system: { select: systemRefSelect },
  component: { select: componentRefSelect },
  vehicles: linkedVehiclesSelect,
  translations: { select: procedureTranslationSelect },
} as const;

export type ProcedureRow = Prisma.MaintenanceProcedureGetPayload<{
  select: typeof procedureSelect;
}>;

export const toProcedureDto = (
  p: ProcedureRow,
  lang: LanguageCode = DEFAULT_LANGUAGE,
) => {
  const tr = pickTranslation(p.translations, lang);
  const localized = overlayTranslation(
    {
      title: p.title,
      summary: p.summary,
      content: p.content,
      safetyNotes: p.safetyNotes,
    },
    tr,
  );
  return {
    id: p.id,
    ...localized,
    systemId: p.systemId,
    componentId: p.componentId,
    intervalKm: p.intervalKm,
    intervalMonths: p.intervalMonths,
    source: p.source,
    isPublished: p.isPublished,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    system: localizeNameRef(p.system, lang),
    component: localizeNameRef(p.component, lang),
    vehicles: p.vehicles.map((v) => v.model),
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    ...languageMeta(p.translations, lang, tr),
  };
};

export const toProcedureAdminDto = (p: ProcedureRow) => ({
  id: p.id,
  title: p.title,
  summary: p.summary,
  content: p.content,
  systemId: p.systemId,
  componentId: p.componentId,
  intervalKm: p.intervalKm,
  intervalMonths: p.intervalMonths,
  safetyNotes: p.safetyNotes,
  source: p.source,
  isPublished: p.isPublished,
  publishedAt: p.publishedAt?.toISOString() ?? null,
  system: p.system ? { id: p.system.id, name: p.system.name } : null,
  component: p.component ? { id: p.component.id, name: p.component.name } : null,
  vehicles: p.vehicles.map((v) => v.model),
  translations: p.translations.map((t) => ({
    language: t.language,
    title: t.title,
    summary: t.summary,
    content: t.content,
    safetyNotes: t.safetyNotes,
  })),
  availableLanguages: availableLanguages(p.translations),
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
});

// ---------- Problems ----------

export const problemSelect = {
  id: true,
  title: true,
  summary: true,
  symptoms: true,
  possibleCauses: true,
  diagnosticSteps: true,
  repairGuidance: true,
  safetyWarnings: true,
  severity: true,
  systemId: true,
  componentId: true,
  source: true,
  isPublished: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  system: { select: systemRefSelect },
  component: { select: componentRefSelect },
  vehicles: linkedVehiclesSelect,
  translations: { select: problemTranslationSelect },
} as const;

export type ProblemRow = Prisma.VehicleProblemGetPayload<{
  select: typeof problemSelect;
}>;

export const toProblemDto = (
  p: ProblemRow,
  lang: LanguageCode = DEFAULT_LANGUAGE,
) => {
  const tr = pickTranslation(p.translations, lang);
  const localized = overlayTranslation(
    {
      title: p.title,
      summary: p.summary,
      symptoms: p.symptoms,
      possibleCauses: p.possibleCauses,
      diagnosticSteps: p.diagnosticSteps,
      repairGuidance: p.repairGuidance,
      safetyWarnings: p.safetyWarnings,
    },
    tr,
  );
  return {
    id: p.id,
    ...localized,
    severity: p.severity,
    systemId: p.systemId,
    componentId: p.componentId,
    source: p.source,
    isPublished: p.isPublished,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    system: localizeNameRef(p.system, lang),
    component: localizeNameRef(p.component, lang),
    vehicles: p.vehicles.map((v) => v.model),
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    ...languageMeta(p.translations, lang, tr),
  };
};

export const toProblemAdminDto = (p: ProblemRow) => ({
  id: p.id,
  title: p.title,
  summary: p.summary,
  symptoms: p.symptoms,
  possibleCauses: p.possibleCauses,
  diagnosticSteps: p.diagnosticSteps,
  repairGuidance: p.repairGuidance,
  safetyWarnings: p.safetyWarnings,
  severity: p.severity,
  systemId: p.systemId,
  componentId: p.componentId,
  source: p.source,
  isPublished: p.isPublished,
  publishedAt: p.publishedAt?.toISOString() ?? null,
  system: p.system ? { id: p.system.id, name: p.system.name } : null,
  component: p.component ? { id: p.component.id, name: p.component.name } : null,
  vehicles: p.vehicles.map((v) => v.model),
  translations: p.translations.map((t) => ({
    language: t.language,
    title: t.title,
    summary: t.summary,
    symptoms: t.symptoms,
    possibleCauses: t.possibleCauses,
    diagnosticSteps: t.diagnosticSteps,
    repairGuidance: t.repairGuidance,
    safetyWarnings: t.safetyWarnings,
  })),
  availableLanguages: availableLanguages(p.translations),
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
});

// ---------- Media ----------

export const mediaSelect = {
  id: true,
  type: true,
  url: true,
  title: true,
  description: true,
  altText: true,
  source: true,
  license: true,
  attribution: true,
  ownerType: true,
  ownerId: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  translations: { select: mediaTranslationSelect },
} as const;

export type MediaRow = Prisma.MediaAssetGetPayload<{
  select: typeof mediaSelect;
}>;

export const toMediaDto = (
  m: MediaRow,
  lang: LanguageCode = DEFAULT_LANGUAGE,
) => {
  const tr = pickTranslation(m.translations, lang);
  const localized = overlayTranslation(
    { title: m.title, description: m.description, altText: m.altText },
    tr,
  );
  return {
    id: m.id,
    type: m.type,
    url: m.url,
    ...localized,
    source: m.source,
    license: m.license,
    attribution: m.attribution,
    ownerType: m.ownerType,
    ownerId: m.ownerId,
    isActive: m.isActive,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
    ...languageMeta(m.translations, lang, tr),
  };
};

export const toMediaAdminDto = (m: MediaRow) => ({
  id: m.id,
  type: m.type,
  url: m.url,
  title: m.title,
  description: m.description,
  altText: m.altText,
  source: m.source,
  license: m.license,
  attribution: m.attribution,
  ownerType: m.ownerType,
  ownerId: m.ownerId,
  isActive: m.isActive,
  translations: m.translations.map((t) => ({
    language: t.language,
    title: t.title,
    description: t.description,
    altText: t.altText,
  })),
  availableLanguages: availableLanguages(m.translations),
  createdAt: m.createdAt.toISOString(),
  updatedAt: m.updatedAt.toISOString(),
});

// ---------- Dataset sources & import batches (untranslated) ----------

export const datasetSourceSelect = {
  id: true,
  name: true,
  license: true,
  attribution: true,
  url: true,
  description: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export type DatasetSourceRow = Prisma.DatasetSourceGetPayload<{
  select: typeof datasetSourceSelect;
}>;

export const toDatasetSourceDto = (s: DatasetSourceRow) => ({
  id: s.id,
  name: s.name,
  license: s.license,
  attribution: s.attribution,
  url: s.url,
  description: s.description,
  isActive: s.isActive,
  createdAt: s.createdAt.toISOString(),
  updatedAt: s.updatedAt.toISOString(),
});

export const importBatchSelect = {
  id: true,
  entityType: true,
  status: true,
  dryRun: true,
  sourceId: true,
  sourceName: true,
  license: true,
  attribution: true,
  fileName: true,
  totalRecords: true,
  imported: true,
  skipped: true,
  failed: true,
  errors: true,
  createdById: true,
  createdAt: true,
  completedAt: true,
} as const;

export type ImportBatchRow = Prisma.ImportBatchGetPayload<{
  select: typeof importBatchSelect;
}>;

export const toImportBatchDto = (b: ImportBatchRow) => ({
  id: b.id,
  entityType: b.entityType,
  status: b.status,
  dryRun: b.dryRun,
  sourceId: b.sourceId,
  sourceName: b.sourceName,
  license: b.license,
  attribution: b.attribution,
  fileName: b.fileName,
  totalRecords: b.totalRecords,
  imported: b.imported,
  skipped: b.skipped,
  failed: b.failed,
  errors: b.errors,
  createdById: b.createdById,
  createdAt: b.createdAt.toISOString(),
  completedAt: b.completedAt?.toISOString() ?? null,
});
