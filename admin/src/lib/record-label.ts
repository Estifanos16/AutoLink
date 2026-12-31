/**
 * Display helper for admin knowledge lists.
 *
 * Admin DTOs always carry the canonical English field on the record plus a
 * `translations` array with per-language overrides. This resolves the field
 * for the active dashboard language, falling back to the canonical value when
 * the translation is missing or blank.
 */

export interface TranslationLike {
  language: string;
  [field: string]: string | null | undefined;
}

export function localizedText(
  base: string | null | undefined,
  translations: TranslationLike[] | undefined,
  lang: string,
  field: string,
): string {
  const tr = translations?.find((t) => t.language === lang);
  const value = tr?.[field];
  return typeof value === 'string' && value.trim() ? value : base ?? '';
}
