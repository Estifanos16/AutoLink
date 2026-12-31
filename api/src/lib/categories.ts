import type { Prisma } from '@prisma/client';
import { prisma } from './prisma.js';
import { DEFAULT_LANGUAGE, type LanguageCode } from './i18n.js';

// Centralized knowledge-category labels.
//
// `VehicleSystem.category` and `Guide.category` store the canonical English
// label and double as the filter key. Display names for other languages live
// in KnowledgeCategoryTranslation rows keyed by (scope, category, language),
// so one Amharic label is shared by every entity using the same category.
// `scope` is 'system' or 'guide'; `language` uses the shared language
// registry, and 'en' rows may exist as managed-category markers.

export const CATEGORY_SCOPES = ['system', 'guide'] as const;
export type CategoryScope = (typeof CATEGORY_SCOPES)[number];

export function isCategoryScope(value: unknown): value is CategoryScope {
  return (
    typeof value === 'string' &&
    (CATEGORY_SCOPES as readonly string[]).includes(value)
  );
}

/** One selectable category: `value` is the canonical filter key. */
export interface CategoryOption {
  value: string;
  label: string;
  /** Language the label was actually resolved from (may be 'en'). */
  language: LanguageCode;
}

/**
 * Backward compatibility: category endpoints returned `{data: string[]}`
 * before localization. Clients that predate the `{value, label, language}`
 * options shape never send a `lang` query parameter, so its absence selects
 * the legacy string-array response. New clients always pass `lang`.
 */
export function isLegacyCategoryRequest(query: unknown): boolean {
  return (query as Record<string, unknown> | null | undefined)?.lang === undefined;
}

/** Strip options down to the legacy canonical-value string array. */
export function legacyCategoryValues(options: CategoryOption[]): string[] {
  return options.map((o) => o.value);
}

export interface ManagedCategory {
  category: string;
  usageCount: number;
  /** True when the category is used by at least one entity. */
  inUse: boolean;
  /** True when translation/registry rows exist for this category. */
  managed: boolean;
  translations: { language: string; name: string }[];
}

type Db = Prisma.TransactionClient | typeof prisma;

