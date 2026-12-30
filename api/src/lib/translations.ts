import type { Prisma, PrismaClient } from '@prisma/client';
import { DEFAULT_LANGUAGE, isLanguageCode } from './i18n.js';

// Helpers for writing per-language translation rows. The base (English)
// content lives on the entity itself; this module only manages the
// additional-language rows in the *Translation tables.

type Db = Prisma.TransactionClient | PrismaClient;

export type TranslationKind =
  | 'vehicleSystem'
  | 'vehicleComponent'
  | 'guide'
  | 'maintenanceProcedure'
  | 'vehicleProblem'
  | 'mediaAsset';

export type TranslationInputMap = Record<string, Record<string, unknown>>;

interface KindConfig {
  delegate: string;
  fk: string;
  fields: readonly string[];
  arrayFields?: readonly string[];
}

const CONFIG: Record<TranslationKind, KindConfig> = {
  vehicleSystem: {
    delegate: 'vehicleSystemTranslation',
    fk: 'systemId',
    fields: ['name', 'description', 'category'],
  },
  vehicleComponent: {
    delegate: 'vehicleComponentTranslation',
    fk: 'componentId',
    fields: ['name', 'description', 'purpose', 'location'],
  },
  guide: {
    delegate: 'guideTranslation',
    fk: 'guideId',
    fields: ['title', 'summary', 'content'],
  },
  maintenanceProcedure: {
    delegate: 'maintenanceProcedureTranslation',
    fk: 'procedureId',
    fields: ['title', 'summary', 'content', 'safetyNotes'],
  },
  vehicleProblem: {
    delegate: 'vehicleProblemTranslation',
    fk: 'problemId',
    fields: [
      'title',
      'summary',
      'symptoms',
      'possibleCauses',
      'diagnosticSteps',
      'repairGuidance',
      'safetyWarnings',
    ],
    arrayFields: ['possibleCauses', 'diagnosticSteps', 'safetyWarnings'],
  },
  mediaAsset: {
    delegate: 'mediaAssetTranslation',
    fk: 'mediaId',
    fields: ['title', 'description', 'altText'],
  },
};

function isEmptyValue(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return true;
  if (Array.isArray(value) && value.length === 0) return true;
  return false;
}

/**
 * Upsert translation rows for an entity. Each entry in `translations` is a
 * language code mapped to the localized field values.
 *
 * - Unknown or default-language (`en`) keys are ignored (English content
 *   belongs to the base columns).
 * - `undefined` fields are left untouched on update.
 * - `null`/empty values clear the corresponding field.
 * - A language entry whose fields are all empty removes the translation row,
 *   giving admins a way to delete a translation.
 */
export async function syncTranslations(
  db: Db,
  kind: TranslationKind,
  ownerId: string,
  translations: TranslationInputMap | null | undefined,
): Promise<void> {
  if (!translations) return;
  const cfg = CONFIG[kind];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const delegate = (db as any)[cfg.delegate];

  for (const [language, raw] of Object.entries(translations)) {
    if (!isLanguageCode(language) || language === DEFAULT_LANGUAGE) continue;

    const fields: Record<string, unknown> = {};
    for (const field of cfg.fields) {
      const value = raw[field];
      if (value === undefined) continue;
      fields[field] = cfg.arrayFields?.includes(field)
        ? Array.isArray(value)
          ? value
          : []
        : (value ?? null);
    }

    const where = {
      [cfg.fk]: ownerId,
      language,
    };
    const hasContent = Object.values(fields).some((v) => !isEmptyValue(v));

    if (!hasContent) {
      await delegate.deleteMany({ where });
      continue;
    }

    const createData: Record<string, unknown> = {
      [cfg.fk]: ownerId,
      language,
    };
    for (const field of cfg.fields) {
      createData[field] =
        fields[field] ?? (cfg.arrayFields?.includes(field) ? [] : null);
    }

    await delegate.upsert({
      where: { [`${cfg.fk}_language`]: { [cfg.fk]: ownerId, language } },
      create: createData,
      update: fields,
    });
  }
}
