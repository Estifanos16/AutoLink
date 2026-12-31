// Central registry of supported interface/content languages.
//
// `en` is the default and is stored in the base columns of every knowledge
// entity. Additional languages are stored in per-entity translation tables
// keyed by language code, so adding a language only requires:
//   1. appending its code here,
//   2. adding UI dictionaries in admin/mobile,
//   3. entering translations in the admin console.

export const SUPPORTED_LANGUAGES = ['en', 'am'] as const;
export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  am: 'አማርኛ',
};

export function isLanguageCode(value: string): value is LanguageCode {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/** Parse a `?lang=` value; returns null when unsupported. */
export function parseLangParam(value: unknown): LanguageCode | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toLowerCase();
  return isLanguageCode(code) ? code : null;
}

/**
 * Pick the best supported language from an Accept-Language header value
 * (e.g. "am-ET,am;q=0.9,en;q=0.8"). Returns null when nothing matches.
 */
export function parseAcceptLanguage(header: string | undefined): LanguageCode | null {
  if (!header) return null;
  const tags = header
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';');
      const qParam = params.find((p) => p.trim().startsWith('q='));
      const q = qParam ? Number.parseFloat(qParam.trim().slice(2)) : 1;
      return { tag: tag.trim().toLowerCase(), q: Number.isFinite(q) ? q : 0 };
    })
    .filter((t) => t.tag.length > 0)
    .sort((a, b) => b.q - a.q);

  for (const { tag } of tags) {
    const base = tag.split('-')[0];
    if (isLanguageCode(base)) return base;
    if (isLanguageCode(tag)) return tag;
  }
  return null;
}

/**
 * Resolve the effective content language for a request.
 * Precedence: explicit `lang` query param > Accept-Language header > default.
 * Throws nothing; unsupported values are ignored in favour of the next source.
 */
export function resolveRequestLanguage(
  queryLang: unknown,
  acceptLanguage: string | undefined,
): LanguageCode {
  return (
    parseLangParam(queryLang) ??
    parseAcceptLanguage(acceptLanguage) ??
    DEFAULT_LANGUAGE
  );
}

/**
 * Overlay a translation row onto base (English) fields. Each field falls
 * back to the base value when the translation leaves it empty/null, so a
 * partially translated record never renders blank content.
 */
export function overlayTranslation<T extends Record<string, unknown>>(
  base: T,
  translation: Record<string, unknown> | null | undefined,
): T {
  if (!translation) return base;
  const merged = { ...base };
  for (const key of Object.keys(merged) as (keyof T)[]) {
    const value = (translation as Record<string, unknown>)[key as string];
    if (value !== undefined && value !== null && value !== '') {
      (merged as Record<string, unknown>)[key as string] = value;
    }
  }
  return merged;
}

/** Compute the list of languages with content for an entity. */
export function availableLanguages(
  translations: { language: string }[] | undefined,
): LanguageCode[] {
  const codes = new Set<LanguageCode>([DEFAULT_LANGUAGE]);
  for (const t of translations ?? []) {
    if (isLanguageCode(t.language)) codes.add(t.language);
  }
  return [...codes];
}

/**
 * Language metadata for a localized response: the resolved language is the
 * requested one when a translation row exists, otherwise the default.
 */
export function resolveContentLanguage(
  translations: { language: string }[] | undefined,
  lang: LanguageCode,
): { language: LanguageCode; availableLanguages: LanguageCode[] } {
  const hasTranslation = translations?.some((t) => t.language === lang) ?? false;
  return {
    language: hasTranslation ? lang : DEFAULT_LANGUAGE,
    availableLanguages: availableLanguages(translations),
  };
}
