'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApi } from '@/lib/client-api';
import { notifyCategoriesChanged } from '@/lib/category-events';
import { managedCategoryLabel } from '@/lib/category-label';
import { useI18n } from '@/lib/i18n';
import type { CategoryScope, ManagedCategory } from '@/lib/knowledge';
import { btnCls, btnDangerCls, inputCls } from '@/lib/knowledge';

const SCOPES: { id: CategoryScope; labelKey: string }[] = [
  { id: 'system', labelKey: 'knowledge.categories.scopeSystems' },
  { id: 'guide', labelKey: 'knowledge.categories.scopeGuides' },
];

interface DraftNames {
  en: string;
  am: string;
}

function draftsFrom(row: ManagedCategory): DraftNames {
  return {
    en: row.translations.find((t) => t.language === 'en')?.name ?? '',
    am: row.translations.find((t) => t.language === 'am')?.name ?? '',
  };
}

export default function CategoriesPanel() {
  const api = useApi();
  const { t, lang } = useI18n();
  const [scope, setScope] = useState<CategoryScope>('system');
  const [rows, setRows] = useState<ManagedCategory[]>([]);
  const [drafts, setDrafts] = useState<Record<string, DraftNames>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const [newCategory, setNewCategory] = useState('');
  const [newAm, setNewAm] = useState('');
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api<{ data: ManagedCategory[] }>('admin/knowledge/categories', {
        query: { scope },
      });
      setError(null);
      setRows(res.data);
      setDrafts(Object.fromEntries(res.data.map((r) => [r.category, draftsFrom(r)])));
    } catch (e) {
      setError(e instanceof Error ? e.message : t('knowledge.categories.failedLoad'));
    }
  }, [api, scope, t]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 150);
    return () => clearTimeout(timer);
  }, [load, reloadKey]);

  const existing = useMemo(() => new Set(rows.map((r) => r.category)), [rows]);

  async function run(action: () => Promise<unknown>, okMessage: string) {
    setError(null);
    setNotice(null);
    try {
      await action();
      notifyCategoriesChanged();
      setNotice(okMessage);
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.actionFailed'));
    }
  }

  async function saveRow(row: ManagedCategory) {
    const draft = drafts[row.category] ?? { en: '', am: '' };
    const existingLangs = new Set(row.translations.map((tr) => tr.language));
    setSavingKey(row.category);
    setError(null);
    setNotice(null);
    try {
      const ops: Promise<unknown>[] = [];
      for (const lang of ['en', 'am'] as const) {
        const name = draft[lang].trim();
        if (name) {
          ops.push(
            api('admin/knowledge/categories', {
              method: 'PUT',
              body: { scope, category: row.category, language: lang, name },
            }),
          );
        } else if (existingLangs.has(lang)) {
          ops.push(
            api('admin/knowledge/categories', {
              method: 'DELETE',
              query: { scope, category: row.category, language: lang },
            }),
          );
        }
      }
      await Promise.all(ops);
      notifyCategoriesChanged();
      setNotice(t('knowledge.categories.saved'));
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('knowledge.categories.failedSave'));
    } finally {
      setSavingKey(null);
    }
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    const name = newCategory.trim();
    if (!name || adding) return;
    setAdding(true);
    setError(null);
    setNotice(null);
    try {
      const amName = newAm.trim();
      await api('admin/knowledge/categories', {
        method: 'PUT',
        body: { scope, category: name, language: 'en', name },
      });
      if (amName) {
        await api('admin/knowledge/categories', {
          method: 'PUT',
          body: { scope, category: name, language: 'am', name: amName },
        });
      }
      notifyCategoriesChanged();
      setNotice(t('knowledge.categories.categoryAdded'));
      setNewCategory('');
      setNewAm('');
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.actionFailed'));
    } finally {
      setAdding(false);
    }
  }

  function removeAll(row: ManagedCategory) {
    if (
      !window.confirm(
        t('knowledge.categories.removeConfirm', { category: row.category }),
      )
    ) {
      return;
    }
    void run(
      () =>
        api('admin/knowledge/categories', {
          method: 'DELETE',
          query: { scope, category: row.category },
        }),
      t('knowledge.categories.translationsRemoved'),
    );
  }

  return (
    <section>
      <div className="flex flex-wrap gap-2">
        {SCOPES.map((s) => (
          <button
            key={s.id}
            onClick={() => setScope(s.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              scope === s.id
                ? 'bg-brand-500 text-ink'
                : 'bg-surface text-slate-700 shadow-sm'
            }`}
          >
            {t(s.labelKey)}
          </button>
        ))}
      </div>

      <form onSubmit={addCategory} className="mt-4 card p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">
          {t('knowledge.categories.addTitle')}
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {t('knowledge.categories.canonicalHint')}
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <input
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder={t('knowledge.categories.canonicalName')}
            required
            className={inputCls}
          />
          <input
            value={newAm}
            onChange={(e) => setNewAm(e.target.value)}
            placeholder={`${t('knowledge.langTabs.amharic')} — ${t('knowledge.categories.amName')}`}
            className={inputCls}
            dir="auto"
          />
          <button
            type="submit"
            disabled={adding || !newCategory.trim()}
            className={`${btnCls} disabled:opacity-50`}
          >
            {adding ? t('common.saving') : t('knowledge.categories.add')}
          </button>
        </div>
        {existing.size > 0 && newCategory.trim() && existing.has(newCategory.trim()) && (
          <p className="mt-2 text-xs text-amber-600">
            {t('knowledge.categories.alreadyExists')}
          </p>
        )}
      </form>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>
      )}
      {notice && (
        <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">
          {notice}
        </p>
      )}

      <div className="mt-4 overflow-x-auto card shadow-sm">
        <table className="w-full min-w-[720px] divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">{t('common.category')}</th>
              <th className="px-4 py-3">{t('knowledge.categories.usage')}</th>
              <th className="px-4 py-3">{t('knowledge.categories.englishName')}</th>
              <th className="px-4 py-3">{t('knowledge.categories.amharicName')}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => {
              const draft = drafts[row.category] ?? { en: '', am: '' };
              const dirty =
                draft.en.trim() !== (draftsFrom(row).en) ||
                draft.am.trim() !== (draftsFrom(row).am);
              return (
                <tr key={row.category}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900" dir="auto">
                      {managedCategoryLabel(row, lang)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400" dir="auto">
                      {row.category}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                        row.inUse
                          ? 'bg-green-100 text-green-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {row.inUse
                        ? t('knowledge.categories.usedBy', { count: row.usageCount })
                        : t('knowledge.categories.unused')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      value={draft.en}
                      onChange={(e) =>
                        setDrafts((d) => ({
                          ...d,
                          [row.category]: { ...draft, en: e.target.value },
                        }))
                      }
                      placeholder={row.category}
                      className={`${inputCls} w-44`}
                      aria-label={t('knowledge.categories.englishName')}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      value={draft.am}
                      onChange={(e) =>
                        setDrafts((d) => ({
                          ...d,
                          [row.category]: { ...draft, am: e.target.value },
                        }))
                      }
                      className={`${inputCls} w-44`}
                      dir="auto"
                      aria-label={t('knowledge.categories.amharicName')}
                    />
                  </td>
                  <td className="space-x-2 px-4 py-3 text-right">
                    <button
                      onClick={() => void saveRow(row)}
                      disabled={savingKey === row.category || !dirty}
                      className={`${btnCls} disabled:opacity-50`}
                    >
                      {savingKey === row.category
                        ? t('common.saving')
                        : t('knowledge.categories.save')}
                    </button>
                    <button
                      onClick={() => removeAll(row)}
                      className={btnDangerCls}
                    >
                      {t('knowledge.categories.remove')}
                    </button>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  {t('knowledge.categories.noCategories')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