function cleanCategory(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

async function entityCategories(
  scope: CategoryScope,
  opts: { activeOnly?: boolean } = {},
  db: Db = prisma,
): Promise<{ category: string; count: number }[]> {
  if (scope === 'system') {
    const rows = await db.vehicleSystem.groupBy({
      by: ['category'],
      where: {
        category: { not: null },
        ...(opts.activeOnly ? { isActive: true } : {}),
      },
      _count: { _all: true },
    });
    return rows
      .map((r) => ({ category: cleanCategory(r.category), count: r._count._all }))
      .filter((r): r is { category: string; count: number } => r.category !== null);
  }
  const rows = await db.guide.groupBy({
    by: ['category'],
    where: {
      ...(opts.activeOnly ? { isPublished: true } : {}),
    },
    _count: { _all: true },
  });
  return rows
    .map((r) => ({ category: cleanCategory(r.category), count: r._count._all }))
    .filter((r): r is { category: string; count: number } => r.category !== null);
}

async function translationRows(
  scope: CategoryScope,
  categories?: string[],
  db: Db = prisma,
) {
  return db.knowledgeCategoryTranslation.findMany({
    where: {
      scope,
      ...(categories ? { category: { in: categories } } : {}),
    },
    select: { category: true, language: true, name: true },
    orderBy: { category: 'asc' },
  });
}

/**
 * Resolve the display label for one canonical category in `lang`.
 * Falls back to the 'en' row name, then to the canonical string itself.
 */
export function resolveCategoryLabel(
  rows: { language: string; name: string }[] | undefined,
  category: string,
  lang: LanguageCode,
): { label: string; language: LanguageCode } {
  const byLang = new Map(rows?.map((r) => [r.language, r.name]) ?? []);
  const direct = byLang.get(lang);
  if (direct) return { label: direct, language: lang };
  const en = byLang.get(DEFAULT_LANGUAGE);
  if (en) return { label: en, language: DEFAULT_LANGUAGE };
  return { label: category, language: DEFAULT_LANGUAGE };
}

/**
 * Build a canonical-category -> display-label map for a set of entities.
 * Used to localize the `category` field of system/guide DTOs.
 */
export async function loadCategoryLabelMap(
  scope: CategoryScope,
  categories: (string | null | undefined)[],
  lang: LanguageCode,
  db: Db = prisma,
): Promise<Map<string, string>> {
  const keys = [
    ...new Set(categories.map(cleanCategory).filter((c): c is string => c !== null)),
  ];
  const map = new Map<string, string>();
  if (keys.length === 0) return map;
  const rows = await translationRows(scope, keys, db);
  const grouped = new Map<string, { language: string; name: string }[]>();
  for (const r of rows) {
    const list = grouped.get(r.category) ?? [];
    list.push(r);
    grouped.set(r.category, list);
  }
  for (const key of keys) {
    map.set(key, resolveCategoryLabel(grouped.get(key), key, lang).label);
  }
  return map;
}

/**
 * Selectable category options for pickers/filters.
 * `includeManaged` adds categories that only exist as translation rows
 * (pre-registered by admins, not yet used by any entity).
 */
export async function listCategoryOptions(
  scope: CategoryScope,
  opts: { lang: LanguageCode; includeManaged?: boolean; activeOnly?: boolean },
): Promise<CategoryOption[]> {
  const [usage, rows] = await Promise.all([
    entityCategories(scope, { activeOnly: opts.activeOnly }),
    translationRows(scope),
  ]);

  const usageByCategory = new Map(usage.map((u) => [u.category, u.count]));
  const candidates = new Set(usageByCategory.keys());
  if (opts.includeManaged) {
    for (const r of rows) candidates.add(r.category);
  }

  const grouped = new Map<string, { language: string; name: string }[]>();
  for (const r of rows) {
    if (!candidates.has(r.category)) continue;
    const list = grouped.get(r.category) ?? [];
    list.push(r);
    grouped.set(r.category, list);
  }

  const options = [...candidates].map((value) => {
    const resolved = resolveCategoryLabel(grouped.get(value), value, opts.lang);
    return { value, label: resolved.label, language: resolved.language };
  });
  return options.sort((a, b) => a.value.localeCompare(b.value));
}

/**
 * Admin management view: every category used by entities plus every managed
 * category, with its translation rows and usage count.
 */
export async function listManagedCategories(
  scope: CategoryScope,
): Promise<ManagedCategory[]> {
  const [usage, rows] = await Promise.all([
    entityCategories(scope),
    translationRows(scope),
  ]);
  const usageByCategory = new Map(usage.map((u) => [u.category, u.count]));
  const categories = new Set<string>([
    ...usageByCategory.keys(),
    ...rows.map((r) => r.category),
  ]);

  const byCategory = new Map<
    string,
    { language: string; name: string }[]
  >();
  for (const r of rows) {
    const list = byCategory.get(r.category) ?? [];
    list.push(r);
    byCategory.set(r.category, list);
  }

  return [...categories]
    .sort((a, b) => a.localeCompare(b))
    .map((category) => ({
      category,
      usageCount: usageByCategory.get(category) ?? 0,
      inUse: usageByCategory.has(category),
      managed: byCategory.has(category),
      translations: (byCategory.get(category) ?? [])
        .map((t) => ({ language: t.language, name: t.name }))
        .sort((a, b) => a.language.localeCompare(b.language)),
    }));
}

/** Upsert one (scope, category, language) label row. */
export async function upsertCategoryTranslation(
  db: Db,
  scope: CategoryScope,
  category: string,
  language: string,
  name: string,
) {
  return db.knowledgeCategoryTranslation.upsert({
    where: {
      scope_category_language: { scope, category, language },
    },
    create: { scope, category, language, name },
    update: { name },
  });
}

/** Delete translation rows; `language` omitted removes all rows for the category. */
export async function deleteCategoryTranslations(
  db: Db,
  scope: CategoryScope,
  category: string,
  language?: string,
) {
  return db.knowledgeCategoryTranslation.deleteMany({
    where: {
      scope,
      category,
      ...(language ? { language } : {}),
    },
  });
}

/** Used by the importer: persist a `categoryAm`/`category_am` column value. */
export async function syncImportedCategoryTranslation(
  db: Db,
  scope: CategoryScope,
  category: string | null | undefined,
  amharicName: string | undefined,
) {
  const canonical = cleanCategory(category);
  const name = amharicName?.trim();
  if (!canonical || !name) return;
  await upsertCategoryTranslation(db, scope, canonical, 'am', name);
}

