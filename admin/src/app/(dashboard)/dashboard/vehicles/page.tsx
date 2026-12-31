'use client';

import { useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n';

interface Brand {
  id: string;
  name: string;
  isActive: boolean;
}

interface Model {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  brandId: string;
  brand: { id: string; name: string };
}

interface Paged<T> {
  data: T[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export default function VehiclesPage() {
  const api = useApi();
  const { t } = useI18n();
  const [tab, setTab] = useState<'brands' | 'models'>('brands');
  const [brands, setBrands] = useState<Brand[]>([]);
  const [models, setModels] = useState<Model[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [brandName, setBrandName] = useState('');
  const [modelName, setModelName] = useState('');
  const [modelBrandId, setModelBrandId] = useState('');

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api<Paged<Brand>>('admin/vehicles/brands', { query: { pageSize: 100 } }),
      api<Paged<Model>>('admin/vehicles/models', { query: { pageSize: 100 } }),
    ])
      .then(([b, m]) => {
        if (cancelled) return;
        setError(null);
        setBrands(b.data);
        setModels(m.data);
        setModelBrandId((prev) => prev || b.data[0]?.id || '');
      })
      .catch((e) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : t('common.failedToLoad'));
      });
    return () => {
      cancelled = true;
    };
  }, [api, reloadKey, t]);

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

  return (
    <div>
      <p className="text-sm text-slate-500">{t('vehicles.subtitle')}</p>

      <div className="mt-4 flex gap-2">
        {(['brands', 'models'] as const).map((tabId) => (
          <button
            key={tabId}
            onClick={() => setTab(tabId)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === tabId ? 'bg-brand-500 text-ink' : 'bg-surface text-slate-700 shadow-sm'
            }`}
          >
            {tabId === 'brands' ? t('vehicles.brands') : t('vehicles.models')}
          </button>
        ))}
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      {tab === 'brands' && (
        <section className="mt-6">
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              void run(
                () => api('admin/brands', { method: 'POST', body: { name: brandName } }),
                t('vehicles.brandCreated'),
              ).then(() => setBrandName(''));
            }}
          >
            <input
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder={t('vehicles.newBrandName')}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-64"
            />
            <button className="w-full rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-600 sm:w-auto">
              Add brand
            </button>
          </form>

          <div className="mt-4 overflow-x-auto card shadow-sm">
            <table className="w-full min-w-[560px] divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">{t('common.name')}</th>
                  <th className="px-4 py-3">{t('common.status')}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {brands.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-medium">{b.name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          b.isActive ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {b.isActive ? t('common.active') : t('common.inactive')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() =>
                          void run(
                            () =>
                              api(`admin/brands/${b.id}`, {
                                method: 'PATCH',
                                body: { isActive: !b.isActive },
                              }),
                            b.isActive ? t('vehicles.brandDeactivated') : t('vehicles.brandActivated'),
                          )
                        }
                        className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {b.isActive ? t('common.deactivate') : t('common.activate')}
                      </button>
                    </td>
                  </tr>
                ))}
                {brands.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-6 text-center text-slate-500">
                      {t('vehicles.noBrands')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'models' && (
        <section className="mt-6">
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run(
                () =>
                  api('admin/models', {
                    method: 'POST',
                    body: { name: modelName, brandId: modelBrandId },
                  }),
                t('vehicles.modelCreated'),
              ).then(() => setModelName(''));
            }}
          >
            <select
              value={modelBrandId}
              onChange={(e) => setModelBrandId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-auto"
              required
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <input
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              placeholder={t('vehicles.newModelName')}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-56"
            />
            <button className="w-full rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-600 sm:w-auto">
              Add model
            </button>
          </form>

          <div className="mt-4 overflow-x-auto card shadow-sm">
            <table className="w-full min-w-[560px] divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">{t('vehicles.model')}</th>
                  <th className="px-4 py-3">{t('vehicles.brand')}</th>
                  <th className="px-4 py-3">{t('common.status')}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {models.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 font-medium">{m.name}</td>
                    <td className="px-4 py-3 text-slate-600">{m.brand.name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          m.isActive ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {m.isActive ? t('common.active') : t('common.inactive')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() =>
                          void run(
                            () =>
                              api(`admin/models/${m.id}`, {
                                method: 'PATCH',
                                body: { isActive: !m.isActive },
                              }),
                            m.isActive ? t('vehicles.modelDeactivated') : t('vehicles.modelActivated'),
                          )
                        }
                        className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {m.isActive ? t('common.deactivate') : t('common.activate')}
                      </button>
                    </td>
                  </tr>
                ))}
                {models.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                      {t('vehicles.noModels')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
