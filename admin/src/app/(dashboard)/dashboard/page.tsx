'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n';

interface Stats {
  drivers: number;
  admins: number;
  requestsByStatus: Record<string, number>;
  brands: { total: number; active: number };
  models: { total: number; active: number };
  guides: { total: number; published: number; drafts: number };
}

type IconName = 'users' | 'requests' | 'progress' | 'resolved' | 'brands' | 'models' | 'guides' | 'admins' | 'knowledge' | 'imports';

const ICONS: Record<IconName, React.ReactNode> = {
  users: (
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
  ),
  requests: (
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  ),
  progress: (
    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
  ),
  resolved: (
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3" />
  ),
  brands: (
    <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2M9 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM19 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0z" />
  ),
  models: (
    <path d="M12 8c-2.8 0-5 1.79-5 4v1H6a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2h-1v-1c0-2.21-2.2-4-5-4zM12 8V4M8 4h8" />
  ),
  guides: (
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8" />
  ),
  admins: (
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  ),
  knowledge: (
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  ),
  imports: (
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
  ),
};

function StatIcon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ?? 'h-5 w-5'}
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

function Card({
  label,
  value,
  hint,
  icon,
  iconCls,
}: {
  label: string;
  value: number;
  hint?: string;
  icon: IconName;
  iconCls: string;
}) {
  return (
    <div className="card flex h-full items-start gap-4 p-5">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconCls}`}>
        <StatIcon name={icon} className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">{value}</p>
        {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      </div>
    </div>
  );
}

const STATUS_KEYS: Record<string, string> = {
  OPEN: 'overview.statusOpen',
  IN_PROGRESS: 'overview.statusInProgress',
  RESOLVED: 'overview.statusResolved',
  CLOSED: 'overview.statusClosed',
  CANCELLED: 'overview.statusCancelled',
};

export default function OverviewPage() {
  const api = useApi();
  const { t } = useI18n();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api<Stats>('admin/stats')
      .then((res) => {
        if (!cancelled) setStats(res);
      })
      .catch((e) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : t('overview.failedStats'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per mount
  }, [api]);

  const quickActions = [
    { href: '/dashboard/vehicles', label: t('overview.qaVehicles'), desc: t('overview.qaVehiclesDesc'), icon: 'brands' as IconName, cls: 'bg-brand-500/15 text-brand-600' },
    { href: '/dashboard/knowledge', label: t('overview.qaKnowledge'), desc: t('overview.qaKnowledgeDesc'), icon: 'knowledge' as IconName, cls: 'bg-blue-100 text-blue-700' },
    { href: '/dashboard/guides', label: t('overview.qaGuides'), desc: t('overview.qaGuidesDesc'), icon: 'guides' as IconName, cls: 'bg-purple-100 text-purple-700' },
    { href: '/dashboard/imports', label: t('overview.qaImports'), desc: t('overview.qaImportsDesc'), icon: 'imports' as IconName, cls: 'bg-amber-100 text-amber-700' },
  ];

  return (
    <div>
      <p className="text-sm text-slate-500">{t('overview.welcome')}</p>

      {error ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      ) : stats ? (
        <>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card label={t('overview.drivers')} value={stats.drivers} icon="users" iconCls="bg-blue-100 text-blue-700" />
            <Card label={t('overview.openRequests')} value={stats.requestsByStatus.OPEN ?? 0} icon="requests" iconCls="bg-amber-100 text-amber-700" />
            <Card label={t('overview.inProgress')} value={stats.requestsByStatus.IN_PROGRESS ?? 0} icon="progress" iconCls="bg-orange-100 text-orange-700" />
            <Card label={t('overview.resolved')} value={stats.requestsByStatus.RESOLVED ?? 0} icon="resolved" iconCls="bg-green-100 text-green-700" />
            <Card
              label={t('overview.brands')}
              value={stats.brands.total}
              hint={t('overview.activeHint', { count: stats.brands.active })}
              icon="brands"
              iconCls="bg-brand-500/15 text-brand-600"
            />
            <Card
              label={t('overview.models')}
              value={stats.models.total}
              hint={t('overview.activeHint', { count: stats.models.active })}
              icon="models"
              iconCls="bg-slate-100 text-slate-600"
            />
            <Card
              label={t('overview.guides')}
              value={stats.guides.total}
              hint={t('overview.guidesHint', {
                published: stats.guides.published,
                drafts: stats.guides.drafts,
              })}
              icon="guides"
              iconCls="bg-purple-100 text-purple-700"
            />
            <Card label={t('overview.admins')} value={stats.admins} icon="admins" iconCls="bg-teal-100 text-teal-700" />
          </div>

          <h2 className="mt-8 text-base font-semibold text-slate-900">{t('overview.quickActions')}</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {quickActions.map((a) => (
              <Link
                key={a.href}
                href={a.href}
                className="card flex h-full items-center gap-3 p-4 transition-colors hover:border-brand-500/50"
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${a.cls}`}>
                  <StatIcon name={a.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-slate-900">{a.label}</span>
                  <span className="block truncate text-xs text-slate-500">{a.desc}</span>
                </span>
              </Link>
            ))}
          </div>

          <h2 className="mt-8 text-base font-semibold text-slate-900">
            {t('overview.requestsByStatus')}
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {Object.entries(stats.requestsByStatus).map(([status, count]) => (
              <div key={status} className="card p-4 text-center">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  {STATUS_KEYS[status] ? t(STATUS_KEYS[status]) : status.replace('_', ' ')}
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{count}</p>
              </div>
            ))}
          </div>
        </>
      ) : loading ? (
        <p className="mt-6 text-sm text-slate-500">{t('common.loading')}</p>
      ) : null}
    </div>
  );
}
