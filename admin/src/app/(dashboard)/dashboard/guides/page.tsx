'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';
import { onCategoriesChanged } from '@/lib/category-events';
import { useI18n } from '@/lib/i18n';
import { localizedText } from '@/lib/record-label';
import { LangTabs, type ContentLang } from '@/components/lang-tabs';
import { inputCls } from '@/lib/knowledge';
import type { CategoryOption } from '@/lib/knowledge';

interface GuideVehicle {
  id: string;
  name: string;
  brand: { id: string; name: string };
}

interface Guide {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  category: string;
  categoryKey?: string | null;
  isPublished: boolean;
  publishedAt: string | null;
  updatedAt: string;
  vehicles: GuideVehicle[];
  translations?: { language: string; title: string | null; summary?: string | null; content?: string | null }[];
}

interface ModelOption {
  id: string;
  name: string;
  brand: { id: string; name: string };
}

interface Paged<T> {
  data: T[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export default function GuidesPage() {
  const api = useApi();
  const { t, lang } = useI18n();
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [categoriesVersion, setCategoriesVersion] = useState(0);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [linkSelection, setLinkSelection] = useState<string[]>([]);
  const [formLang, setFormLang] = useState<ContentLang>('en');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [amTitle, setAmTitle] = useState('');
  const [amSummary, setAmSummary] = useState('');
  const [amContent, setAmContent] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api<Paged<Guide>>('admin/guides', {
        query: {
          page,
          pageSize: 15,
          search: search || undefined,
          isPublished: statusFilter === '' ? undefined : statusFilter === 'true',
        },
      });
      setError(null);
      setGuides(res.data);
      setTotal(res.pagination.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('guides.failedLoad'));
    }
  }, [api, page, search, statusFilter, t]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  // Refresh category options when categories are managed on the knowledge page.
  useEffect(() => onCategoriesChanged(() => setCategoriesVersion((v) => v + 1)), []);

