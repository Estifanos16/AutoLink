import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from './prisma.js';
import {
  generationCreateSchema,
  configurationCreateSchema,
  systemCreateSchema,
  componentCreateSchema,
  procedureCreateSchema,
  problemCreateSchema,
  mediaCreateSchema,
} from '../schemas/knowledge.js';
import { brandCreateSchema, modelCreateSchema } from '../schemas/vehicles.js';
import { guideCreateSchema } from '../schemas/guides.js';
import { syncTranslations, type TranslationInputMap } from './translations.js';
import { syncImportedCategoryTranslation } from './categories.js';

type Db = Prisma.TransactionClient | PrismaClient;

export type ImportEntityType =
  | 'vehicle-brands'
  | 'vehicle-models'
  | 'vehicle-generations'
  | 'vehicle-configurations'
  | 'systems'
  | 'components'
  | 'procedures'
  | 'problems'
  | 'guides'
  | 'media';

export interface ImportRecord {
  row: number;
  data: Record<string, unknown>;
}

export interface ImportError {
  row: number;
  field?: string;
  message: string;
}

export interface ImportStats {
  imported: number;
  skipped: number;
  failed: number;
  errors: ImportError[];
}

interface Ctx {
  db: Db;
  dryRun: boolean;
  updateExisting: boolean;
  stats: ImportStats;
}

const MAX_ERRORS = 200;

const fail = (ctx: Ctx, row: number, message: string, field?: string) => {
  ctx.stats.failed += 1;
  if (ctx.stats.errors.length < MAX_ERRORS) {
    ctx.stats.errors.push({ row, field, message });
  }
};

const skip = (ctx: Ctx) => {
  ctx.stats.skipped += 1;
};

const ok = (ctx: Ctx) => {
  ctx.stats.imported += 1;
};

const str = (v: unknown): string | undefined => {
  if (v === undefined || v === null) return undefined;
  const s = String(v).trim();
  return s === '' ? undefined : s;
};

const reqStr = (v: unknown): string | undefined => str(v);

const int = (v: unknown): number | undefined => {
  const s = str(v);
  if (s === undefined) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? Math.trunc(n) : undefined;
};

const bool = (v: unknown): boolean | undefined => {
  const s = str(v)?.toLowerCase();
  if (s === undefined) return undefined;
  if (['true', '1', 'yes', 'y'].includes(s)) return true;
  if (['false', '0', 'no', 'n'].includes(s)) return false;
  return undefined;
};

// Array fields accept native arrays, JSON arrays, or ';'/ '|' separated text.
const strArr = (v: unknown): string[] | undefined => {
  if (v === undefined || v === null || v === '') return undefined;
  if (Array.isArray(v)) {
    const out = v.map((x) => String(x).trim()).filter(Boolean);
    return out.length ? out : undefined;
  }
  const s = String(v).trim();
  if (s.startsWith('[')) {
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) {
        const out = parsed.map((x) => String(x).trim()).filter(Boolean);
        return out.length ? out : undefined;
      }
    } catch {
      // fall through to separator split
    }
  }
  const out = s
    .split(/[;|]/)
    .map((x) => x.trim())
    .filter(Boolean);
  return out.length ? out : undefined;
};

const ci = (col: string) => ({ equals: col, mode: 'insensitive' as const });

// ---------- Bilingual import columns ----------
// Amharic content is supplied via `<field>Am` columns (e.g. `nameAm`,
// `titleAm`, `contentAm`). They are written to the entity's translation
// rows for language "am"; the base columns remain English.

interface LocalizedField {
  name: string;
  kind: 'text' | 'list';
}

