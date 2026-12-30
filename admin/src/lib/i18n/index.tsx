'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import en, { type Dictionary } from './en';
import am from './am';

export type Language = 'en' | 'am';

export const LANGUAGES: { code: Language; label: string; nativeLabel: string }[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'am', label: 'Amharic', nativeLabel: 'አማርኛ' },
];

export const DEFAULT_LANGUAGE: Language = 'en';
export const LANGUAGE_STORAGE_KEY = 'autolink-lang';

const DICTS: Record<Language, Dictionary> = { en, am };

type Params = Record<string, string | number>;

function lookup(dict: Dictionary, path: string): string | undefined {
  let node: unknown = dict;
  for (const part of path.split('.')) {
    if (node === null || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

function interpolate(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (m, key: string) =>
    params[key] !== undefined ? String(params[key]) : m,
  );
}

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string, params?: Params) => string;
  /** True after the persisted/account language has been applied. */
  ready: boolean;
  /** Non-null when the last account sync failed (selection still applied locally). */
  syncError: string | null;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'am';
}

export function I18nProvider({
  children,
  /** Authenticated user's account preference — authoritative when present. */
  accountLang,
}: {
  children: React.ReactNode;
  accountLang?: string | null;
}) {
  const [lang, setLangState] = useState<Language>(DEFAULT_LANGUAGE);
  const [ready, setReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  // Once the user picks a language in this session we stop re-applying the
  // account preference so their explicit choice is not overridden.
  const userOverrode = useRef(false);

  const apply = useCallback((next: Language, persist: boolean) => {
    setLangState(next);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next === 'am' ? 'am' : 'en';
    }
    if (persist) {
      try {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
      } catch {
        // storage unavailable — selection still applies for this session
      }
    }
  }, []);

  // Restore the locally persisted language on mount.
  useEffect(() => {
    let stored: Language = DEFAULT_LANGUAGE;
    try {
      const raw = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isLanguage(raw)) stored = raw;
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync with persisted preference
    apply(stored, false);
    setReady(true);
  }, [apply]);

  // Apply the account preference once it is known (authenticated sessions).
  useEffect(() => {
    if (!ready || userOverrode.current) return;
    if (isLanguage(accountLang)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sync with account preference once known
      apply(accountLang, true);
    }
  }, [ready, accountLang, apply]);

  const setLang = useCallback(
    (next: Language) => {
      userOverrode.current = true;
      setSyncError(null);
      apply(next, true);
      // Persist to the account when authenticated. Failure keeps the local
      // selection and surfaces a non-blocking warning.
      if (accountLang !== undefined && accountLang !== null) {
        fetch('/api/proxy/auth/me', {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ preferredLanguage: next }),
        })
          .then((res) => {
            if (!res.ok) setSyncError('save');
          })
          .catch(() => setSyncError('save'));
      }
    },
    [accountLang, apply],
  );

  const t = useCallback(
    (key: string, params?: Params) => {
      const value =
        lookup(DICTS[lang], key) ?? lookup(DICTS[DEFAULT_LANGUAGE], key);
      if (value === undefined) return key;
      return interpolate(value, params);
    },
    [lang],
  );

  const value = useMemo(
    () => ({ lang, setLang, t, ready, syncError }),
    [lang, setLang, t, ready, syncError],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
