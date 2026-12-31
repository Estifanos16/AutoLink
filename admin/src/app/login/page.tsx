'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { inputCls, btnCls } from '@/lib/knowledge';
import { LANGUAGES, useI18n } from '@/lib/i18n';

function LanguagePicker() {
  const { lang, setLang } = useI18n();
  return (
    <div className="absolute right-4 top-4 flex gap-1 rounded-lg border border-slate-200 bg-surface p-1 text-xs font-medium">
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => setLang(l.code)}
          className={`rounded-md px-2.5 py-1 ${
            lang === l.code
              ? 'bg-brand-500 text-ink'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {l.nativeLabel}
        </button>
      ))}
    </div>
  );
}

export default function LoginPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? t('login.loginFailed'));
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch {
      setError(t('login.networkError'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-page px-4 py-10">
      <LanguagePicker />
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-xl lg:grid-cols-[1fr_1.1fr]">
        {/* Brand panel */}
        <div className="hidden flex-col justify-between bg-sidebar p-8 lg:flex">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-ink">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
                <path d="M5 17h14M6.5 17l1.5-5.5A2 2 0 0 1 10 10h4a2 2 0 0 1 2 1.5L17.5 17" />
                <circle cx="7.5" cy="17" r="1.6" />
                <circle cx="16.5" cy="17" r="1.6" />
              </svg>
            </span>
            <div>
              <p className="text-lg font-bold text-slate-900">AutoLink</p>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                {t('shell.adminConsole')}
              </p>
            </div>
          </div>
          <div>
            <h2 className="text-2xl font-bold leading-snug text-slate-900">
              {t('login.tagline')}
            </h2>
            <p className="mt-3 text-sm text-slate-500">
              {t('login.taglineDetail')}
            </p>
          </div>
          <p className="text-xs text-slate-500">{t('login.authorizedOnly')}</p>
        </div>

        {/* Form panel */}
        <div className="p-8 sm:p-10">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-ink">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
                <path d="M5 17h14M6.5 17l1.5-5.5A2 2 0 0 1 10 10h4a2 2 0 0 1 2 1.5L17.5 17" />
                <circle cx="7.5" cy="17" r="1.6" />
                <circle cx="16.5" cy="17" r="1.6" />
              </svg>
            </span>
            <div>
              <p className="text-lg font-bold text-slate-900">{t('login.titleMobile')}</p>
              <p className="text-xs text-slate-500">{t('login.signInToContinue')}</p>
            </div>
          </div>
          <h1 className="hidden text-xl font-bold text-slate-900 lg:block">{t('login.signIn')}</h1>
          <p className="mt-1 hidden text-sm text-slate-500 lg:block">
            {t('login.signInHint')}
          </p>
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="identifier" className="mb-1 block text-sm font-medium text-slate-700">
                {t('login.emailOrPhone')}
              </label>
              <input
                id="identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className={`${inputCls} w-full`}
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-1 block text-sm font-medium text-slate-700">
                {t('common.password')}
              </label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputCls} w-full`}
              />
            </div>
            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            )}
            <button type="submit" disabled={loading} className={`${btnCls} w-full`}>
              {loading ? t('login.signingIn') : t('login.signIn')}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
