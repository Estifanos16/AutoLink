import type { ManagedCategory } from './knowledge';

/**
 * Display name for a managed category in the admin UI language.
 * Resolution order: requested language -> English -> canonical value.
 * The canonical `category` string is never changed; this only affects
 * what the dashboard renders.
 */
export function managedCategoryLabel(
  row: Pick<ManagedCategory, 'category' | 'translations'>,
  lang: string,
): string {
  const direct = row.translations.find((t) => t.language === lang)?.name;
  if (direct) return direct;
  const en = row.translations.find((t) => t.language === 'en')?.name;
  if (en) return en;
  return row.category;
}