const AM_FIELDS: Record<string, LocalizedField[]> = {
  systems: [
    { name: 'name', kind: 'text' },
    { name: 'description', kind: 'text' },
  ],
  components: [
    { name: 'name', kind: 'text' },
    { name: 'description', kind: 'text' },
    { name: 'purpose', kind: 'text' },
    { name: 'location', kind: 'text' },
  ],
  procedures: [
    { name: 'title', kind: 'text' },
    { name: 'summary', kind: 'text' },
    { name: 'content', kind: 'text' },
    { name: 'safetyNotes', kind: 'text' },
  ],
  problems: [
    { name: 'title', kind: 'text' },
    { name: 'summary', kind: 'text' },
    { name: 'symptoms', kind: 'text' },
    { name: 'possibleCauses', kind: 'list' },
    { name: 'diagnosticSteps', kind: 'list' },
    { name: 'repairGuidance', kind: 'text' },
    { name: 'safetyWarnings', kind: 'list' },
  ],
  guides: [
    { name: 'title', kind: 'text' },
    { name: 'summary', kind: 'text' },
    { name: 'content', kind: 'text' },
  ],
  media: [
    { name: 'title', kind: 'text' },
    { name: 'description', kind: 'text' },
    { name: 'altText', kind: 'text' },
  ],
};

function extractAmharic(
  entityType: keyof typeof AM_FIELDS,
  data: Record<string, unknown>,
): TranslationInputMap | undefined {
  const fields = AM_FIELDS[entityType];
  if (!fields) return undefined;
  const am: Record<string, unknown> = {};
  for (const field of fields) {
    const raw = data[`${field.name}Am`] ?? data[`${field.name}_am`];
    const value = field.kind === 'list' ? strArr(raw) : str(raw);
    if (value !== undefined) am[field.name] = value;
  }
  return Object.keys(am).length > 0 ? { am } : undefined;
}

async function findBrand(db: Db, name: string) {
  return db.vehicleBrand.findFirst({ where: { name: ci(name) } });
}

async function findModel(db: Db, name: string, brandName?: string) {
  const models = await db.vehicleModel.findMany({
    where: { name: ci(name), isActive: true },
    include: { brand: true },
    take: 10,
  });
  if (!models.length) return null;
  if (brandName) {
    const match = models.find(
      (m) => m.brand.name.toLowerCase() === brandName.toLowerCase(),
    );
    if (match) return match;
    return null;
  }
  return models.length === 1 ? models[0] : null;
}

async function findGeneration(db: Db, modelId: string, ref: string) {
  return db.vehicleGeneration.findFirst({
    where: {
      modelId,
      OR: [{ name: ci(ref) }, { chassisCode: ci(ref) }],
    },
  });
}

async function findSystem(db: Db, ref: string) {
  return db.vehicleSystem.findFirst({
    where: { OR: [{ slug: ci(ref) }, { name: ci(ref) }] },
  });
}

async function findComponent(db: Db, systemId: string, name: string) {
  return db.vehicleComponent.findFirst({
    where: { systemId, name: ci(name) },
  });
}

// Resolve a vehicle reference like "Toyota Camry" or a bare model name.
async function resolveModelRef(db: Db, ref: string) {
  const direct = await findModel(db, ref);
  if (direct) return direct;
  // Try splitting "Brand Model" on the first space.
  const idx = ref.indexOf(' ');
  if (idx > 0) {
    const brandName = ref.slice(0, idx);
    const modelName = ref.slice(idx + 1).trim();
    const byBrand = await db.vehicleModel.findFirst({
      where: { name: ci(modelName), brand: { name: ci(brandName) }, isActive: true },
      include: { brand: true },
    });
    if (byBrand) return byBrand;
  }
  return null;
}

// ---------- Per-entity importers ----------

