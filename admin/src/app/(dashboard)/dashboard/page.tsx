import { apiFetch, ApiError } from '@/lib/api';

interface Stats {
  drivers: number;
  admins: number;
  requestsByStatus: Record<string, number>;
  brands: { total: number; active: number };
  models: { total: number; active: number };
  guides: { total: number; published: number; drafts: number };
}

export const dynamic = 'force-dynamic';

function Card({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-xl bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-slate-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

export default async function OverviewPage() {
  let stats: Stats | null = null;
  let error: string | null = null;
  try {
    stats = await apiFetch<Stats>('/admin/stats');
  } catch (e) {
    error = e instanceof ApiError ? e.message : 'Failed to load statistics';
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Overview</h1>
      {error ? (
        <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : stats ? (
        <>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            <Card label="Drivers" value={stats.drivers} />
            <Card label="Open requests" value={stats.requestsByStatus.OPEN ?? 0} />
            <Card label="In progress" value={stats.requestsByStatus.IN_PROGRESS ?? 0} />
            <Card label="Resolved" value={stats.requestsByStatus.RESOLVED ?? 0} />
            <Card
              label="Brands"
              value={stats.brands.total}
              hint={`${stats.brands.active} active`}
            />
            <Card
              label="Models"
              value={stats.models.total}
              hint={`${stats.models.active} active`}
            />
            <Card
              label="Guides"
              value={stats.guides.total}
              hint={`${stats.guides.published} published · ${stats.guides.drafts} drafts`}
            />
            <Card label="Admins" value={stats.admins} />
          </div>

          <h2 className="mt-8 text-lg font-semibold text-slate-900">
            Assistance requests by status
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-5">
            {Object.entries(stats.requestsByStatus).map(([status, count]) => (
              <div
                key={status}
                className="rounded-xl bg-white p-4 text-center shadow-sm"
              >
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  {status.replace('_', ' ')}
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{count}</p>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
