'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApi } from '@/lib/client-api';
import { onCategoriesChanged } from '@/lib/category-events';
import { localizedText } from '@/lib/record-label';
import { useI18n } from '@/lib/i18n';
import type { CategoryOption, Paged, SystemEntry } from '@/lib/knowledge';
import { badgeCls, btnCls, btnGhostCls, inputCls } from '@/lib/knowledge';
import {
  autoSlugsFor,
  buildBulkDrafts,
  parsePipeList,
  slugify,
  splitPipeEntries,
  type BulkField,
  type BulkValidationError,
} from '@/lib/system-bulk';

function errorsFor(errors: BulkValidationError[], field: BulkField) {
  return errors.filter((e) => e.field === field);
}

function FieldErrors({ errors }: { errors: BulkValidationError[] }) {
  if (errors.length === 0) return null;
  return (
    <ul className="mt-1 space-y-0.5 text-xs text-red-600">
      {errors.map((e, i) => (
        <li key={i}>
          {e.index !== undefined ? `#${e.index + 1}: ` : ''}
          {e.message}
        </li>
      ))}
    </ul>
  );
}

const viewBtnCls = (active: boolean) =>
  `rounded-lg px-4 py-2 text-sm font-medium ${
    active ? 'bg-brand-500 text-ink' : 'bg-surface text-slate-700 shadow-sm'
  }`;