async function importBrands(records: ImportRecord[], ctx: Ctx) {
  for (const { row, data } of records) {
    const parsed = brandCreateSchema.safeParse({ name: reqStr(data.name) });
    if (!parsed.success || !parsed.data.name) {
      fail(ctx, row, 'Invalid record: name is required', 'name');
      continue;
    }
    const wantActive = bool(data.isActive);
    const existing = await findBrand(ctx.db, parsed.data.name);
    if (existing) {
      if (ctx.updateExisting && wantActive !== undefined) {
        if (!ctx.dryRun) {
          await ctx.db.vehicleBrand.update({
            where: { id: existing.id },
            data: { isActive: wantActive },
          });
        }
        ok(ctx);
      } else {
        skip(ctx);
      }
      continue;
    }
    if (!ctx.dryRun) {
      await ctx.db.vehicleBrand.create({ data: { name: parsed.data.name } });
    }
    ok(ctx);
  }
}

async function importModels(records: ImportRecord[], ctx: Ctx) {
  for (const { row, data } of records) {
    const name = reqStr(data.name);
    const brandName = reqStr(data.brand ?? data.brandName);
    if (!name || !brandName) {
      fail(ctx, row, 'Invalid record: name and brand are required', !name ? 'name' : 'brand');
      continue;
    }
    const brand = await findBrand(ctx.db, brandName);
    if (!brand) {
      fail(ctx, row, `Brand "${brandName}" not found`);
      continue;
    }
    const wantActive = bool(data.isActive);
    const parsed = modelCreateSchema.safeParse({
      brandId: brand.id,
      name,
      description: str(data.description),
    });
    if (!parsed.success) {
      fail(ctx, row, 'Invalid record fields', 'fields');
      continue;
    }
    const existing = await ctx.db.vehicleModel.findUnique({
      where: { brandId_name: { brandId: brand.id, name } },
    });
    if (existing) {
      if (ctx.updateExisting) {
        if (!ctx.dryRun) {
          await ctx.db.vehicleModel.update({
            where: { id: existing.id },
            data: {
              description: parsed.data.description ?? existing.description,
              isActive: wantActive ?? existing.isActive,
            },
          });
        }
        ok(ctx);
      } else {
        skip(ctx);
      }
      continue;
    }
    if (!ctx.dryRun) {
      await ctx.db.vehicleModel.create({ data: parsed.data });
    }
    ok(ctx);
  }
}

async function resolveModelIds(
  db: Db,
  data: Record<string, unknown>,
  row: number,
  ctx: Ctx,
): Promise<string | null> {
  const modelRef = reqStr(data.model ?? data.modelName);
  const brandRef = reqStr(data.brand ?? data.brandName);
  if (!modelRef) {
    fail(ctx, row, 'Missing model reference', 'model');
    return null;
  }
  const model = await findModel(db, modelRef, brandRef);
  if (!model) {
    fail(ctx, row, `Model "${modelRef}"${brandRef ? ` under brand "${brandRef}"` : ''} not found or ambiguous`);
    return null;
  }
  return model.id;
}

async function importGenerations(records: ImportRecord[], ctx: Ctx) {
  for (const { row, data } of records) {
    const name = reqStr(data.name ?? data.generation);
    const modelId = await resolveModelIds(ctx.db, data, row, ctx);
    if (!modelId || !name) {
      if (modelId) fail(ctx, row, 'Missing generation name', 'name');
      continue;
    }
    const parsed = generationCreateSchema.safeParse({
      modelId,
      name,
      chassisCode: str(data.chassisCode ?? data.chassis),
      yearStart: int(data.yearStart ?? data.startYear),
      yearEnd: int(data.yearEnd ?? data.endYear),
      description: str(data.description),
    });
    if (!parsed.success) {
      fail(ctx, row, 'Invalid record fields', 'fields');
      continue;
    }
    const existing = await ctx.db.vehicleGeneration.findUnique({
      where: { modelId_name: { modelId, name: parsed.data.name } },
    });
    if (existing) {
      if (ctx.updateExisting) {
        if (!ctx.dryRun) {
          await ctx.db.vehicleGeneration.update({
            where: { id: existing.id },
            data: {
              chassisCode: parsed.data.chassisCode ?? existing.chassisCode,
              yearStart: parsed.data.yearStart ?? existing.yearStart,
              yearEnd: parsed.data.yearEnd ?? existing.yearEnd,
              description: parsed.data.description ?? existing.description,
            },
          });
        }
        ok(ctx);
      } else {
        skip(ctx);
      }
      continue;
    }
    if (!ctx.dryRun) {
      await ctx.db.vehicleGeneration.create({ data: parsed.data });
    }
    ok(ctx);
  }
}

