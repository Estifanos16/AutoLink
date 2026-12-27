'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';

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
  isPublished: boolean;
  publishedAt: string | null;
  updatedAt: string;
  vehicles: GuideVehicle[];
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

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');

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
      setError(e instanceof Error ? e.message : 'Failed to load guides');
    }
  }, [api, page, search, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 250);
    return () => clearTimeout(t);
  }, [load]);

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
      setError(e instanceof Error ? e.message : 'Action failed');
    }
  }

  async function createGuide(e: React.FormEvent) {
    e.preventDefault();
    await run(
      () =>
        api('admin/guides', {
          method: 'POST',
          body: { title, category, summary: summary || undefined, content },
        }),
      'Guide created',
    );
    setTitle('');
    setCategory('');
    setSummary('');
    setContent('');
    setShowForm(false);
  }

  const totalPages = Math.max(1, Math.ceil(total / 15));

  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-500">Maintenance guides for drivers.</span>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-600"
        >
          {showForm ? 'Close form' : 'New guide'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={createGuide} className="mt-4 space-y-3 card p-5 shadow-sm">
          <div className="grid gap-3 md:grid-cols-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title"
              required
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category"
              required
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <input
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Summary (optional)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Content"
            required
            rows={6}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-600">
            Create guide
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
          placeholder="Search title or content…"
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
          <option value="">All statuses</option>
          <option value="true">Published</option>
          <option value="false">Draft</option>
        </select>
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      <div className="mt-4 overflow-x-auto card shadow-sm">
        <table className="w-full min-w-[640px] divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Vehicles</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {guides.map((g) => (
              <Fragment key={g.id}>
              <tr>
                <td className="px-4 py-3">
                  <p className="font-medium">{g.title}</p>
                  <p className="text-xs text-slate-400">/{g.slug}</p>
                </td>
                <td className="px-4 py-3 text-slate-600">{g.category}</td>
                <td className="px-4 py-3 text-slate-600">
                  {g.vehicles.length === 0
                    ? '—'
                    : g.vehicles.map((v) => `${v.brand.name} ${v.name}`).join(', ')}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      g.isPublished ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {g.isPublished ? 'Published' : 'Draft'}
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
                    Vehicles
                  </button>
                  <button
                    onClick={() =>
                      void run(
                        () =>
                          api(`admin/guides/${g.id}/status`, {
                            method: 'PATCH',
                            body: { isPublished: !g.isPublished },
                          }),
                        g.isPublished ? 'Guide unpublished' : 'Guide published',
                      )
                    }
                    className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {g.isPublished ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Delete "${g.title}"?`)) {
                        void run(
                          () => api(`admin/guides/${g.id}`, { method: 'DELETE' }),
                          'Guide deleted',
                        );
                      }
                    }}
                    className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </td>
              </tr>
              {linkingId === g.id && (
                <tr>
                  <td colSpan={5} className="bg-slate-50 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs font-medium text-slate-500">Linked models:</span>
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
                              'Vehicle links updated',
                            ).then(() => setLinkingId(null))
                          }
                          className="rounded-lg bg-brand-500 px-3 py-1 text-xs font-semibold text-ink hover:bg-brand-600"
                        >
                          Save links
                        </button>
                        <button
                          onClick={() => setLinkingId(null)}
                          className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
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
                  No guides found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
          <span>
            Page {page} of {totalPages} · {total} guides
          </span>
          <div className="space-x-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
