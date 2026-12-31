import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest, setApiLanguage } from '../api';
import { useAuth } from '../auth';
import type { User } from '../types';
import en, { type Dictionary } from './en';
import am from './am';

export const LANGUAGES = ['en', 'am'] as const;
export type LanguageCode = (typeof LANGUAGES)[number];
export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  am: 'አማርኛ',
};

const DICTIONARIES: Record<LanguageCode, Dictionary> = { en, am };
const STORAGE_KEY = 'autolink.language';
const PENDING_KEY = 'autolink.language.pending';

interface LanguageChoice {
  /** User id the choice belongs to (null = signed-out device). */
  uid: string | null;
  lang: LanguageCode;
}

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

type Params = Record<string, string | number>;

function lookup(dict: Dictionary, path: string): string | undefined {
  let node: unknown = dict;
  for (const part of path.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

function interpolate(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    params[key] !== undefined ? String(params[key]) : match,
  );
}

interface I18nContextValue {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: (path: string, params?: Params) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

/**
 * Language preference precedence:
 *   1. Authenticated account `preferredLanguage` (authoritative, synced
 *      across devices via /auth/me).
 *   2. Device-local `autolink.language` (covers logged-out screens and
 *      offline startup).
 *   3. English default.
 *
 * Individual content-language overrides live in the detail screens and
 * never write to this preference.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const { user, token } = useAuth();
  const [localLang, setLocalLang] = useState<LanguageCode>(DEFAULT_LANGUAGE);
  // Session-scoped explicit choice; keyed by user so it never leaks into
  // another account's session.
  const [choice, setChoice] = useState<LanguageChoice | null>(null);
  // Choice whose account sync failed — retried on next launch.
  const [pending, setPending] = useState<LanguageChoice | null>(null);

  // Restore device-local preferences once on mount.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [stored, pendingRaw] = await Promise.all([
        readJson<unknown>(STORAGE_KEY),
        readJson<unknown>(PENDING_KEY),
      ]);
      if (cancelled) return;
      if (isLanguageCode(stored)) setLocalLang(stored);
      if (
        pendingRaw &&
        typeof pendingRaw === 'object' &&
        pendingRaw !== null &&
        isLanguageCode((pendingRaw as LanguageChoice).lang)
      ) {
        setPending(pendingRaw as LanguageChoice);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const uid = user?.id ?? null;
  const accountLang = isLanguageCode(user?.preferredLanguage)
    ? user.preferredLanguage
    : null;

  // Retry a previously failed account sync once we're authenticated.
  useEffect(() => {
    if (!token || !pending || pending.uid !== uid) return;
    void apiRequest<User>('/auth/me', {
      method: 'PATCH',
      body: { preferredLanguage: pending.lang },
      token,
    })
      .then(() => {
        setPending(null);
        void AsyncStorage.removeItem(PENDING_KEY).catch(() => undefined);
      })
      .catch(() => undefined);
  }, [token, uid, pending]);

  const language: LanguageCode =
    (choice && choice.uid === uid ? choice.lang : null) ??
    (pending && pending.uid === uid ? pending.lang : null) ??
    accountLang ??
    localLang;

  // Mirror the active language into the API client for Accept-Language.
  useEffect(() => {
    setApiLanguage(language);
  }, [language]);

  const setLanguage = useCallback(
    (lang: LanguageCode) => {
      const next: LanguageChoice = { uid, lang };
      setLocalLang(lang);
      setChoice(next);
      setPending(null);
      void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(lang)).catch(
        () => undefined,
      );
      void AsyncStorage.removeItem(PENDING_KEY).catch(() => undefined);
      // Persist to the account when signed in. The local choice stays in
      // effect for the session even if the request fails; it is retried
      // on the next launch via the pending marker.
      if (token && user) {
        void apiRequest<User>('/auth/me', {
          method: 'PATCH',
          body: { preferredLanguage: lang },
          token,
        })
          .then(() => undefined)
          .catch(() => {
            setPending(next);
            void AsyncStorage.setItem(
              PENDING_KEY,
              JSON.stringify(next),
            ).catch(() => undefined);
          });
      }
    },
    [token, user, uid],
  );

  const dict = DICTIONARIES[language];
  const t = useCallback(
    (path: string, params?: Params): string => {
      // Plural-aware lookup: `common.part` with { count } resolves
      // `common.part_one` / `common.part_other` when available.
      if (params && typeof params.count === 'number') {
        const suffix = params.count === 1 ? '_one' : '_other';
        const plural = lookup(dict, `${path}${suffix}`);
        if (plural !== undefined) return interpolate(plural, params);
      }
      const value = lookup(dict, path);
      if (value !== undefined) return interpolate(value, params);
      const fallback = lookup(DICTIONARIES[DEFAULT_LANGUAGE], path);
      return fallback !== undefined ? interpolate(fallback, params) : path;
    },
    [dict],
  );

  const value = useMemo<I18nContextValue>(
    () => ({ language, setLanguage, t }),
    [language, setLanguage, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within a LanguageProvider');
  }
  return ctx;
}

export { en, am };
export type { Dictionary };
