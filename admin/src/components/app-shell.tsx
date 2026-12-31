'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { SessionUser } from '@/lib/auth';
import { visibleNavGroups, pageTitleFor, isGroupExpanded, type IconName } from '@/lib/nav';
import { THEME_STORAGE_KEY, type Theme } from '@/lib/theme';
import { LANGUAGES, useI18n, type Language } from '@/lib/i18n';

/* ---------- Icons (inline SVG, stroke style) ---------- */

const ICON_PATHS: Record<IconName | 'menu' | 'close' | 'sun' | 'moon' | 'chevronLeft' | 'chevronRight' | 'chevronDown' | 'logout', string[]> = {
  dashboard: [
    'M3 3h7v9H3z',
    'M14 3h7v5h-7z',
    'M14 12h7v9h-7z',
    'M3 16h7v5H3z',
  ],
  assistance: [
    'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
  ],
  vehicles: [
    'M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2',
    'M9 17h6',
    'M9 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
    'M19 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  ],
  vehicleData: [
    'M12 8c-2.8 0-5 1.79-5 4v1H6a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2h-1v-1c0-2.21-2.2-4-5-4z',
    'M12 8V4',
    'M8 4h8',
  ],
  knowledge: [
    'M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z',
    'M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z',
  ],
  guides: [
    'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z',
    'M14 2v6h6',
    'M16 13H8',
    'M16 17H8',
    'M10 9H8',
  ],
  imports: [
    'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4',
    'M17 8l-5-5-5 5',
    'M12 3v12',
  ],
  admins: [
    'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  ],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  close: ['M18 6 6 18', 'M6 6l12 12'],
  sun: [
    'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
    'M12 1v2',
    'M12 21v2',
    'M4.22 4.22l1.42 1.42',
    'M18.36 18.36l1.42 1.42',
    'M1 12h2',
    'M21 12h2',
    'M4.22 19.78l1.42-1.42',
    'M18.36 5.64l1.42-1.42',
  ],
  moon: ['M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'],
  chevronLeft: ['m15 18-6-6 6-6'],
  chevronRight: ['m9 18 6-6-6-6'],
  chevronDown: ['m6 9 6 6 6-6'],
  logout: [
    'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4',
    'M16 17l5-5-5-5',
    'M21 12H9',
  ],
};

function Icon({ name, className }: { name: keyof typeof ICON_PATHS; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ?? 'h-5 w-5'}
      aria-hidden="true"
    >
      {ICON_PATHS[name].map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

/* ---------- Small pieces ---------- */

function Logo({ collapsed }: { collapsed: boolean }) {
  const { t } = useI18n();
  return (
    <Link href="/dashboard" className="flex items-center gap-3 px-2 py-1" aria-label="AutoLink dashboard">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-500 text-ink">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
          <path d="M5 17h14M6.5 17l1.5-5.5A2 2 0 0 1 10 10h4a2 2 0 0 1 2 1.5L17.5 17" />
          <circle cx="7.5" cy="17" r="1.6" />
          <circle cx="16.5" cy="17" r="1.6" />
        </svg>
      </span>
      <span className={`min-w-0 ${collapsed ? 'md:hidden' : ''}`}>
        <span className="block truncate text-base font-bold leading-tight text-slate-900">AutoLink</span>
        <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-500">
          {t('shell.adminConsole')}
        </span>
      </span>
    </Link>
  );
}

function ThemeToggle() {
  const { t } = useI18n();
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync with DOM class applied pre-hydration
    setTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light');
  }, []);

  function toggle() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // storage unavailable — theme still applies for this session
    }
    setTheme(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === 'dark' ? t('shell.switchToLight') : t('shell.switchToDark')}
      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
    >
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} className="h-5 w-5" />
    </button>
  );
}

async function logout(router: ReturnType<typeof useRouter>) {
  await fetch('/api/auth/logout', { method: 'POST' });
  router.push('/login');
  router.refresh();
}

function UserMenu({ user }: { user: SessionUser }) {
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const initials = user.name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('shell.accountMenu')}
        className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-100"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-ink">
          {initials || 'A'}
        </span>
        <span className="hidden text-left sm:block">
          <span className="block max-w-[10rem] truncate text-sm font-medium text-slate-900">
            {user.name}
          </span>
          <span className="block max-w-[10rem] truncate text-xs text-slate-500">
            {user.email ?? user.phone}
          </span>
        </span>
        <Icon name="chevronRight" className="hidden h-4 w-4 rotate-90 text-slate-400 sm:block" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-1 w-56 rounded-xl border border-slate-200 bg-surface p-1.5 shadow-lg"
        >
          <div className="border-b border-slate-200 px-3 py-2">
            <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email ?? user.phone}</p>
            {user.isOwner && (
              <span className="mt-1 inline-block rounded-full bg-purple-100 px-2 py-0.5 text-[11px] font-medium text-purple-700">
                {t('shell.owner')}
              </span>
            )}
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => void logout(router)}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            <Icon name="logout" className="h-4 w-4" />
            {t('shell.signOut')}
          </button>
        </div>
      )}
    </div>
  );
}