  useEffect(() => {
    let cancelled = false;
    api<{ data: CategoryOption[] }>('admin/guides/categories', {
      query: { lang },
    })
      .then((res) => {
        if (!cancelled) setCategories(res.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [api, lang, categoriesVersion]);

  useEffect(() => {
    let cancelled = false;
    api<Paged<ModelOption>>('admin/vehicles/models', { query: { pageSize: 100 } })
      .then((res) => {
        if (!cancelled) setModels(res.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [api]);

  async function run(action: () => Promise<unknown>, okMessage: string) {
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(okMessage);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.actionFailed'));
    }
  }

  async function createGuide(e: React.FormEvent) {
    e.preventDefault();
    const translations =
      amTitle.trim() || amSummary.trim() || amContent.trim()
        ? {
            am: {
              ...(amTitle.trim() ? { title: amTitle.trim() } : {}),
              ...(amSummary.trim() ? { summary: amSummary.trim() } : {}),
              ...(amContent.trim() ? { content: amContent.trim() } : {}),
            },
          }
        : undefined;
    await run(
      () =>
        api('admin/guides', {
          method: 'POST',
          body: {
            title,
            category,
            summary: summary || undefined,
            content,
            ...(translations ? { translations } : {}),
          },
        }),
      t('guides.guideCreated'),
    );
    setTitle('');
    setCategory('');
    setSummary('');
    setContent('');
    setAmTitle('');
    setAmSummary('');
    setAmContent('');
    setShowForm(false);
  }

  const totalPages = Math.max(1, Math.ceil(total / 15));
  const fieldCls = `${inputCls} w-full`;

  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-500">{t('guides.subtitle')}</span>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-600"
        >
          {showForm ? t('guides.closeForm') : t('guides.newGuide')}
        </button>
      </div>

      {showForm && (
        <form onSubmit={createGuide} className="mt-4 space-y-3 card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <LangTabs value={formLang} onChange={setFormLang} />
            <span className="text-xs text-slate-400">
              {formLang === 'en' ? t('knowledge.langTabs.english') : t('knowledge.langTabs.amharic')}
            </span>
          </div>

          {formLang === 'en' ? (
            <>
              <div className="grid gap-3 md:grid-cols-2">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('common.title')}
                  required
                  className={fieldCls}
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  required
                  className={fieldCls}
                  aria-label={t('guides.category')}
                >
                  <option value="" disabled>
                    {t('guides.selectCategory')}
                  </option>
                  {categories.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder={t('guides.summaryOptional')}
                className={fieldCls}
              />
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={t('guides.content')}
                required
                rows={6}
                className={fieldCls}
              />
            </>
          ) : (
            <>
              <input
                value={amTitle}
                onChange={(e) => setAmTitle(e.target.value)}
                placeholder={`${t('knowledge.langTabs.amharic')} — ${t('common.title')}`}
                className={fieldCls}
                dir="auto"
              />
              <input
                value={amSummary}
                onChange={(e) => setAmSummary(e.target.value)}
                placeholder={`${t('knowledge.langTabs.amharic')} — ${t('guides.summaryOptional')}`}
                className={fieldCls}
                dir="auto"
              />
              <textarea
                value={amContent}
                onChange={(e) => setAmContent(e.target.value)}
                placeholder={`${t('knowledge.langTabs.amharic')} — ${t('guides.content')}`}
                rows={6}
                className={fieldCls}
                dir="auto"
              />
            </>
          )}

          <button className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-600">
            {t('guides.createGuide')}
          </button>
        </form>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={t('guides.searchPlaceholder')}
          className="w-72 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">{t('common.allStatuses')}</option>
          <option value="true">{t('common.published')}</option>
          <option value="false">{t('common.draft')}</option>
        </select>
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      <div className="mt-4 overflow-x-auto card shadow-sm">
        <table className="w-full min-w-[640px] divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">{t('common.title')}</th>
              <th className="px-4 py-3">{t('guides.category')}</th>
              <th className="px-4 py-3">{t('guides.vehicles')}</th>
              <th className="px-4 py-3">{t('common.status')}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {guides.map((g) => (
              <Fragment key={g.id}>
              <tr>
                <td className="px-4 py-3">
                  <p className="font-medium">{localizedText(g.title, g.translations, lang, 'title')}</p>
                  <p className="text-xs text-slate-400">/{g.slug}</p>
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {categories.find((c) => c.value === (g.categoryKey ?? g.category))?.label ??
                    g.category}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {g.vehicles.length === 0
                    ? t('common.dash')
                    : g.vehicles.map((v) => `${v.brand.name} ${v.name}`).join(', ')}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      g.isPublished ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {g.isPublished ? t('common.published') : t('common.draft')}
                  </span>
                </td>
                <td className="space-x-2 px-4 py-3 text-right">
                  <button
                    onClick={() => {
                      if (linkingId === g.id) {
                        setLinkingId(null);
                      } else {
                        setLinkingId(g.id);
                        setLinkSelection(g.vehicles.map((v) => v.id));
                      }
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {t('guides.vehicles')}
                  </button>
                  <button
                    onClick={() =>
                      void run(
                        () =>
                          api(`admin/guides/${g.id}/status`, {
                            method: 'PATCH',
                            body: { isPublished: !g.isPublished },
                          }),
                        g.isPublished ? t('guides.guideUnpublished') : t('guides.guidePublished'),
                      )
                    }
                    className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {g.isPublished ? t('common.unpublish') : t('common.publish')}
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(t('guides.deleteGuideConfirm', { title: g.title }))) {
                        void run(
                          () => api(`admin/guides/${g.id}`, { method: 'DELETE' }),
                          t('guides.guideDeleted'),
                        );
                      }
                    }}
                    className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    {t('common.delete')}
                  </button>
                </td>
              </tr>
              {linkingId === g.id && (
                <tr>
                  <td colSpan={5} className="bg-slate-50 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs font-medium text-slate-500">{t('guides.linkedModels')}</span>
                      <select
                        multiple
                        value={linkSelection}
                        onChange={(e) =>
                          setLinkSelection(Array.from(e.target.selectedOptions).map((o) => o.value))
                        }
                        className="h-28 w-full rounded-lg border border-slate-300 px-2 py-1 text-xs sm:w-96"
                      >
                        {models.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.brand.name} {m.name}
                          </option>
                        ))}
                      </select>
                      <div className="space-x-2">
                        <button
                          onClick={() =>
                            void run(
                              () =>
                                api(`admin/guides/${g.id}/vehicles`, {
                                  method: 'PUT',
                                  body: { modelIds: linkSelection },
                                }),
                              t('guides.vehicleLinksUpdated'),
                            ).then(() => setLinkingId(null))
                          }
                          className="rounded-lg bg-brand-500 px-3 py-1 text-xs font-semibold text-ink hover:bg-brand-600"
                        >
                          {t('guides.saveLinks')}
                        </button>
                        <button
                          onClick={() => setLinkingId(null)}
                          className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {t('common.cancel')}
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
              </Fragment>
            ))}
            {guides.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  {t('guides.noGuides')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
          <span>
            {t('guides.pageOf', { page, totalPages, total })}
          </span>
          <div className="space-x-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
            >
              {t('common.previous')}
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
            >
              {t('common.next')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
