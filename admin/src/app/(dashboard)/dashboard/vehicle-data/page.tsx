'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';
import type { Configuration, Generation, Paged } from '@/lib/knowledge';
import { badgeCls, btnCls, btnGhostCls, inputCls } from '@/lib/knowledge';
import { useI18n } from '@/lib/i18n';

interface ModelOption {
  id: string;
  name: string;
  brand: { id: string; name: string };
}

const num = (v: string) => (v.trim() === '' ? undefined : Number(v));

export default function VehicleDataPage() {
  const api = useApi();
  const { t } = useI18n();
  const [tab, setTab] = useState<'generations' | 'configurations'>('generations');
  const [models, setModels] = useState<ModelOption[]>([]);
  const [modelFilter, setModelFilter] = useState('');
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [configurations, setConfigurations] = useState<Configuration[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // generation form
  const [genModelId, setGenModelId] = useState('');
  const [genName, setGenName] = useState('');
  const [genChassis, setGenChassis] = useState('');
  const [genYearStart, setGenYearStart] = useState('');
  const [genYearEnd, setGenYearEnd] = useState('');

  // configuration form
  const [cfgModelId, setCfgModelId] = useState('');
  const [cfgGenerationId, setCfgGenerationId] = useState('');
  const [cfgName, setCfgName] = useState('');
  const [cfgEngineType, setCfgEngineType] = useState('');
  const [cfgFuelType, setCfgFuelType] = useState('');
  const [cfgDisplacement, setCfgDisplacement] = useState('');
  const [cfgCylinders, setCfgCylinders] = useState('');
  const [cfgHorsepower, setCfgHorsepower] = useState('');
  const [cfgTransmission, setCfgTransmission] = useState('');
  const [cfgDrivetrain, setCfgDrivetrain] = useState('');
  const [cfgYearStart, setCfgYearStart] = useState('');
  const [cfgYearEnd, setCfgYearEnd] = useState('');

  const load = useCallback(async () => {
    try {
      const [m, g, c] = await Promise.all([
        api<Paged<ModelOption>>('admin/vehicles/models', { query: { pageSize: 100 } }),
        api<Paged<Generation>>('admin/vehicles/generations', {
          query: { pageSize: 100, modelId: modelFilter || undefined },
        }),
        api<Paged<Configuration>>('admin/vehicles/configurations', {
          query: { pageSize: 100, modelId: modelFilter || undefined },
        }),
      ]);
      setError(null);
      setModels(m.data);
      setGenerations(g.data);
      setConfigurations(c.data);
      setGenModelId((p) => p || m.data[0]?.id || '');
      setCfgModelId((p) => p || m.data[0]?.id || '');
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.failedToLoad'));
    }
  }, [api, modelFilter, t]);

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
      setError(e instanceof Error ? e.message : t('common.actionFailed'));
    }
  }

  const modelGenerations = generations.filter((g) => g.modelId === cfgModelId);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">{t('vehicleData.subtitle')}</p>
        <select
          value={modelFilter}
          onChange={(e) => setModelFilter(e.target.value)}
          className={inputCls}
        >
          <option value="">{t('vehicleData.allModels')}</option>
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.brand.name} {m.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4 flex gap-2">
        {(['generations', 'configurations'] as const).map((tabId) => (
          <button
            key={tabId}
            onClick={() => setTab(tabId)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === tabId ? 'bg-brand-500 text-ink' : 'bg-surface text-slate-700 shadow-sm'
            }`}
          >
            {tabId === 'generations' ? t('vehicleData.generations') : t('vehicleData.configurations')}
          </button>
        ))}
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      {tab === 'generations' && (
        <section className="mt-6">
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run(
                () =>
                  api('admin/vehicles/generations', {
                    method: 'POST',
                    body: {
                      modelId: genModelId,
                      name: genName,
                      chassisCode: genChassis || undefined,
                      yearStart: num(genYearStart),
                      yearEnd: num(genYearEnd),
                    },
                  }),
                t('vehicleData.generationCreated'),
              ).then(() => {
                setGenName('');
                setGenChassis('');
                setGenYearStart('');
                setGenYearEnd('');
              });
            }}
          >
            <select value={genModelId} onChange={(e) => setGenModelId(e.target.value)} className={inputCls} required>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.brand.name} {m.name}
                </option>
              ))}
            </select>
            <input value={genName} onChange={(e) => setGenName(e.target.value)} placeholder={t('vehicleData.generationName')} required className={`${inputCls} w-48`} />
            <input value={genChassis} onChange={(e) => setGenChassis(e.target.value)} placeholder={t('vehicleData.chassisCode')} className={`${inputCls} w-36`} />
            <input value={genYearStart} onChange={(e) => setGenYearStart(e.target.value)} placeholder={t('vehicleData.startYear')} className={`${inputCls} w-24`} />
            <input value={genYearEnd} onChange={(e) => setGenYearEnd(e.target.value)} placeholder={t('vehicleData.endYear')} className={`${inputCls} w-24`} />
            <button className={btnCls}>{t('vehicleData.addGeneration')}</button>
          </form>

          <div className="mt-4 overflow-x-auto card shadow-sm">
            <table className="w-full min-w-[720px] divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">{t('common.name')}</th>
                  <th className="px-4 py-3">{t('vehicles.model')}</th>
                  <th className="px-4 py-3">{t('vehicleData.chassis')}</th>
                  <th className="px-4 py-3">{t('vehicleData.years')}</th>
                  <th className="px-4 py-3">{t('vehicleData.configs')}</th>
                  <th className="px-4 py-3">{t('common.status')}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {generations.map((g) => (
                  <tr key={g.id}>
                    <td className="px-4 py-3 font-medium">{g.name}</td>
                    <td className="px-4 py-3 text-slate-600">{g.model.brand.name} {g.model.name}</td>
                    <td className="px-4 py-3 text-slate-600">{g.chassisCode ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {g.yearStart ?? '?'}–{g.yearEnd ?? '?'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{g.configurationCount}</td>
                    <td className="px-4 py-3">
                      <span className={badgeCls(g.isActive)}>{g.isActive ? t('common.active') : t('common.inactive')}</span>
                    </td>
                    <td className="space-x-2 px-4 py-3 text-right">
                      <button
                        onClick={() =>
                          void run(
                            () => api(`admin/vehicles/generations/${g.id}`, { method: 'PATCH', body: { isActive: !g.isActive } }),
                            g.isActive ? t('vehicleData.generationDeactivated') : t('vehicleData.generationActivated'),
                          )
                        }
                        className={btnGhostCls}
                      >
                        {g.isActive ? t('common.deactivate') : t('common.activate')}
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(t('vehicleData.deleteGenerationConfirm', { name: g.name }))) {
                            void run(() => api(`admin/vehicles/generations/${g.id}`, { method: 'DELETE' }), t('vehicleData.generationDeleted'));
                          }
                        }}
                        className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {generations.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-slate-500">{t('vehicleData.noGenerations')}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'configurations' && (
        <section className="mt-6">
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run(
                () =>
                  api('admin/vehicles/configurations', {
                    method: 'POST',
                    body: {
                      modelId: cfgModelId,
                      generationId: cfgGenerationId || undefined,
                      name: cfgName,
                      engineType: cfgEngineType || undefined,
                      fuelType: cfgFuelType || undefined,
                      displacementCc: num(cfgDisplacement),
                      cylinders: num(cfgCylinders),
                      horsepower: num(cfgHorsepower),
                      transmission: cfgTransmission || undefined,
                      drivetrain: cfgDrivetrain || undefined,
                      yearStart: num(cfgYearStart),
                      yearEnd: num(cfgYearEnd),
                    },
                  }),
                t('vehicleData.configurationCreated'),
              ).then(() => {
                setCfgName('');
                setCfgEngineType('');
                setCfgFuelType('');
                setCfgDisplacement('');
                setCfgCylinders('');
                setCfgHorsepower('');
                setCfgTransmission('');
                setCfgDrivetrain('');
                setCfgYearStart('');
                setCfgYearEnd('');
              });
            }}
          >
            <select value={cfgModelId} onChange={(e) => { setCfgModelId(e.target.value); setCfgGenerationId(''); }} className={inputCls} required>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.brand.name} {m.name}
                </option>
              ))}
            </select>
            <select value={cfgGenerationId} onChange={(e) => setCfgGenerationId(e.target.value)} className={inputCls}>
              <option value="">{t('vehicleData.noGeneration')}</option>
              {modelGenerations.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
            <input value={cfgName} onChange={(e) => setCfgName(e.target.value)} placeholder={t('vehicleData.configName')} required className={`${inputCls} w-48`} />
            <input value={cfgEngineType} onChange={(e) => setCfgEngineType(e.target.value)} placeholder={t('vehicleData.engineType')} className={`${inputCls} w-28`} />
            <input value={cfgFuelType} onChange={(e) => setCfgFuelType(e.target.value)} placeholder={t('vehicleData.fuel')} className={`${inputCls} w-24`} />
            <input value={cfgDisplacement} onChange={(e) => setCfgDisplacement(e.target.value)} placeholder="cc" className={`${inputCls} w-20`} />
            <input value={cfgCylinders} onChange={(e) => setCfgCylinders(e.target.value)} placeholder="Cyl" className={`${inputCls} w-16`} />
            <input value={cfgHorsepower} onChange={(e) => setCfgHorsepower(e.target.value)} placeholder="HP" className={`${inputCls} w-16`} />
            <input value={cfgTransmission} onChange={(e) => setCfgTransmission(e.target.value)} placeholder={t('vehicleData.transmission')} className={`${inputCls} w-28`} />
            <input value={cfgDrivetrain} onChange={(e) => setCfgDrivetrain(e.target.value)} placeholder={t('vehicleData.drivetrain')} className={`${inputCls} w-24`} />
            <input value={cfgYearStart} onChange={(e) => setCfgYearStart(e.target.value)} placeholder={t('vehicleData.start')} className={`${inputCls} w-20`} />
            <input value={cfgYearEnd} onChange={(e) => setCfgYearEnd(e.target.value)} placeholder={t('vehicleData.end')} className={`${inputCls} w-20`} />
            <button className={btnCls}>{t('vehicleData.addConfiguration')}</button>
          </form>

          <div className="mt-4 overflow-x-auto card shadow-sm">
            <table className="w-full min-w-[720px] divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">{t('common.name')}</th>
                  <th className="px-4 py-3">{t('vehicles.model')}</th>
                  <th className="px-4 py-3">{t('vehicleData.generation')}</th>
                  <th className="px-4 py-3">{t('vehicleData.engine')}</th>
                  <th className="px-4 py-3">{t('vehicleData.power')}</th>
                  <th className="px-4 py-3">{t('vehicleData.transmission')}</th>
                  <th className="px-4 py-3">{t('common.status')}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {configurations.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-medium">{c.name}</td>
                    <td className="px-4 py-3 text-slate-600">{c.model.brand.name} {c.model.name}</td>
                    <td className="px-4 py-3 text-slate-600">{c.generation?.name ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {[c.engineType, c.displacementCc ? `${c.displacementCc}cc` : null, c.cylinders ? `${c.cylinders}cyl` : null].filter(Boolean).join(' ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{c.horsepower ? `${c.horsepower} hp` : '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{c.transmission ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className={badgeCls(c.isActive)}>{c.isActive ? t('common.active') : t('common.inactive')}</span>
                    </td>
                    <td className="space-x-2 px-4 py-3 text-right">
                      <button
                        onClick={() =>
                          void run(
                            () => api(`admin/vehicles/configurations/${c.id}`, { method: 'PATCH', body: { isActive: !c.isActive } }),
                            c.isActive ? t('vehicleData.configurationDeactivated') : t('vehicleData.configurationActivated'),
                          )
                        }
                        className={btnGhostCls}
                      >
                        {c.isActive ? t('common.deactivate') : t('common.activate')}
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(t('vehicleData.deleteConfigurationConfirm', { name: c.name }))) {
                            void run(() => api(`admin/vehicles/configurations/${c.id}`, { method: 'DELETE' }), t('vehicleData.configurationDeleted'));
                          }
                        }}
                        className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {configurations.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-6 text-center text-slate-500">{t('vehicleData.noConfigurations')}</td>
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
