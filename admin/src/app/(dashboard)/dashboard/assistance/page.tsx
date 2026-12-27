'use client';

import { useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';

interface AssistanceRequest {
  id: string;
  description: string;
  status: string;
  driverId: string;
  createdAt: string;
  driver: { id: string; name: string; phone: string | null };
}

interface Paged<T> {
  data: T[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED'];

const statusStyles: Record<string, string> = {
  OPEN: 'bg-blue-100 text-blue-700',
  IN_PROGRESS: 'bg-amber-100 text-amber-700',
  RESOLVED: 'bg-green-100 text-green-700',
  CLOSED: 'bg-slate-200 text-slate-600',
  CANCELLED: 'bg-red-100 text-red-700',
};

export default function AssistancePage() {
  const api = useApi();
  const [requests, setRequests] = useState<AssistanceRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api<Paged<AssistanceRequest>>('admin/assistance-requests', {
      query: {
        page,
        pageSize: 15,
        status: statusFilter || undefined,
      },
    })
      .then((res) => {
        if (cancelled) return;
        setError(null);
        setRequests(res.data);
        setTotal(res.pagination.total);
      })
      .catch((e) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : 'Failed to load requests');
      });
    return () => {
      cancelled = true;
    };
  }, [api, page, statusFilter, reloadKey]);

  async function updateStatus(id: string, status: string) {
    setError(null);
    setNotice(null);
    try {
      await api(`admin/assistance-requests/${id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      setNotice('Status updated');
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Update failed');
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 15));

  return (
    <div>
      <p className="text-sm text-slate-500">Driver assistance requests and their status.</p>

      <div className="mt-4">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      <div className="mt-4 overflow-x-auto card shadow-sm">
        <table className="w-full min-w-[560px] divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Driver</th>
              <th className="px-4 py-3">Request</th>
              <th className="px-4 py-3">Submitted</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {requests.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{r.driver.name}</p>
                  <p className="text-xs text-slate-400">{r.driver.phone ?? r.driverId.slice(0, 8)}</p>
                </td>
                <td className="max-w-md px-4 py-3">
                  <p className="truncate" title={r.description}>
                    {r.description}
                  </p>
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {new Date(r.createdAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-3">
                  <select
                    value={r.status}
                    onChange={(e) => void updateStatus(r.id, e.target.value)}
                    className={`rounded-lg border-0 px-2 py-1 text-xs font-semibold ${
                      statusStyles[r.status] ?? 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
            {requests.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                  No assistance requests found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
          <span>
            Page {page} of {totalPages} · {total} requests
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
