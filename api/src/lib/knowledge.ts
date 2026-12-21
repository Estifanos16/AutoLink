import type { Prisma } from '@prisma/client';

// Shared Prisma selects and DTO mappers for the automotive knowledge
// entities, used by public routes, admin routes and the importer.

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

const systemRefSelect = { id: true, name: true } as const;

const vehicleLinkSelect = {
  id: true,
  name: true,
  brand: { select: { id: true, name: true } },
} as const;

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
} as const;

export type SystemRow = Prisma.VehicleSystemGetPayload<{
  select: typeof systemSelect;
}>;

export const toSystemDto = (s: SystemRow) => ({
  id: s.id,
  name: s.name,
  slug: s.slug,
  description: s.description,
  category: s.category,
  isActive: s.isActive,
  componentCount: s._count.components,
  createdAt: s.createdAt.toISOString(),
  updatedAt: s.updatedAt.toISOString(),
});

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
} as const;

export type ComponentRow = Prisma.VehicleComponentGetPayload<{
  select: typeof componentSelect;
}>;

export const toComponentDto = (c: ComponentRow) => ({
  id: c.id,
  systemId: c.systemId,
  name: c.name,
  description: c.description,
  purpose: c.purpose,
  location: c.location,
  isActive: c.isActive,
  system: c.system,
  procedureCount: c._count.procedures,
  problemCount: c._count.problems,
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

export const toSystemDetailDto = (s: SystemDetailRow) => ({
  ...toSystemDto(s),
  components: s.components.map(toComponentDto),
});

const linkedVehiclesSelect = {
  select: { model: { select: vehicleLinkSelect } },
} as const;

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
  component: { select: { id: true, name: true } },
  vehicles: linkedVehiclesSelect,
} as const;

export type ProcedureRow = Prisma.MaintenanceProcedureGetPayload<{
  select: typeof procedureSelect;
}>;

export const toProcedureDto = (p: ProcedureRow) => ({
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
  system: p.system,
  component: p.component,
  vehicles: p.vehicles.map((v) => v.model),
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
});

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
  component: { select: { id: true, name: true } },
  vehicles: linkedVehiclesSelect,
} as const;

export type ProblemRow = Prisma.VehicleProblemGetPayload<{
  select: typeof problemSelect;
}>;

export const toProblemDto = (p: ProblemRow) => ({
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
  system: p.system,
  component: p.component,
  vehicles: p.vehicles.map((v) => v.model),
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
});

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
} as const;

export type MediaRow = Prisma.MediaAssetGetPayload<{
  select: typeof mediaSelect;
}>;

export const toMediaDto = (m: MediaRow) => ({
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
  createdAt: m.createdAt.toISOString(),
  updatedAt: m.updatedAt.toISOString(),
});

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