async function importConfigurations(records: ImportRecord[], ctx: Ctx) {
  for (const { row, data } of records) {
    const name = reqStr(data.name ?? data.configuration);
    const modelId = await resolveModelIds(ctx.db, data, row, ctx);
    if (!modelId || !name) {
      if (modelId) fail(ctx, row, 'Missing configuration name', 'name');
      continue;
    }
    let generationId: string | null | undefined;
    const genRef = reqStr(data.generation ?? data.generationName);
    if (genRef) {
      const gen = await findGeneration(ctx.db, modelId, genRef);
      if (!gen) {
        fail(ctx, row, `Generation "${genRef}" not found for model`);
        continue;
      }
      generationId = gen.id;
    }
    const parsed = configurationCreateSchema.safeParse({
      modelId,
      generationId,
      name,
      engineType: str(data.engineType),
      fuelType: str(data.fuelType),
      displacementCc: int(data.displacementCc ?? data.displacement),
      cylinders: int(data.cylinders),
      horsepower: int(data.horsepower ?? data.power),
      torqueNm: int(data.torqueNm ?? data.torque),
      transmission: str(data.transmission),
      drivetrain: str(data.drivetrain ?? data.drive),
      trim: str(data.trim),
      yearStart: int(data.yearStart ?? data.startYear),
      yearEnd: int(data.yearEnd ?? data.endYear),
      description: str(data.description),
    });
    if (!parsed.success) {
      fail(ctx, row, 'Invalid record fields', 'fields');
      continue;
    }
    const existing = await ctx.db.vehicleConfiguration.findUnique({
      where: { modelId_name: { modelId, name: parsed.data.name } },
    });
    if (existing) {
      if (ctx.updateExisting) {
        const { modelId: _m, ...rest } = parsed.data;
        if (!ctx.dryRun) {
          await ctx.db.vehicleConfiguration.update({
            where: { id: existing.id },
            data: Object.fromEntries(
              Object.entries(rest).filter(([, v]) => v !== undefined),
            ),
          });
        }
        ok(ctx);
      } else {
        skip(ctx);
      }
      continue;
    }
    if (!ctx.dryRun) {
      await ctx.db.vehicleConfiguration.create({ data: parsed.data });
    }
    ok(ctx);
  }
}

async function importSystems(records: ImportRecord[], ctx: Ctx) {
  for (const { row, data } of records) {
    const name = reqStr(data.name);
    const slug = reqStr(data.slug) ?? name?.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (!name || !slug) {
      fail(ctx, row, 'Invalid record: name is required', 'name');
      continue;
    }
    const parsed = systemCreateSchema.safeParse({
      name,
      slug,
      description: str(data.description),
      category: str(data.category),
    });
    if (!parsed.success) {
      fail(ctx, row, 'Invalid record fields', 'fields');
      continue;
    }
    // VehicleSystem.name and .slug are both unique — match on either so a
    // name collision can't abort the surrounding transaction.
    const translations = extractAmharic('systems', data);
    const amCategory = str(data.categoryAm ?? data.category_am);
    const existing = await ctx.db.vehicleSystem.findFirst({
      where: { OR: [{ slug: parsed.data.slug }, { name: ci(parsed.data.name) }] },
    });
    if (existing) {
      if (ctx.updateExisting) {
        if (!ctx.dryRun) {
          const effectiveCategory = parsed.data.category ?? existing.category;
          await ctx.db.vehicleSystem.update({
            where: { id: existing.id },
            data: {
              name: parsed.data.name,
              description: parsed.data.description ?? existing.description,
              category: effectiveCategory,
            },
          });
          await syncTranslations(ctx.db, 'vehicleSystem', existing.id, translations);
          await syncImportedCategoryTranslation(
            ctx.db,
            'system',
            effectiveCategory,
            amCategory,
          );
        }
        ok(ctx);
      } else {
        skip(ctx);
      }
      continue;
    }
    if (!ctx.dryRun) {
      const created = await ctx.db.vehicleSystem.create({ data: parsed.data });
      await syncTranslations(ctx.db, 'vehicleSystem', created.id, translations);
      await syncImportedCategoryTranslation(
        ctx.db,
        'system',
        parsed.data.category,
        amCategory,
      );
    }
    ok(ctx);
  }
}

