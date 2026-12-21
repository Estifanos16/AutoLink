'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';
import type { Paged, SystemEntry } from '@/lib/knowledge';
import { badgeCls, btnCls, btnGhostCls, inputCls } from '@/lib/knowledge';

export default function SystemsPanel() {
  const api = useApi();
  const [systems, setSystems] = useState<SystemEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api<Paged<SystemEntry>>('admin/knowledge/systems', {
        query: { pageSize: 100 },
      });
      setError(null);
      setSystems(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load systems');
    }
  }, [api]);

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
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () =>
              api('admin/knowledge/systems', {
                method: 'POST',
                body: {
                  name,
                  slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
                  category: category || undefined,
                  description: description || undefined,
                },
              }),
            'System created',
          ).then(() => {
            setName('');
            setSlug('');
            setCategory('');
            setDescription('');
          });
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="System name (e.g. Braking)" required className={`${inputCls} w-52`} />
        <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="slug (optional)" className={`${inputCls} w-40`} />
        <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" className={`${inputCls} w-32`} />
        <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className={`${inputCls} w-64`} />
        <button className={btnCls}>Add system</button>
      </form>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      <div className="mt-4 overflow-hidden rounded-xl bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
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
                <td colSpan={6} className="px-4 py-6 text-center text-slate-500">No systems yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
