'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';
import type { Component, Paged, SystemEntry } from '@/lib/knowledge';
import { badgeCls, btnCls, btnGhostCls, inputCls } from '@/lib/knowledge';

export default function ComponentsPanel() {
  const api = useApi();
  const [systems, setSystems] = useState<SystemEntry[]>([]);
  const [components, setComponents] = useState<Component[]>([]);
  const [systemFilter, setSystemFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [systemId, setSystemId] = useState('');
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');

  const load = useCallback(async () => {
    try {
      const [s, c] = await Promise.all([
        api<Paged<SystemEntry>>('admin/knowledge/systems', { query: { pageSize: 100 } }),
        api<Paged<Component>>('admin/knowledge/components', {
          query: { pageSize: 100, systemId: systemFilter || undefined },
        }),
      ]);
      setError(null);
      setSystems(s.data);
      setComponents(c.data);
      setSystemId((p) => p || s.data[0]?.id || '');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load components');
    }
  }, [api, systemFilter]);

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

  return (
    <section>
      <form
        className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () =>
              api('admin/knowledge/components', {
                method: 'POST',
                body: {
                  systemId,
                  name,
                  purpose: purpose || undefined,
                  location: location || undefined,
                  description: description || undefined,
                },
              }),
            'Component created',
          ).then(() => {
            setName('');
            setPurpose('');
            setLocation('');
            setDescription('');
          });
        }}
      >
        <select value={systemId} onChange={(e) => setSystemId(e.target.value)} className={inputCls} required>
          {systems.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Component name" required className={`${inputCls} w-48`} />
        <input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Purpose" className={`${inputCls} w-56`} />
        <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location" className={`${inputCls} w-40`} />
        <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className={`${inputCls} w-56`} />
        <button className={btnCls}>Add component</button>
      </form>

      <div className="mt-4 flex gap-2">
        <select value={systemFilter} onChange={(e) => setSystemFilter(e.target.value)} className={inputCls}>
          <option value="">All systems</option>
          {systems.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      <div className="mt-4 overflow-x-auto card shadow-sm">
        <table className="w-full min-w-[720px] divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Component</th>
              <th className="px-4 py-3">System</th>
              <th className="px-4 py-3">Purpose</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">Refs</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {components.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-medium">{c.name}</td>
                <td className="px-4 py-3 text-slate-600">{c.system.name}</td>
                <td className="px-4 py-3 text-slate-600">{c.purpose ?? '—'}</td>
                <td className="px-4 py-3 text-slate-600">{c.location ?? '—'}</td>
                <td className="px-4 py-3 text-slate-600">{c.procedureCount + c.problemCount}</td>
                <td className="px-4 py-3">
                  <span className={badgeCls(c.isActive)}>{c.isActive ? 'Active' : 'Inactive'}</span>
                </td>
                <td className="space-x-2 px-4 py-3 text-right">
                  <button
                    onClick={() =>
                      void run(
                        () => api(`admin/knowledge/components/${c.id}`, { method: 'PATCH', body: { isActive: !c.isActive } }),
                        `Component ${c.isActive ? 'deactivated' : 'activated'}`,
                      )
                    }
                    className={btnGhostCls}
                  >
                    {c.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Delete component "${c.name}"?`)) {
                        void run(() => api(`admin/knowledge/components/${c.id}`, { method: 'DELETE' }), 'Component deleted');
                      }
                    }}
                    className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {components.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-slate-500">No components yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