async function importComponents(records: ImportRecord[], ctx: Ctx) {
  for (const { row, data } of records) {
    const name = reqStr(data.name ?? data.component);
    const systemRef = reqStr(data.system ?? data.systemName);
    if (!name || !systemRef) {
      fail(ctx, row, 'Invalid record: name and system are required', !name ? 'name' : 'system');
      continue;
    }
    const system = await findSystem(ctx.db, systemRef);
    if (!system) {
      fail(ctx, row, `System "${systemRef}" not found`);
      continue;
    }
    const parsed = componentCreateSchema.safeParse({
      systemId: system.id,
      name,
      description: str(data.description),
      purpose: str(data.purpose ?? data.function),
      location: str(data.location),
    });
    if (!parsed.success) {
      fail(ctx, row, 'Invalid record fields', 'fields');
      continue;
    }
    const translations = extractAmharic('components', data);
    const existing = await ctx.db.vehicleComponent.findUnique({
      where: { systemId_name: { systemId: system.id, name: parsed.data.name } },
    });
    if (existing) {
      if (ctx.updateExisting) {
        const { systemId: _s, ...rest } = parsed.data;
        if (!ctx.dryRun) {
          await ctx.db.vehicleComponent.update({
            where: { id: existing.id },
            data: Object.fromEntries(
              Object.entries(rest).filter(([, v]) => v !== undefined),
            ),
          });
          await syncTranslations(ctx.db, 'vehicleComponent', existing.id, translations);
        }
        ok(ctx);
      } else {
        skip(ctx);
      }
      continue;
    }
    if (!ctx.dryRun) {
      const created = await ctx.db.vehicleComponent.create({ data: parsed.data });
      await syncTranslations(ctx.db, 'vehicleComponent', created.id, translations);
    }
    ok(ctx);
  }
}

async function resolveVehicleLinks(
  db: Db,
  data: Record<string, unknown>,
  row: number,
  ctx: Ctx,
): Promise<string[] | null> {
  const refs = strArr(data.vehicles ?? data.vehicleModels ?? data.models);
  if (!refs) return [];
  const ids: string[] = [];
  for (const ref of refs) {
    const model = await resolveModelRef(db, ref);
    if (!model) {
      fail(ctx, row, `Vehicle "${ref}" not found or ambiguous`, 'vehicles');
      return null;
    }
    ids.push(model.id);
  }
  return [...new Set(ids)];
}

const syncLinks = async (
  db: Db,
  table: 'procedureVehicle' | 'problemVehicle' | 'guideVehicle',
  ownerField: 'procedureId' | 'problemId' | 'guideId',
  ownerId: string,
  modelIds: string[],
) => {
  await (db as any)[table].deleteMany({ where: { [ownerField]: ownerId } });
  if (modelIds.length) {
    await (db as any)[table].createMany({
      data: modelIds.map((modelId) => ({ [ownerField]: ownerId, modelId })),
    });
  }
};

