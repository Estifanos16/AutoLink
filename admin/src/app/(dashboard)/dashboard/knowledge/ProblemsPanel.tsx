'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n';
import { localizedText } from '@/lib/record-label';
import { LangTabs, type ContentLang } from '@/components/lang-tabs';
import type { Paged, Problem, SystemEntry } from '@/lib/knowledge';
import { badgeCls, btnCls, btnGhostCls, inputCls } from '@/lib/knowledge';

interface ModelOption {
  id: string;
  name: string;
  brand: { id: string; name: string };
}

const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
const SEVERITY_KEYS: Record<string, string> = {
  LOW: 'knowledge.problems.sevLow',
  MEDIUM: 'knowledge.problems.sevMedium',
  HIGH: 'knowledge.problems.sevHigh',
  CRITICAL: 'knowledge.problems.sevCritical',
};
const list = (v: string) =>
  v.split(';').map((s) => s.trim()).filter(Boolean);

export default function ProblemsPanel() {
  const api = useApi();
  const { t, lang } = useI18n();
  const [problems, setProblems] = useState<Problem[]>([]);
  const [systems, setSystems] = useState<SystemEntry[]>([]);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [formLang, setFormLang] = useState<ContentLang>('en');

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [causes, setCauses] = useState('');
  const [steps, setSteps] = useState('');
  const [repair, setRepair] = useState('');
  const [warnings, setWarnings] = useState('');
  const [severity, setSeverity] = useState<string>('');
  const [systemId, setSystemId] = useState('');
  const [source, setSource] = useState('');
  const [selectedModels, setSelectedModels] = useState<string[]>([]);

  const [amTitle, setAmTitle] = useState('');
  const [amSummary, setAmSummary] = useState('');
  const [amSymptoms, setAmSymptoms] = useState('');
  const [amCauses, setAmCauses] = useState('');
  const [amSteps, setAmSteps] = useState('');
  const [amRepair, setAmRepair] = useState('');
  const [amWarnings, setAmWarnings] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, s, m] = await Promise.all([
        api<Paged<Problem>>('admin/knowledge/problems', {
          query: {
            pageSize: 100,
            isPublished: statusFilter === '' ? undefined : statusFilter === 'true',
          },
        }),
        api<Paged<SystemEntry>>('admin/knowledge/systems', { query: { pageSize: 100 } }),
        api<Paged<ModelOption>>('admin/vehicles/models', { query: { pageSize: 100 } }),
      ]);
      setError(null);
      setProblems(p.data);
      setSystems(s.data);
      setModels(m.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('knowledge.problems.failedLoad'));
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

  const severityBadge = (sev: string | null) => {
    const colors: Record<string, string> = {
      LOW: 'bg-slate-100 text-slate-600',
      MEDIUM: 'bg-amber-100 text-amber-700',
      HIGH: 'bg-orange-100 text-orange-700',
      CRITICAL: 'bg-red-100 text-red-700',
    };
    return sev ? (
      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${colors[sev] ?? colors.LOW}`}>
        {SEVERITY_KEYS[sev] ? t(SEVERITY_KEYS[sev]) : sev}
      </span>
    ) : null;
  };

  const amList = (v: string) => {
    const items = list(v);
    return items.length ? items : undefined;
  };

  const translations =
    amTitle.trim() || amSummary.trim() || amSymptoms.trim() || amCauses.trim() ||
    amSteps.trim() || amRepair.trim() || amWarnings.trim()
      ? {
          am: {
            ...(amTitle.trim() ? { title: amTitle.trim() } : {}),
            ...(amSummary.trim() ? { summary: amSummary.trim() } : {}),
            ...(amSymptoms.trim() ? { symptoms: amSymptoms.trim() } : {}),
            ...(amList(amCauses) ? { possibleCauses: amList(amCauses) } : {}),
            ...(amList(amSteps) ? { diagnosticSteps: amList(amSteps) } : {}),
            ...(amRepair.trim() ? { repairGuidance: amRepair.trim() } : {}),
            ...(amList(amWarnings) ? { safetyWarnings: amList(amWarnings) } : {}),
          },
        }
      : undefined;

  const amField = (label: string, value: string, set: (v: string) => void, rows = 2) => (
    <textarea value={value} onChange={(e) => set(e.target.value)} placeholder={`${t('knowledge.langTabs.amharic')} — ${label}`} rows={rows} className={`${inputCls} w-full`} dir="auto" />
  );

  const severitySelect = (
    <select value={severity} onChange={(e) => setSeverity(e.target.value)} className={inputCls}>
      <option value="">{t('knowledge.problems.severity')}</option>
      {SEVERITIES.map((s) => (
        <option key={s} value={s}>{SEVERITY_KEYS[s] ? t(SEVERITY_KEYS[s]) : s}</option>
      ))}
    </select>
  );

  return (
    <section>
      <form
        className="space-y-3 card p-5 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () =>
              api('admin/knowledge/problems', {
                method: 'POST',
                body: {
                  title,
                  summary: summary || undefined,
                  symptoms: symptoms || undefined,
                  possibleCauses: list(causes).length ? list(causes) : undefined,
                  diagnosticSteps: list(steps).length ? list(steps) : undefined,
                  repairGuidance: repair || undefined,
                  safetyWarnings: list(warnings).length ? list(warnings) : undefined,
                  severity: (severity || undefined) as typeof SEVERITIES[number] | undefined,
                  systemId: systemId || undefined,
                  source: source || undefined,
                  vehicleModelIds: selectedModels.length ? selectedModels : undefined,
                  ...(translations ? { translations } : {}),
                },
              }),
            t('knowledge.problems.problemCreated'),
          ).then(() => {
            setTitle('');
            setSummary('');
            setSymptoms('');
            setCauses('');
            setSteps('');
            setRepair('');
            setWarnings('');
            setSeverity('');
            setSource('');
            setSelectedModels([]);
            setAmTitle('');
            setAmSummary('');
            setAmSymptoms('');
            setAmCauses('');
            setAmSteps('');
            setAmRepair('');
            setAmWarnings('');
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
            <textarea value={symptoms} onChange={(e) => setSymptoms(e.target.value)} placeholder={t('knowledge.problems.symptoms')} rows={2} className={`${inputCls} w-full`} />
            <input value={causes} onChange={(e) => setCauses(e.target.value)} placeholder={t('knowledge.problems.possibleCauses')} className={`${inputCls} w-full`} />
            <textarea value={steps} onChange={(e) => setSteps(e.target.value)} placeholder={t('knowledge.problems.diagnosticSteps')} rows={2} className={`${inputCls} w-full`} />
            <textarea value={repair} onChange={(e) => setRepair(e.target.value)} placeholder={t('knowledge.problems.repairGuidance')} rows={2} className={`${inputCls} w-full`} />
            <input value={warnings} onChange={(e) => setWarnings(e.target.value)} placeholder={t('knowledge.problems.safetyWarnings')} className={`${inputCls} w-full`} />
          </>
        ) : (
          <>
            {amField(t('common.title'), amTitle, setAmTitle)}
            {amField(t('knowledge.procedures.summaryOptional'), amSummary, setAmSummary)}
            {amField(t('knowledge.problems.symptoms'), amSymptoms, setAmSymptoms)}
            {amField(t('knowledge.problems.possibleCauses'), amCauses, setAmCauses)}
            {amField(t('knowledge.problems.diagnosticSteps'), amSteps, setAmSteps)}
            {amField(t('knowledge.problems.repairGuidance'), amRepair, setAmRepair)}
            {amField(t('knowledge.problems.safetyWarnings'), amWarnings, setAmWarnings)}
          </>
        )}

        <div className="grid gap-3 md:grid-cols-3">
          {severitySelect}
          <input value={source} onChange={(e) => setSource(e.target.value)} placeholder={t('common.source')} className={inputCls} />
          <select
            multiple
            value={selectedModels}
            onChange={(e) =>
              setSelectedModels(Array.from(e.target.selectedOptions).map((o) => o.value))
            }
            className={`${inputCls} h-24`}
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.brand.name} {m.name}
              </option>
            ))}
          </select>
        </div>
        <button className={btnCls}>{t('knowledge.problems.createProblem')}</button>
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
        {problems.map((p) => (
          <div key={p.id} className="card p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <p className="font-medium text-slate-900">{localizedText(p.title, p.translations, lang, 'title')}</p>
                {severityBadge(p.severity)}
              </div>
              <div className="flex items-center gap-2">
                <span className={badgeCls(p.isPublished, 'published')}>
                  {p.isPublished ? t('common.published') : t('common.draft')}
                </span>
                <button
                  onClick={() =>
                    void run(
                      () => api(`admin/knowledge/problems/${p.id}`, { method: 'PATCH', body: { isPublished: !p.isPublished } }),
                      p.isPublished ? t('knowledge.problems.problemUnpublished') : t('knowledge.problems.problemPublished'),
                    )
                  }
                  className={btnGhostCls}
                >
                  {p.isPublished ? t('common.unpublish') : t('common.publish')}
                </button>
                <button
                  onClick={() => {
                    if (window.confirm(t('knowledge.problems.deleteProblemConfirm', { title: p.title }))) {
                      void run(() => api(`admin/knowledge/problems/${p.id}`, { method: 'DELETE' }), t('knowledge.problems.problemDeleted'));
                    }
                  }}
                  className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  {t('common.delete')}
                </button>
              </div>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {p.system?.name ?? t('knowledge.procedures.noSystem')}
              {p.vehicles.length ? ` · ${p.vehicles.map((v) => `${v.brand.name} ${v.name}`).join(', ')}` : ''}
              {p.possibleCauses.length ? ` · ${t('knowledge.problems.causesCount', { count: p.possibleCauses.length })}` : ''}
            </p>
          </div>
        ))}
        {problems.length === 0 && (
          <p className="card p-6 text-center text-sm text-slate-500 shadow-sm">{t('knowledge.problems.noProblems')}</p>
        )}
      </div>
    </section>
  );
}
