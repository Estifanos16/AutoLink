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
import { useColorScheme } from 'react-native';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeColors {
  primary: string;
  primaryPressed: string;
  onPrimary: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  info: string;
  infoSoft: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  muted: string;
  placeholder: string;
}

const LIGHT: ThemeColors = {
  primary: '#F97316',
  primaryPressed: '#EA580C',
  onPrimary: '#1C1917',
  primarySoft: '#FFF1E7',
  accent: '#D97706',
  accentSoft: '#FEF3C7',
  warning: '#D97706',
  warningSoft: '#FFFBEB',
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  info: '#2563EB',
  infoSoft: '#EFF6FF',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceAlt: '#F1F5F9',
  border: '#E2E8F0',
  text: '#0F172A',
  muted: '#64748B',
  placeholder: '#94A3B8',
};

const DARK: ThemeColors = {
  primary: '#FB923C',
  primaryPressed: '#F97316',
  onPrimary: '#1C1917',
  primarySoft: 'rgba(251,146,60,0.14)',
  accent: '#FBBF24',
  accentSoft: 'rgba(251,191,36,0.14)',
  warning: '#FBBF24',
  warningSoft: 'rgba(251,191,36,0.12)',
  danger: '#F87171',
  dangerSoft: 'rgba(248,113,113,0.14)',
  success: '#4ADE80',
  successSoft: 'rgba(74,222,128,0.14)',
  info: '#60A5FA',
  infoSoft: 'rgba(96,165,250,0.14)',
  background: '#0B1220',
  surface: '#111A2E',
  surfaceAlt: '#1A2740',
  border: '#26334F',
  text: '#F1F5F9',
  muted: '#94A3B8',
  placeholder: '#64748B',
};

export const THEME_COLORS: Record<ResolvedTheme, ThemeColors> = {
  light: LIGHT,
  dark: DARK,
};

/** Static light palette kept for backwards-compatible exports. */
export const COLORS = LIGHT;

const STORAGE_KEY = 'autolink.theme';

interface ThemeContextValue {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  colors: ThemeColors;
  isDark: boolean;
  setPreference: (pref: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isPreference(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreferenceState] =
    useState<ThemePreference>('dark');

  useEffect(() => {
    let cancelled = false;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (cancelled) return;
        try {
          const parsed: unknown = raw ? JSON.parse(raw) : null;
          if (isPreference(parsed)) setPreferenceState(parsed);
        } catch {
          // ignore corrupt value, keep default
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const setPreference = useCallback((pref: ThemePreference) => {
    setPreferenceState(pref);
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(pref)).catch(
      () => undefined,
    );
  }, []);

  const resolved: ResolvedTheme =
    preference === 'system'
      ? system === 'dark'
        ? 'dark'
        : 'light'
      : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      resolved,
      colors: THEME_COLORS[resolved],
      isDark: resolved === 'dark',
      setPreference,
    }),
    [preference, resolved, setPreference],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}

/**
 * Memoized StyleSheet factory driven by the active theme palette.
 * Usage: `const styles = useThemedStyles((c) => StyleSheet.create({...}))`
 */
export function useThemedStyles<T>(
  factory: (colors: ThemeColors) => T,
): T {
  const { colors } = useTheme();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => factory(colors), [colors]);
}