async function importProcedures(records: ImportRecord[], ctx: Ctx) {
  for (const { row, data } of records) {
    const title = reqStr(data.title ?? data.name);
    if (!title) {
      fail(ctx, row, 'Missing title', 'title');
      continue;
    }
    const modelIds = await resolveVehicleLinks(ctx.db, data, row, ctx);
    if (modelIds === null) continue;

    let systemId: string | null | undefined;
    const sysRef = reqStr(data.system ?? data.systemName);
    if (sysRef) {
      const sys = await findSystem(ctx.db, sysRef);
      if (!sys) {
        fail(ctx, row, `System "${sysRef}" not found`);
        continue;
      }
      systemId = sys.id;
    }
    let componentId: string | null | undefined;
    const compRef = reqStr(data.component ?? data.componentName);
    if (compRef && systemId) {
      const comp = await findComponent(ctx.db, systemId, compRef);
      if (!comp) {
        fail(ctx, row, `Component "${compRef}" not found in system`);
        continue;
      }
      componentId = comp.id;
    }

    const parsed = procedureCreateSchema.safeParse({
      title,
      summary: str(data.summary ?? data.description),
      content: reqStr(data.content ?? data.steps ?? data.body),
      systemId,
      componentId,
      intervalKm: int(data.intervalKm),
      intervalMonths: int(data.intervalMonths),
      safetyNotes: str(data.safetyNotes),
      source: str(data.source),
      vehicleModelIds: modelIds.length ? modelIds : undefined,
    });
    if (!parsed.success) {
      fail(ctx, row, 'Invalid record fields (content required)', 'fields');
      continue;
    }

    const translations = extractAmharic('procedures', data);
    const existing = await ctx.db.maintenanceProcedure.findFirst({
      where: { title: ci(title) },
    });
    if (existing) {
      if (ctx.updateExisting) {
        if (!ctx.dryRun) {
          const { vehicleModelIds, ...rest } = parsed.data;
          await ctx.db.maintenanceProcedure.update({
            where: { id: existing.id },
            data: Object.fromEntries(
              Object.entries(rest).filter(([, v]) => v !== undefined),
            ),
          });
          await syncTranslations(ctx.db, 'maintenanceProcedure', existing.id, translations);
          if (vehicleModelIds) {
            await syncLinks(ctx.db, 'procedureVehicle', 'procedureId', existing.id, vehicleModelIds);
          }
        }
        ok(ctx);
      } else {
        skip(ctx);
      }
      continue;
    }
    if (!ctx.dryRun) {
      const { vehicleModelIds, ...rest } = parsed.data;
      const created = await ctx.db.maintenanceProcedure.create({
        data: { ...rest, isPublished: false },
      });
      await syncTranslations(ctx.db, 'maintenanceProcedure', created.id, translations);
      if (vehicleModelIds?.length) {
        await syncLinks(ctx.db, 'procedureVehicle', 'procedureId', created.id, vehicleModelIds);
      }
    }
    ok(ctx);
  }
}

