'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';
import type { Paged, Problem, SystemEntry } from '@/lib/knowledge';
import { badgeCls, btnCls, btnGhostCls, inputCls } from '@/lib/knowledge';

interface ModelOption {
  id: string;
  name: string;
  brand: { id: string; name: string };
}

const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
const list = (v: string) =>
  v.split(';').map((s) => s.trim()).filter(Boolean);

export default function ProblemsPanel() {
  const api = useApi();
  const [problems, setProblems] = useState<Problem[]>([]);
  const [systems, setSystems] = useState<SystemEntry[]>([]);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');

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
      setError(e instanceof Error ? e.message : 'Failed to load problems');
    }
  }, [api, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 200);
    return () => clearTimeout(t);
  }, [load, reloadKey]);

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

  const severityBadge = (sev: string | null) => {
    const colors: Record<string, string> = {
      LOW: 'bg-slate-100 text-slate-600',
      MEDIUM: 'bg-amber-100 text-amber-700',
      HIGH: 'bg-orange-100 text-orange-700',
      CRITICAL: 'bg-red-100 text-red-700',
    };
    return sev ? (
      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${colors[sev] ?? colors.LOW}`}>
        {sev}
      </span>
    ) : null;
  };

  return (
    <section>
      <form
        className="space-y-3 rounded-xl bg-white p-5 shadow-sm"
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
                },
              }),
            'Problem created (unpublished)',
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
          });
        }}
      >
        <div className="grid gap-3 md:grid-cols-3">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" required className={inputCls} />
          <select value={systemId} onChange={(e) => setSystemId(e.target.value)} className={inputCls}>
            <option value="">No system</option>
            {systems.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select value={severity} onChange={(e) => setSeverity(e.target.value)} className={inputCls}>
            <option value="">Severity</option>
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Summary (optional)" className={`${inputCls} w-full`} />
        <textarea value={symptoms} onChange={(e) => setSymptoms(e.target.value)} placeholder="Symptoms" rows={2} className={`${inputCls} w-full`} />
        <input value={causes} onChange={(e) => setCauses(e.target.value)} placeholder="Possible causes (semicolon-separated)" className={`${inputCls} w-full`} />
        <textarea value={steps} onChange={(e) => setSteps(e.target.value)} placeholder="Diagnostic steps (semicolon-separated)" rows={2} className={`${inputCls} w-full`} />
        <textarea value={repair} onChange={(e) => setRepair(e.target.value)} placeholder="Repair guidance" rows={2} className={`${inputCls} w-full`} />
        <input value={warnings} onChange={(e) => setWarnings(e.target.value)} placeholder="Safety warnings (semicolon-separated)" className={`${inputCls} w-full`} />
        <div className="grid gap-3 md:grid-cols-2">
          <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source" className={inputCls} />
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
        <button className={btnCls}>Create problem</button>
      </form>

      <div className="mt-4 flex gap-2">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputCls}>
          <option value="">All statuses</option>
          <option value="true">Published</option>
          <option value="false">Draft</option>
        </select>
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      <div className="mt-4 space-y-3">
        {problems.map((p) => (
          <div key={p.id} className="rounded-xl bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <p className="font-medium text-slate-900">{p.title}</p>
                {severityBadge(p.severity)}
              </div>
              <div className="flex items-center gap-2">
                <span className={badgeCls(p.isPublished, 'published')}>
                  {p.isPublished ? 'Published' : 'Draft'}
                </span>
                <button
                  onClick={() =>
                    void run(
                      () => api(`admin/knowledge/problems/${p.id}`, { method: 'PATCH', body: { isPublished: !p.isPublished } }),
                      p.isPublished ? 'Problem unpublished' : 'Problem published',
                    )
                  }
                  className={btnGhostCls}
                >
                  {p.isPublished ? 'Unpublish' : 'Publish'}
                </button>
                <button
                  onClick={() => {
                    if (window.confirm(`Delete problem "${p.title}"?`)) {
                      void run(() => api(`admin/knowledge/problems/${p.id}`, { method: 'DELETE' }), 'Problem deleted');
                    }
                  }}
                  className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {p.system?.name ?? 'No system'}
              {p.vehicles.length ? ` · ${p.vehicles.map((v) => `${v.brand.name} ${v.name}`).join(', ')}` : ''}
              {p.possibleCauses.length ? ` · ${p.possibleCauses.length} causes` : ''}
            </p>
          </div>
        ))}
        {problems.length === 0 && (
          <p className="rounded-xl bg-white p-6 text-center text-sm text-slate-500 shadow-sm">No problems yet.</p>
        )}
      </div>
    </section>
  );
}
