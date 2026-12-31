'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n';
import { localizedText } from '@/lib/record-label';
import { LangTabs, type ContentLang } from '@/components/lang-tabs';
import type { Paged, Procedure, SystemEntry } from '@/lib/knowledge';
import { badgeCls, btnCls, btnGhostCls, inputCls } from '@/lib/knowledge';

interface ModelOption {
  id: string;
  name: string;
  brand: { id: string; name: string };
}

export default function ProceduresPanel() {
  const api = useApi();
  const { t, lang } = useI18n();
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [systems, setSystems] = useState<SystemEntry[]>([]);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [formLang, setFormLang] = useState<ContentLang>('en');

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [systemId, setSystemId] = useState('');
  const [intervalKm, setIntervalKm] = useState('');
  const [intervalMonths, setIntervalMonths] = useState('');
  const [safetyNotes, setSafetyNotes] = useState('');
  const [source, setSource] = useState('');
  const [selectedModels, setSelectedModels] = useState<string[]>([]);
  const [amTitle, setAmTitle] = useState('');
  const [amSummary, setAmSummary] = useState('');
  const [amContent, setAmContent] = useState('');
  const [amSafetyNotes, setAmSafetyNotes] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, s, m] = await Promise.all([
        api<Paged<Procedure>>('admin/knowledge/procedures', {
          query: {
            pageSize: 100,
            isPublished: statusFilter === '' ? undefined : statusFilter === 'true',
          },
        }),
        api<Paged<SystemEntry>>('admin/knowledge/systems', { query: { pageSize: 100 } }),
        api<Paged<ModelOption>>('admin/vehicles/models', { query: { pageSize: 100 } }),
      ]);
      setError(null);
      setProcedures(p.data);
      setSystems(s.data);
      setModels(m.data);
      setSystemId((prev) => prev || '');
    } catch (e) {
      setError(e instanceof Error ? e.message : t('knowledge.procedures.failedLoad'));
    }
  }, [api, statusFilter, t]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 200);
    return () => clearTimeout(timer);
  }, [load, reloadKey]);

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

  const num = (v: string) => (v.trim() === '' ? undefined : Number(v));

  const translations =
    amTitle.trim() || amSummary.trim() || amContent.trim() || amSafetyNotes.trim()
      ? {
          am: {
            ...(amTitle.trim() ? { title: amTitle.trim() } : {}),
            ...(amSummary.trim() ? { summary: amSummary.trim() } : {}),
            ...(amContent.trim() ? { content: amContent.trim() } : {}),
            ...(amSafetyNotes.trim() ? { safetyNotes: amSafetyNotes.trim() } : {}),
          },
        }
      : undefined;

  const amField = (label: string, value: string, set: (v: string) => void, rows?: number) =>
    rows ? (
      <textarea value={value} onChange={(e) => set(e.target.value)} placeholder={`${t('knowledge.langTabs.amharic')} — ${label}`} rows={rows} className={`${inputCls} w-full`} dir="auto" />
    ) : (
      <input value={value} onChange={(e) => set(e.target.value)} placeholder={`${t('knowledge.langTabs.amharic')} — ${label}`} className={inputCls} dir="auto" />
    );

  return (
    <section>
      <form
        className="space-y-3 card p-5 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () =>
              api('admin/knowledge/procedures', {
                method: 'POST',
                body: {
                  title,
                  summary: summary || undefined,
                  content,
                  systemId: systemId || undefined,
                  intervalKm: num(intervalKm),
                  intervalMonths: num(intervalMonths),
                  safetyNotes: safetyNotes || undefined,
                  source: source || undefined,
                  vehicleModelIds: selectedModels.length ? selectedModels : undefined,
                  ...(translations ? { translations } : {}),
                },
              }),
            t('knowledge.procedures.procedureCreated'),
          ).then(() => {
            setTitle('');
            setSummary('');
            setContent('');
            setIntervalKm('');
            setIntervalMonths('');
            setSafetyNotes('');
            setSource('');
            setSelectedModels([]);
            setAmTitle('');
            setAmSummary('');
            setAmContent('');
            setAmSafetyNotes('');
          });
        }}
      >
        <div className="flex items-center justify-between">
          <LangTabs value={formLang} onChange={setFormLang} />
        </div>

        {formLang === 'en' ? (
          <>
            <div className="grid gap-3 md:grid-cols-2">
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('common.title')} required className={inputCls} />
              <select value={systemId} onChange={(e) => setSystemId(e.target.value)} className={inputCls}>
                <option value="">{t('knowledge.procedures.noSystem')}</option>
                {systems.map((s) => (
                  <option key={s.id} value={s.id}>{localizedText(s.name, s.translations, lang, 'name')}</option>
                ))}
              </select>
            </div>
            <input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder={t('knowledge.procedures.summaryOptional')} className={`${inputCls} w-full`} />
            <textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder={t('knowledge.procedures.contentPlaceholder')} required rows={5} className={`${inputCls} w-full`} />
            <input value={safetyNotes} onChange={(e) => setSafetyNotes(e.target.value)} placeholder={t('knowledge.procedures.safetyNotes')} className={inputCls} />
          </>
        ) : (
          <>
            {amField(t('common.title'), amTitle, setAmTitle)}
            {amField(t('knowledge.procedures.summaryOptional'), amSummary, setAmSummary)}
            {amField(t('knowledge.procedures.contentPlaceholder'), amContent, setAmContent, 5)}
            {amField(t('knowledge.procedures.safetyNotes'), amSafetyNotes, setAmSafetyNotes)}
          </>
        )}

        <div className="grid gap-3 md:grid-cols-4">
          <input value={intervalKm} onChange={(e) => setIntervalKm(e.target.value)} placeholder={t('knowledge.procedures.intervalKm')} className={inputCls} />
          <input value={intervalMonths} onChange={(e) => setIntervalMonths(e.target.value)} placeholder={t('knowledge.procedures.intervalMonths')} className={inputCls} />
          <input value={source} onChange={(e) => setSource(e.target.value)} placeholder={t('common.source')} className={inputCls} />
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-slate-500">{t('knowledge.procedures.linkModels')}</p>
          <select
            multiple
            value={selectedModels}
            onChange={(e) =>
              setSelectedModels(Array.from(e.target.selectedOptions).map((o) => o.value))
            }
            className={`${inputCls} h-28 w-full`}
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.brand.name} {m.name}
              </option>
            ))}
          </select>
        </div>
        <button className={btnCls}>{t('knowledge.procedures.createProcedure')}</button>
      </form>

      <div className="mt-4 flex gap-2">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputCls}>
          <option value="">{t('common.allStatuses')}</option>
          <option value="true">{t('common.published')}</option>
          <option value="false">{t('common.draft')}</option>
        </select>
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      <div className="mt-4 space-y-3">
        {procedures.map((p) => (
          <div key={p.id} className="card p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium text-slate-900">{localizedText(p.title, p.translations, lang, 'title')}</p>
                <p className="text-xs text-slate-500">
                  {p.system?.name ?? t('knowledge.procedures.noSystem')}
                  {p.intervalKm ? ` · ${t('knowledge.procedures.everyKm', { km: p.intervalKm.toLocaleString() })}` : ''}
                  {p.intervalMonths ? ` ${t('knowledge.procedures.monthsShort', { months: p.intervalMonths })}` : ''}
                  {p.vehicles.length ? ` · ${p.vehicles.map((v) => `${v.brand.name} ${v.name}`).join(', ')}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className={badgeCls(p.isPublished, 'published')}>
                  {p.isPublished ? t('common.published') : t('common.draft')}
                </span>
                <button
                  onClick={() =>
                    void run(
                      () => api(`admin/knowledge/procedures/${p.id}`, { method: 'PATCH', body: { isPublished: !p.isPublished } }),
                      p.isPublished ? t('knowledge.procedures.procedureUnpublished') : t('knowledge.procedures.procedurePublished'),
                    )
                  }
                  className={btnGhostCls}
                >
                  {p.isPublished ? t('common.unpublish') : t('common.publish')}
                </button>
                <button
                  onClick={() => {
                    if (window.confirm(t('knowledge.procedures.deleteProcedureConfirm', { title: p.title }))) {
                      void run(() => api(`admin/knowledge/procedures/${p.id}`, { method: 'DELETE' }), t('knowledge.procedures.procedureDeleted'));
                    }
                  }}
                  className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  {t('common.delete')}
                </button>
              </div>
            </div>
            {p.summary && <p className="mt-2 text-sm text-slate-600">{p.summary}</p>}
          </div>
        ))}
        {procedures.length === 0 && (
          <p className="card p-6 text-center text-sm text-slate-500 shadow-sm">{t('knowledge.procedures.noProcedures')}</p>
        )}
      </div>
    </section>
  );
}