async function importProblems(records: ImportRecord[], ctx: Ctx) {
  for (const { row, data } of records) {
    const title = reqStr(data.title ?? data.name ?? data.problem);
    if (!title) {
      fail(ctx, row, 'Missing title', 'title');
      continue;
    }
    const modelIds = await resolveVehicleLinks(ctx.db, data, row, ctx);
    if (modelIds === null) continue;

    let systemId: string | null | undefined;
    const sysRef = reqStr(data.system ?? data.systemName);
    if (sysRef) {
      const sys = await findSystem(ctx.db, sysRef);
      if (!sys) {
        fail(ctx, row, `System "${sysRef}" not found`);
        continue;
      }
      systemId = sys.id;
    }
    let componentId: string | null | undefined;
    const compRef = reqStr(data.component ?? data.componentName);
    if (compRef && systemId) {
      const comp = await findComponent(ctx.db, systemId, compRef);
      if (!comp) {
        fail(ctx, row, `Component "${compRef}" not found in system`);
        continue;
      }
      componentId = comp.id;
    }

    const parsed = problemCreateSchema.safeParse({
      title,
      summary: str(data.summary ?? data.description),
      symptoms: str(data.symptoms),
      possibleCauses: strArr(data.possibleCauses ?? data.causes),
      diagnosticSteps: strArr(data.diagnosticSteps ?? data.diagnostics ?? data.steps),
      repairGuidance: str(data.repairGuidance ?? data.repair),
      safetyWarnings: strArr(data.safetyWarnings ?? data.warnings),
      severity: str(data.severity)?.toUpperCase() as
        | 'LOW'
        | 'MEDIUM'
        | 'HIGH'
        | 'CRITICAL'
        | undefined,
      systemId,
      componentId,
      source: str(data.source),
      vehicleModelIds: modelIds.length ? modelIds : undefined,
    });
    if (!parsed.success) {
      fail(ctx, row, 'Invalid record fields', 'fields');
      continue;
    }

    const translations = extractAmharic('problems', data);
    const existing = await ctx.db.vehicleProblem.findFirst({
      where: { title: ci(title) },
    });
    if (existing) {
      if (ctx.updateExisting) {
        if (!ctx.dryRun) {
          const { vehicleModelIds, ...rest } = parsed.data;
          await ctx.db.vehicleProblem.update({
            where: { id: existing.id },
            data: Object.fromEntries(
              Object.entries(rest).filter(([, v]) => v !== undefined),
            ),
          });
          await syncTranslations(ctx.db, 'vehicleProblem', existing.id, translations);
          if (vehicleModelIds) {
            await syncLinks(ctx.db, 'problemVehicle', 'problemId', existing.id, vehicleModelIds);
          }
        }
        ok(ctx);
      } else {
        skip(ctx);
      }
      continue;
    }
    if (!ctx.dryRun) {
      const { vehicleModelIds, ...rest } = parsed.data;
      const created = await ctx.db.vehicleProblem.create({
        data: { ...rest, isPublished: false },
      });
      await syncTranslations(ctx.db, 'vehicleProblem', created.id, translations);
      if (vehicleModelIds?.length) {
        await syncLinks(ctx.db, 'problemVehicle', 'problemId', created.id, vehicleModelIds);
      }
    }
    ok(ctx);
  }
}

async function importGuides(records: ImportRecord[], ctx: Ctx) {
  for (const { row, data } of records) {
    const title = reqStr(data.title ?? data.name);
    let slug = reqStr(data.slug);
    if (!slug && title) {
      slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    }
    if (!title || !slug) {
      fail(ctx, row, 'Invalid record: title is required', 'title');
      continue;
    }
    const modelIds = await resolveVehicleLinks(ctx.db, data, row, ctx);
    if (modelIds === null) continue;

    const parsed = guideCreateSchema.safeParse({
      title,
      slug,
      summary: str(data.summary ?? data.description),
      content: reqStr(data.content ?? data.body),
      category: str(data.category) ?? 'General',
    });
    if (!parsed.success) {
      fail(ctx, row, 'Invalid record fields (content required)', 'fields');
      continue;
    }

    const translations = extractAmharic('guides', data);
    const amCategory = str(data.categoryAm ?? data.category_am);
    const existing = await ctx.db.guide.findUnique({ where: { slug: parsed.data.slug } });
    if (existing) {
      if (ctx.updateExisting) {
        if (!ctx.dryRun) {
          await ctx.db.guide.update({
            where: { id: existing.id },
            data: {
              title: parsed.data.title,
              summary: parsed.data.summary ?? existing.summary,
              content: parsed.data.content ?? existing.content,
              category: parsed.data.category,
            },
          });
          await syncTranslations(ctx.db, 'guide', existing.id, translations);
          await syncImportedCategoryTranslation(
            ctx.db,
            'guide',
            parsed.data.category,
            amCategory,
          );
          if (modelIds.length) {
            await syncLinks(ctx.db, 'guideVehicle', 'guideId', existing.id, modelIds);
          }
        }
        ok(ctx);
      } else {
        skip(ctx);
      }
      continue;
    }
    if (!ctx.dryRun) {
      const created = await ctx.db.guide.create({
        data: { ...parsed.data, slug: parsed.data.slug ?? slug, isPublished: false },
      });
      await syncTranslations(ctx.db, 'guide', created.id, translations);
      await syncImportedCategoryTranslation(
        ctx.db,
        'guide',
        parsed.data.category,
        amCategory,
      );
      if (modelIds.length) {
        await syncLinks(ctx.db, 'guideVehicle', 'guideId', created.id, modelIds);
      }
    }
    ok(ctx);
  }
}

