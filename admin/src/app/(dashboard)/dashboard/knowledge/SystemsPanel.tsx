'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApi } from '@/lib/client-api';
import type { Paged, SystemEntry } from '@/lib/knowledge';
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
    active ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 shadow-sm'
  }`;

export default function SystemsPanel() {
  const api = useApi();
  const [view, setView] = useState<'add' | 'list'>('add');
  const [systems, setSystems] = useState<SystemEntry[]>([]);
  const [allSystems, setAllSystems] = useState<SystemEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<string[]>([]);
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
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(t);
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
        api<{ data: string[] }>('admin/knowledge/systems/categories'),
      ]);
      setError(null);
      setSystems(res.data);
      setTotal(res.pagination.total);
      setCategories(cats.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load systems');
    }
  }, [api, search, categoryFilter]);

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

  useEffect(() => {
    const t = setTimeout(() => void load(), 200);
    return () => clearTimeout(t);
  }, [load, reloadKey]);

  useEffect(() => {
    const t = setTimeout(() => void loadAll(), 200);
    return () => clearTimeout(t);
  }, [loadAll, reloadKey]);

  async function run(action: () => Promise<unknown>, okMessage: string) {
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(okMessage);
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed');
    }
  }

  const names = useMemo(() => parsePipeList(namesText), [namesText]);

  const result = useMemo(
    () => buildBulkDrafts(namesText, slugText, descText, category, allSystems),
    [namesText, slugText, descText, category, allSystems],
  );
  const { drafts, errors } = result;
  const showErrors = touched || namesText.length > 0 || slugText.length > 0;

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
    setCategory('');
    setTouched(false);
  }

  function clearFilters() {
    setSearchInput('');
    setSearch('');
    setCategoryFilter('');
  }

  const filtersActive = search.length > 0 || categoryFilter.length > 0;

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
            systems: drafts.map((d) => ({
              name: d.name,
              slug: d.slug,
              description: d.description ?? undefined,
              category: category.trim(),
            })),
          },
        },
      );
      setNotice(`Created ${res.count} system${res.count === 1 ? '' : 's'}`);
      resetBulkForm();
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create systems');
    } finally {
      setSaving(false);
    }
  }

  const formErrors = errorsFor(errors, 'form');
  const canSubmit = drafts.length > 0 && errors.length === 0 && !saving;

  return (
    <section>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setView('add')} className={viewBtnCls(view === 'add')}>
          Add Systems
        </button>
        <button onClick={() => setView('list')} className={viewBtnCls(view === 'list')}>
          Existing Systems
        </button>
      </div>

      {view === 'add' ? (
        <div className="mt-4 rounded-xl bg-white p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Bulk create systems</h2>
          <p className="mt-1 text-xs text-slate-500">
            Enter multiple records at once. Separate names, slugs and descriptions with{' '}
            <code className="rounded bg-slate-100 px-1">|</code>. Slugs are generated
            automatically but stay editable.
          </p>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div>
              <label htmlFor="bulk-names" className="mb-1 block text-xs font-medium text-slate-700">
                System Names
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
                Example: Engine | Transmission | Braking System | Electrical System
              </p>
              {showErrors && <FieldErrors errors={errorsFor(errors, 'names')} />}
              {showErrors && result.ignoredEmptyNames > 0 && (
                <p className="mt-1 text-xs text-amber-600">
                  Ignored {result.ignoredEmptyNames} empty name{result.ignoredEmptyNames === 1 ? '' : 's'}
                  from consecutive or trailing separators.
                </p>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="bulk-slugs" className="text-xs font-medium text-slate-700">
                  Slugs (Automatically Generated)
                </label>
                <button
                  type="button"
                  onClick={regenerateSlugs}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  Regenerate slugs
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
                One slug per name, in the same order. Edit any slug manually.
              </p>
              {showErrors && <FieldErrors errors={errorsFor(errors, 'slugs')} />}
            </div>

            <div>
              <label htmlFor="bulk-category" className="mb-1 block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                id="bulk-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={`${inputCls} w-full`}
              >
                <option value="">Select a category…</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              {categories.length === 0 && (
                <p className="mt-1 text-xs text-amber-600">
                  No categories exist yet. Create a system with a category first.
                </p>
              )}
              {showErrors && <FieldErrors errors={errorsFor(errors, 'category')} />}
            </div>

            <div>
              <label htmlFor="bulk-descriptions" className="mb-1 block text-xs font-medium text-slate-700">
                Descriptions <span className="font-normal text-slate-400">(optional)</span>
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
                One description per name, in the same order. Leave empty to skip.
              </p>
              {showErrors && <FieldErrors errors={errorsFor(errors, 'descriptions')} />}
            </div>
          </div>

          {drafts.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-medium text-slate-700">
                Preview — {drafts.length} record{drafts.length === 1 ? '' : 's'} will be created
              </p>
              <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Slug</th>
                      <th className="px-3 py-2">Category</th>
                      <th className="px-3 py-2">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {drafts.map((d, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium">{d.name}</td>
                        <td className="px-3 py-2 font-mono text-xs text-slate-600">
                          {d.slug || <span className="text-red-500">missing</span>}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{category || '—'}</td>
                        <td className="max-w-md truncate px-3 py-2 text-slate-600" title={d.description ?? ''}>
                          {d.description ?? '—'}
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
              {saving ? 'Creating…' : `Create ${drafts.length > 0 ? drafts.length : ''} system${drafts.length === 1 ? '' : 's'}`}
            </button>
            {drafts.length > 0 && (
              <button type="button" onClick={resetBulkForm} className={btnGhostCls}>
                Clear
              </button>
            )}
            {showErrors && formErrors.length > 0 && (
              <FieldErrors errors={formErrors} />
            )}
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-xl bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name, slug, description or category…"
                className={`${inputCls} w-full pr-8`}
                aria-label="Search systems"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setSearch('');
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-1 text-sm text-slate-400 hover:text-slate-600"
                  aria-label="Clear search"
                >
                  ×
                </button>
              )}
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className={`${inputCls} w-auto`}
              aria-label="Filter by category"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {filtersActive && (
              <button type="button" onClick={clearFilters} className={btnGhostCls}>
                Clear filters
              </button>
            )}
          </div>

          <p className="mt-3 text-xs text-slate-500">
            {total} system{total === 1 ? '' : 's'}
            {filtersActive ? ' matching filters' : ''}
            {total > systems.length ? ` — showing first ${systems.length}` : ''}
          </p>

          <div className="mt-2 overflow-x-auto">
            <table className="min-w-[640px] divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Components</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {systems.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-medium">{s.name}</td>
                    <td className="px-4 py-3 text-slate-500">{s.slug}</td>
                    <td className="px-4 py-3 text-slate-600">{s.category ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{s.componentCount}</td>
                    <td className="px-4 py-3">
                      <span className={badgeCls(s.isActive)}>{s.isActive ? 'Active' : 'Inactive'}</span>
                    </td>
                    <td className="space-x-2 px-4 py-3 text-right">
                      <button
                        onClick={() =>
                          void run(
                            () => api(`admin/knowledge/systems/${s.id}`, { method: 'PATCH', body: { isActive: !s.isActive } }),
                            `System ${s.isActive ? 'deactivated' : 'activated'}`,
                          )
                        }
                        className={btnGhostCls}
                      >
                        {s.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete system "${s.name}"?`)) {
                            void run(() => api(`admin/knowledge/systems/${s.id}`, { method: 'DELETE' }), 'System deleted');
                          }
                        }}
                        className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {systems.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      {filtersActive
                        ? 'No systems match your search or filters.'
                        : 'No systems yet.'}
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