export default function SystemsPanel() {
  const api = useApi();
  const { t, lang } = useI18n();
  const [view, setView] = useState<'add' | 'list'>('add');
  const [systems, setSystems] = useState<SystemEntry[]>([]);
  const [allSystems, setAllSystems] = useState<SystemEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [namesText, setNamesText] = useState('');
  const [slugText, setSlugText] = useState('');
  const [slugOverrides, setSlugOverrides] = useState<Record<number, string>>({});
  const [category, setCategory] = useState('');
  const [descText, setDescText] = useState('');
  const [amNamesText, setAmNamesText] = useState('');
  const [amDescText, setAmDescText] = useState('');
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(async () => {
    try {
      const [res, cats] = await Promise.all([
        api<Paged<SystemEntry>>('admin/knowledge/systems', {
          query: {
            pageSize: 100,
            search: search || undefined,
            category: categoryFilter || undefined,
          },
        }),
        api<{ data: CategoryOption[] }>('admin/knowledge/systems/categories', {
          query: { lang },
        }),
      ]);
      setError(null);
      setSystems(res.data);
      setTotal(res.pagination.total);
      setCategories(cats.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('knowledge.systems.failedLoad'));
    }
  }, [api, search, categoryFilter, lang, t]);

  // Unfiltered list used only for bulk-entry duplicate detection.
  const loadAll = useCallback(async () => {
    try {
      const first = await api<Paged<SystemEntry>>('admin/knowledge/systems', {
        query: { pageSize: 100 },
      });
      const pages = Math.min(first.pagination.totalPages, 10);
      const rest = await Promise.all(
        Array.from({ length: pages - 1 }, (_, i) =>
          api<Paged<SystemEntry>>('admin/knowledge/systems', {
            query: { pageSize: 100, page: i + 2 },
          }),
        ),
      );
      setAllSystems([first, ...rest].flatMap((r) => r.data));
    } catch {
      // Duplicate pre-check is best-effort; the API remains authoritative.
    }
  }, [api]);

  // Refresh systems + category options when categories are managed elsewhere.
  useEffect(() => onCategoriesChanged(() => setReloadKey((k) => k + 1)), []);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 200);
    return () => clearTimeout(timer);
  }, [load, reloadKey]);

  useEffect(() => {
    const timer = setTimeout(() => void loadAll(), 200);
    return () => clearTimeout(timer);
  }, [loadAll, reloadKey]);

  async function run(action: () => Promise<unknown>, okMessage: string) {
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(okMessage);
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.actionFailed'));
    }
  }

  const names = useMemo(() => parsePipeList(namesText), [namesText]);

  const result = useMemo(
    () => buildBulkDrafts(namesText, slugText, descText, category, allSystems),
    [namesText, slugText, descText, category, allSystems],
  );
  const { drafts, errors } = result;
  const showErrors = touched || namesText.length > 0 || slugText.length > 0;

  const amNames = useMemo(() => parsePipeList(amNamesText), [amNamesText]);
  const amDescriptions = useMemo(() => parsePipeList(amDescText), [amDescText]);

  function handleNamesChange(text: string) {
    setNamesText(text);
    const nextNames = parsePipeList(text);
    setSlugText(autoSlugsFor(nextNames, slugOverrides).join(' | '));
  }

  function handleSlugsChange(text: string) {
    setSlugText(text);
    const entries = splitPipeEntries(text);
    const overrides: Record<number, string> = {};
    entries.forEach((entry, i) => {
      if (entry !== slugify(names[i] ?? '')) overrides[i] = entry;
    });
    setSlugOverrides(overrides);
  }

  function regenerateSlugs() {
    setSlugOverrides({});
    setSlugText(names.map((n) => slugify(n)).join(' | '));
  }

  function resetBulkForm() {
    setNamesText('');
    setSlugText('');
    setSlugOverrides({});
    setDescText('');
    setAmNamesText('');
    setAmDescText('');
    setCategory('');
    setTouched(false);
  }

  function clearFilters() {
    setSearchInput('');
    setSearch('');
    setCategoryFilter('');
  }

  const filtersActive = search.length > 0 || categoryFilter.length > 0;

  const categoryLabel = useCallback(
    (value: string | null | undefined) =>
      categories.find((c) => c.value === value)?.label ?? value ?? '',
    [categories],
  );

  async function submitBulk() {
    setTouched(true);
    if (errors.length > 0 || drafts.length === 0 || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api<{ data: SystemEntry[]; count: number }>(
        'admin/knowledge/systems/bulk',
        {
          method: 'POST',
          body: {
            systems: drafts.map((d, i) => {
              const amName = amNames[i];
              const amDesc = amDescriptions[i];
              const translations =
                amName || amDesc
                  ? {
                      am: {
                        ...(amName ? { name: amName } : {}),
                        ...(amDesc ? { description: amDesc } : {}),
                      },
                    }
                  : undefined;
              return {
                name: d.name,
                slug: d.slug,
                description: d.description ?? undefined,
                category: category.trim(),
                ...(translations ? { translations } : {}),
              };
            }),
          },
        },
      );
      setNotice(t('knowledge.systems.createdCount', { count: res.count }));
      resetBulkForm();
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('knowledge.systems.failedCreate'));
    } finally {
      setSaving(false);
    }
  }

  const formErrors = errorsFor(errors, 'form');
  const canSubmit = drafts.length > 0 && errors.length === 0 && !saving;
  const statusLabel = (active: boolean) =>
    active ? t('common.active') : t('common.inactive');

  return (
    <section>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setView('add')} className={viewBtnCls(view === 'add')}>
          {t('knowledge.systems.addSystems')}
        </button>
        <button onClick={() => setView('list')} className={viewBtnCls(view === 'list')}>
          {t('knowledge.systems.existingSystems')}
        </button>
      </div>

      {view === 'add' ? (
        <div className="mt-4 card p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">{t('knowledge.systems.bulkTitle')}</h2>
          <p className="mt-1 text-xs text-slate-500">
            {t('knowledge.systems.bulkHint')}
          </p>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div>
              <label htmlFor="bulk-names" className="mb-1 block text-xs font-medium text-slate-700">
                {t('knowledge.systems.systemNames')}
              </label>
              <textarea
                id="bulk-names"
                value={namesText}
                onChange={(e) => handleNamesChange(e.target.value)}
                placeholder={'Engine | Transmission | Braking System'}
                rows={4}
                className={`${inputCls} w-full font-mono text-xs`}
              />
              <p className="mt-1 text-xs text-slate-400">
                {t('knowledge.systems.namesExample')}
              </p>
              {showErrors && <FieldErrors errors={errorsFor(errors, 'names')} />}
              {showErrors && result.ignoredEmptyNames > 0 && (
                <p className="mt-1 text-xs text-amber-600">
                  {t('knowledge.systems.ignoredEmpty', { count: result.ignoredEmptyNames })}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="bulk-slugs" className="text-xs font-medium text-slate-700">
                  {t('knowledge.systems.slugsAuto')}
                </label>
                <button
                  type="button"
                  onClick={regenerateSlugs}
                  className="text-xs font-medium text-brand-600 hover:text-brand-700"
                >
                  {t('knowledge.systems.regenerateSlugs')}
                </button>
              </div>
              <textarea
                id="bulk-slugs"
                value={slugText}
                onChange={(e) => handleSlugsChange(e.target.value)}
                placeholder={'engine | transmission | braking-system'}
                rows={4}
                className={`${inputCls} w-full font-mono text-xs`}
              />
              <p className="mt-1 text-xs text-slate-400">
                {t('knowledge.systems.slugsHint')}
              </p>
              {showErrors && <FieldErrors errors={errorsFor(errors, 'slugs')} />}
            </div>

            <div>
              <label htmlFor="bulk-category" className="mb-1 block text-xs font-medium text-slate-700">
                {t('common.category')}
              </label>
              <select
                id="bulk-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={`${inputCls} w-full`}
              >
                <option value="">{t('knowledge.systems.selectCategory')}</option>
                {categories.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              {categories.length === 0 && (
                <p className="mt-1 text-xs text-amber-600">
                  {t('knowledge.systems.noCategories')}
                </p>
              )}
              {showErrors && <FieldErrors errors={errorsFor(errors, 'category')} />}
            </div>

            <div>
              <label htmlFor="bulk-descriptions" className="mb-1 block text-xs font-medium text-slate-700">
                {t('knowledge.systems.descriptionsOptional')}
              </label>
              <textarea
                id="bulk-descriptions"
                value={descText}
                onChange={(e) => setDescText(e.target.value)}
                placeholder={
                  'Controls engine operation and power generation. | Transfers engine power to the wheels. | Controls vehicle speed and stopping.'
                }
                rows={4}
                className={`${inputCls} w-full text-xs`}
              />
              <p className="mt-1 text-xs text-slate-400">
                {t('knowledge.systems.descriptionsHint')}
              </p>
              {showErrors && <FieldErrors errors={errorsFor(errors, 'descriptions')} />}
            </div>

            <div className="lg:col-span-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {t('knowledge.langTabs.amharic')}
              </p>
              <div className="mt-2 grid gap-4 lg:grid-cols-2">
                <div>
                  <label htmlFor="bulk-am-names" className="mb-1 block text-xs font-medium text-slate-700">
                    {t('knowledge.systems.amNames')}
                  </label>
                  <textarea
                    id="bulk-am-names"
                    value={amNamesText}
                    onChange={(e) => setAmNamesText(e.target.value)}
                    placeholder={'ሞተር | ትራንስሚሽን'}
                    rows={3}
                    className={`${inputCls} w-full text-xs`}
                    dir="auto"
                  />
                  <p className="mt-1 text-xs text-slate-400">
                    {t('knowledge.systems.amNamesHint')}
                  </p>
                </div>
                <div>
                  <label htmlFor="bulk-am-descriptions" className="mb-1 block text-xs font-medium text-slate-700">
                    {t('knowledge.systems.amDescriptions')}
                  </label>
                  <textarea
                    id="bulk-am-descriptions"
                    value={amDescText}
                    onChange={(e) => setAmDescText(e.target.value)}
                    rows={3}
                    className={`${inputCls} w-full text-xs`}
                    dir="auto"
                  />
                  <p className="mt-1 text-xs text-slate-400">
                    {t('knowledge.systems.amDescriptionsHint')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {drafts.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-medium text-slate-700">
                {t('knowledge.systems.preview', { count: drafts.length })}
              </p>
              <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full min-w-[560px] divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">{t('common.name')}</th>
                      <th className="px-3 py-2">{t('knowledge.systems.slug')}</th>
                      <th className="px-3 py-2">{t('common.category')}</th>
                      <th className="px-3 py-2">{t('common.description')}</th>
                      <th className="px-3 py-2">{t('knowledge.langTabs.amharic')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {drafts.map((d, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium">{d.name}</td>
                        <td className="px-3 py-2 font-mono text-xs text-slate-600">
                          {d.slug || <span className="text-red-500">{t('common.missing')}</span>}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{categoryLabel(category) || t('common.dash')}</td>
                        <td className="max-w-md truncate px-3 py-2 text-slate-600" title={d.description ?? ''}>
                          {d.description ?? t('common.dash')}
                        </td>
                        <td className="px-3 py-2 text-slate-600" dir="auto">
                          {amNames[i] ?? t('common.dash')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void submitBulk()}
              disabled={!canSubmit}
              className={`${btnCls} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {saving ? t('knowledge.systems.creating') : t('knowledge.systems.createSystems', { count: drafts.length })}
            </button>
            {drafts.length > 0 && (
              <button type="button" onClick={resetBulkForm} className={btnGhostCls}>
                {t('common.clear')}
              </button>
            )}
            {showErrors && formErrors.length > 0 && (
              <FieldErrors errors={formErrors} />
            )}
          </div>
        </div>
      ) : (
        <div className="mt-4 card p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('knowledge.systems.searchPlaceholder')}
                className={`${inputCls} w-full pr-8`}
                aria-label={t('knowledge.systems.searchLabel')}
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setSearch('');
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-1 text-sm text-slate-400 hover:text-slate-600"
                  aria-label={t('knowledge.systems.clearSearch')}
                >
                  ×
                </button>
              )}
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className={`${inputCls} w-auto`}
              aria-label={t('knowledge.systems.filterByCategory')}
            >
              <option value="">{t('common.allCategories')}</option>
              {categories.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            {filtersActive && (
              <button type="button" onClick={clearFilters} className={btnGhostCls}>
                {t('knowledge.systems.clearFilters')}
              </button>
            )}
          </div>

          <p className="mt-3 text-xs text-slate-500">
            {t('knowledge.systems.countText', {
              total,
              matching: filtersActive ? t('knowledge.systems.matchingFilters') : '',
              showing: total > systems.length ? t('knowledge.systems.showingFirst', { count: systems.length }) : '',
            })}
          </p>

          <div className="mt-2 overflow-x-auto">
            <table className="min-w-[640px] divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">{t('common.name')}</th>
                  <th className="px-4 py-3">{t('knowledge.systems.slug')}</th>
                  <th className="px-4 py-3">{t('common.category')}</th>
                  <th className="px-4 py-3">{t('knowledge.systems.components')}</th>
                  <th className="px-4 py-3">{t('common.status')}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {systems.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-medium">{localizedText(s.name, s.translations, lang, 'name')}</td>
                    <td className="px-4 py-3 text-slate-500">{s.slug}</td>
                    <td className="px-4 py-3 text-slate-600">{categoryLabel(s.category) || t('common.dash')}</td>
                    <td className="px-4 py-3 text-slate-600">{s.componentCount}</td>
                    <td className="px-4 py-3">
                      <span className={badgeCls(s.isActive)}>{statusLabel(s.isActive)}</span>
                    </td>
                    <td className="space-x-2 px-4 py-3 text-right">
                      <button
                        onClick={() =>
                          void run(
                            () => api(`admin/knowledge/systems/${s.id}`, { method: 'PATCH', body: { isActive: !s.isActive } }),
                            s.isActive ? t('knowledge.systems.systemDeactivated') : t('knowledge.systems.systemActivated'),
                          )
                        }
                        className={btnGhostCls}
                      >
                        {s.isActive ? t('common.deactivate') : t('common.activate')}
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(t('knowledge.systems.deleteSystemConfirm', { name: s.name }))) {
                            void run(() => api(`admin/knowledge/systems/${s.id}`, { method: 'DELETE' }), t('knowledge.systems.systemDeleted'));
                          }
                        }}
                        className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        {t('common.delete')}
                      </button>
                    </td>
                  </tr>
                ))}
                {systems.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      {filtersActive
                        ? t('knowledge.systems.noMatch')
                        : t('knowledge.systems.noneYet')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}
    </section>
  );
}
