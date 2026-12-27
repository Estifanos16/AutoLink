export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'autolink-theme';

/**
 * Resolves the effective theme: an explicit saved preference wins, otherwise
 * the operating system preference is used.
 */
export function resolveTheme(
  stored: string | null | undefined,
  prefersDark: boolean,
): Theme {
  if (stored === 'light' || stored === 'dark') return stored;
  return prefersDark ? 'dark' : 'light';
}

/**
 * Inline script injected before hydration so the correct theme class is on
 * <html> before first paint (prevents a flash of the wrong theme).
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');var d=t==='dark'||((t!=='light')&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;