async function importMedia(records: ImportRecord[], ctx: Ctx) {
  for (const { row, data } of records) {
    const url = reqStr(data.url);
    if (!url) {
      fail(ctx, row, 'Missing url', 'url');
      continue;
    }
    const parsed = mediaCreateSchema.safeParse({
      type: (str(data.type)?.toUpperCase() as any) ?? 'IMAGE',
      url,
      title: str(data.title),
      description: str(data.description),
      altText: str(data.altText ?? data.alt),
      source: str(data.source),
      license: str(data.license),
      attribution: str(data.attribution),
      ownerType: str(data.ownerType),
      ownerId: str(data.ownerId),
    });
    if (!parsed.success) {
      fail(ctx, row, 'Invalid record fields', 'fields');
      continue;
    }
    const translations = extractAmharic('media', data);
    const existing = await ctx.db.mediaAsset.findUnique({ where: { url: parsed.data.url } });
    if (existing) {
      if (ctx.updateExisting) {
        if (!ctx.dryRun) {
          const { type: _t, ...rest } = parsed.data;
          await ctx.db.mediaAsset.update({
            where: { id: existing.id },
            data: Object.fromEntries(
              Object.entries(rest).filter(([, v]) => v !== undefined),
            ),
          });
          await syncTranslations(ctx.db, 'mediaAsset', existing.id, translations);
        }
        ok(ctx);
      } else {
        skip(ctx);
      }
      continue;
    }
    if (!ctx.dryRun) {
      const created = await ctx.db.mediaAsset.create({ data: parsed.data });
      await syncTranslations(ctx.db, 'mediaAsset', created.id, translations);
    }
    ok(ctx);
  }
}

export async function runImport(
  entityType: ImportEntityType,
  records: ImportRecord[],
  opts: { dryRun: boolean; updateExisting: boolean },
): Promise<ImportStats> {
  const stats: ImportStats = { imported: 0, skipped: 0, failed: 0, errors: [] };

  // Each record runs in its own transaction so one bad row can't abort a batch.
  for (const record of records) {
    const ctx: Ctx = {
      db: prisma,
      dryRun: opts.dryRun,
      updateExisting: opts.updateExisting,
      stats,
    };
    try {
      if (opts.dryRun) {
        await dispatch(entityType, [record], ctx);
      } else {
        await prisma.$transaction(async (tx) => {
          await dispatch(entityType, [record], { ...ctx, db: tx });
        });
      }
    } catch (err) {
      fail(ctx, record.row, err instanceof Error ? err.message : 'Database error');
    }
  }
  return stats;
}

async function dispatch(entityType: ImportEntityType, records: ImportRecord[], ctx: Ctx) {
  switch (entityType) {
    case 'vehicle-brands':
      return importBrands(records, ctx);
    case 'vehicle-models':
      return importModels(records, ctx);
    case 'vehicle-generations':
      return importGenerations(records, ctx);
    case 'vehicle-configurations':
      return importConfigurations(records, ctx);
    case 'systems':
      return importSystems(records, ctx);
    case 'components':
      return importComponents(records, ctx);
    case 'procedures':
      return importProcedures(records, ctx);
    case 'problems':
      return importProblems(records, ctx);
    case 'guides':
      return importGuides(records, ctx);
    case 'media':
      return importMedia(records, ctx);
  }
}