function LanguageMenu() {
  const { lang, setLang, t, syncError } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('language.label')}
        className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
        <span className="hidden sm:inline">{current.nativeLabel}</span>
        <Icon name="chevronDown" className="h-3.5 w-3.5 text-slate-400" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-1 w-44 rounded-xl border border-slate-200 bg-surface p-1.5 shadow-lg"
        >
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              role="menuitemradio"
              aria-checked={lang === l.code}
              onClick={() => {
                setLang(l.code as Language);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium ${
                lang === l.code
                  ? 'bg-brand-500/15 text-brand-600 dark:text-brand-400'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {l.nativeLabel}
              {lang === l.code && <span aria-hidden="true">✓</span>}
            </button>
          ))}
          {syncError && (
            <p role="alert" className="mt-1 border-t border-slate-200 px-3 py-2 text-xs text-amber-700">
              {t('language.saveFailed')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Shell ---------- */

export default function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [closedGroups, setClosedGroups] = useState<ReadonlySet<string>>(new Set());
  const groups = visibleNavGroups(user.isOwner);
  const { titleKey, groupKey } = pageTitleFor(pathname);
  const title = t(titleKey);
  const group = groupKey ? t(groupKey) : null;

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore persisted preference from localStorage
      setCollapsed(localStorage.getItem('autolink-sidebar') === 'collapsed');
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileOpen(false);
    }
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  function toggleCollapsed() {
    setCollapsed((v) => {
      const next = !v;
      try {
        localStorage.setItem('autolink-sidebar', next ? 'collapsed' : 'expanded');
      } catch {
        // ignore
      }
      return next;
    });
  }

  function toggleGroup(label: string) {
    setClosedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }

  function isActive(href: string) {
    return href === '/dashboard'
      ? pathname === '/dashboard'
      : pathname === href || pathname.startsWith(`${href}/`);
  }

  const navContent = (
    <>
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
        <Logo collapsed={collapsed} />
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? t('shell.expandSidebar') : t('shell.collapseSidebar')}
          className="hidden h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 md:flex"
        >
          <Icon name={collapsed ? 'chevronRight' : 'chevronLeft'} className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Primary" className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
        {groups.map((g, gi) => {
          const containsActive = g.items.some((item) => isActive(item.href));
          const open = collapsed || isGroupExpanded(closedGroups, g.labelKey, containsActive);
          return (
            <div
              key={g.labelKey}
              className={gi > 0 ? 'mt-5 border-t border-slate-200/70 pt-4' : ''}
            >
              <button
                type="button"
                onClick={() => toggleGroup(g.labelKey)}
                aria-expanded={open}
                className={`group/head flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left ${
                  collapsed ? 'md:hidden' : ''
                }`}
              >
                <span className="h-3.5 w-1 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />
                <span className="flex-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 transition-colors group-hover/head:text-slate-700">
                  {t(g.labelKey)}
                </span>
                <Icon
                  name="chevronDown"
                  className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
                    open ? '' : '-rotate-90'
                  }`}
                />
              </button>
              {open && (
                <ul className="mt-1 space-y-0.5">
                  {g.items.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          title={collapsed ? t(item.labelKey) : undefined}
                          onClick={() => setMobileOpen(false)}
                          aria-current={active ? 'page' : undefined}
                          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                            active
                              ? 'bg-brand-500/15 text-brand-600 dark:text-brand-400'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          <Icon
                            name={item.icon}
                            className={`h-5 w-5 shrink-0 ${active ? 'text-brand-500' : 'text-slate-400'}`}
                          />
                          <span className={collapsed ? 'md:hidden' : undefined}>{t(item.labelKey)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-3">
        <div className={`flex items-center gap-3 rounded-lg px-2 py-1.5 ${collapsed ? 'md:justify-center' : ''}`}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-600">
            {user.name
              .split(/\s+/)
              .map((p) => p[0])
              .slice(0, 2)
              .join('')
              .toUpperCase() || 'A'}
          </span>
          <div className={`min-w-0 flex-1 ${collapsed ? 'md:hidden' : ''}`}>
            <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email ?? user.phone}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void logout(router)}
          title={collapsed ? t('shell.signOut') : undefined}
          className={`mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-red-600 ${
            collapsed ? 'md:justify-center md:px-0' : ''
          }`}
        >
          <Icon name="logout" className="h-4 w-4 shrink-0" />
          <span className={collapsed ? 'md:hidden' : undefined}>{t('shell.signOut')}</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-page">
      {/* Mobile drawer / desktop sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-sidebar transition-transform duration-200 md:static md:z-auto md:translate-x-0 md:transition-[width] ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'md:w-[4.75rem]' : 'md:w-60'}`}
      >
        {navContent}
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label={t('shell.closeNavigation')}
          className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 md:hidden"
        >
          <Icon name="close" className="h-5 w-5" />
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-slate-200 bg-surface/95 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label={t('shell.openNavigation')}
            aria-expanded={mobileOpen}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 md:hidden"
          >
            <Icon name="menu" className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-400">
              {group && <span className="hidden sm:inline">{group}</span>}
              {group && <span aria-hidden="true">/</span>}
              <span className="font-medium text-slate-600">{title}</span>
            </nav>
            <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">{title}</h1>
          </div>
          <ThemeToggle />
          <LanguageMenu />
          <UserMenu user={user} />
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
