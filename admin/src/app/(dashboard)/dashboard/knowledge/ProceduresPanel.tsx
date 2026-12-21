'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';
import type { Paged, Procedure, SystemEntry } from '@/lib/knowledge';
import { badgeCls, btnCls, btnGhostCls, inputCls } from '@/lib/knowledge';

interface ModelOption {
  id: string;
  name: string;
  brand: { id: string; name: string };
}

export default function ProceduresPanel() {
  const api = useApi();
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [systems, setSystems] = useState<SystemEntry[]>([]);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [systemId, setSystemId] = useState('');
  const [intervalKm, setIntervalKm] = useState('');
  const [intervalMonths, setIntervalMonths] = useState('');
  const [safetyNotes, setSafetyNotes] = useState('');
  const [source, setSource] = useState('');
  const [selectedModels, setSelectedModels] = useState<string[]>([]);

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
      setError(e instanceof Error ? e.message : 'Failed to load procedures');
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

  const num = (v: string) => (v.trim() === '' ? undefined : Number(v));

  return (
    <section>
      <form
        className="space-y-3 rounded-xl bg-white p-5 shadow-sm"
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
                },
              }),
            'Procedure created (unpublished)',
          ).then(() => {
            setTitle('');
            setSummary('');
            setContent('');
            setIntervalKm('');
            setIntervalMonths('');
            setSafetyNotes('');
            setSource('');
            setSelectedModels([]);
          });
        }}
      >
        <div className="grid gap-3 md:grid-cols-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" required className={inputCls} />
          <select value={systemId} onChange={(e) => setSystemId(e.target.value)} className={inputCls}>
            <option value="">No system</option>
            {systems.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Summary (optional)" className={`${inputCls} w-full`} />
        <textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Procedure steps / content" required rows={5} className={`${inputCls} w-full`} />
        <div className="grid gap-3 md:grid-cols-4">
          <input value={intervalKm} onChange={(e) => setIntervalKm(e.target.value)} placeholder="Interval km" className={inputCls} />
          <input value={intervalMonths} onChange={(e) => setIntervalMonths(e.target.value)} placeholder="Interval months" className={inputCls} />
          <input value={safetyNotes} onChange={(e) => setSafetyNotes(e.target.value)} placeholder="Safety notes" className={inputCls} />
          <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source" className={inputCls} />
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-slate-500">Link to vehicle models (optional)</p>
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
        <button className={btnCls}>Create procedure</button>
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
        {procedures.map((p) => (
          <div key={p.id} className="rounded-xl bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium text-slate-900">{p.title}</p>
                <p className="text-xs text-slate-500">
                  {p.system?.name ?? 'No system'}
                  {p.intervalKm ? ` · every ${p.intervalKm.toLocaleString()} km` : ''}
                  {p.intervalMonths ? ` / ${p.intervalMonths} mo` : ''}
                  {p.vehicles.length ? ` · ${p.vehicles.map((v) => `${v.brand.name} ${v.name}`).join(', ')}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className={badgeCls(p.isPublished, 'published')}>
                  {p.isPublished ? 'Published' : 'Draft'}
                </span>
                <button
                  onClick={() =>
                    void run(
                      () => api(`admin/knowledge/procedures/${p.id}`, { method: 'PATCH', body: { isPublished: !p.isPublished } }),
                      p.isPublished ? 'Procedure unpublished' : 'Procedure published',
                    )
                  }
                  className={btnGhostCls}
                >
                  {p.isPublished ? 'Unpublish' : 'Publish'}
                </button>
                <button
                  onClick={() => {
                    if (window.confirm(`Delete procedure "${p.title}"?`)) {
                      void run(() => api(`admin/knowledge/procedures/${p.id}`, { method: 'DELETE' }), 'Procedure deleted');
                    }
                  }}
                  className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            </div>
            {p.summary && <p className="mt-2 text-sm text-slate-600">{p.summary}</p>}
          </div>
        ))}
        {procedures.length === 0 && (
          <p className="rounded-xl bg-white p-6 text-center text-sm text-slate-500 shadow-sm">No procedures yet.</p>
        )}
      </div>
    </section>
  );
}
