'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';
import type { DatasetSource, ImportBatch, Paged } from '@/lib/knowledge';
import { badgeCls, btnCls, btnGhostCls, inputCls } from '@/lib/knowledge';
import { useI18n } from '@/lib/i18n';

const ENTITY_TYPES = [
  'vehicle-brands',
  'vehicle-models',
  'vehicle-generations',
  'vehicle-configurations',
  'systems',
  'components',
  'procedures',
  'problems',
  'guides',
  'media',
] as const;

const statusBadge = (s: ImportBatch['status']) =>
  s === 'IMPORTED'
    ? 'bg-green-100 text-green-700'
    : s === 'FAILED'
      ? 'bg-red-100 text-red-700'
      : 'bg-amber-100 text-amber-700';

export default function ImportsPage() {
  const api = useApi();
  const { t } = useI18n();
  const [batches, setBatches] = useState<ImportBatch[]>([]);
  const [sources, setSources] = useState<DatasetSource[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);

  const [entityType, setEntityType] = useState<string>('systems');
  const [mode, setMode] = useState<'csv' | 'json'>('csv');
  const [csv, setCsv] = useState('');
  const [recordsJson, setRecordsJson] = useState('');
  const [fileName, setFileName] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [license, setLicense] = useState('');
  const [attribution, setAttribution] = useState('');
  const [dryRun, setDryRun] = useState(true);
  const [updateExisting, setUpdateExisting] = useState(false);

  const [srcName, setSrcName] = useState('');
  const [srcLicense, setSrcLicense] = useState('');
  const [srcAttribution, setSrcAttribution] = useState('');
  const [srcUrl, setSrcUrl] = useState('');

  const load = useCallback(async () => {
    try {
      const [b, s] = await Promise.all([
        api<Paged<ImportBatch>>('admin/imports', { query: { pageSize: 50 } }),
        api<Paged<DatasetSource>>('admin/knowledge/dataset-sources', { query: { pageSize: 100 } }),
      ]);
      setError(null);
      setBatches(b.data);
      setSources(s.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.failedToLoad'));
    }
  }, [api, t]);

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

  async function submitImport(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      let records: Record<string, unknown>[] | undefined;
      if (mode === 'json') {
        records = JSON.parse(recordsJson) as Record<string, unknown>[];
        if (!Array.isArray(records)) throw new Error(t('imports.jsonArrayError'));
      }
      const batch = await api<ImportBatch>('admin/imports', {
        method: 'POST',
        body: {
          entityType,
          csv: mode === 'csv' ? csv : undefined,
          records,
          fileName: fileName || undefined,
          sourceId: sourceId || undefined,
          sourceName: sourceName || undefined,
          license: license || undefined,
          attribution: attribution || undefined,
          dryRun,
          updateExisting,
        },
      });
      setNotice(
        t('imports.importResult', {
          dryRun: dryRun ? t('imports.dryRunWord') : t('imports.finishedWord'),
          imported: batch.imported,
          skipped: batch.skipped,
          failed: batch.failed,
          status: batch.status,
        }),
      );
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('imports.importFailed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="text-sm text-slate-500">{t('imports.subtitle')}</p>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      <section className="mt-6 card p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">{t('imports.runImport')}</h2>
        <form onSubmit={submitImport} className="mt-4 space-y-3">
          <div className="grid gap-3 md:grid-cols-3">
            <select value={entityType} onChange={(e) => setEntityType(e.target.value)} className={inputCls}>
              {ENTITY_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <select value={mode} onChange={(e) => setMode(e.target.value as 'csv' | 'json')} className={inputCls}>
              <option value="csv">CSV</option>
              <option value="json">{t('imports.jsonRecords')}</option>
            </select>
            <input value={fileName} onChange={(e) => setFileName(e.target.value)} placeholder={t('imports.fileNameOptional')} className={inputCls} />
          </div>

          {mode === 'csv' ? (
            <textarea
              value={csv}
              onChange={(e) => setCsv(e.target.value)}
              placeholder={'name,slug,category\nEngine,engine-powertrain,Powertrain'}
              rows={8}
              required
              className={`${inputCls} w-full font-mono text-xs`}
            />
          ) : (
            <textarea
              value={recordsJson}
              onChange={(e) => setRecordsJson(e.target.value)}
              placeholder='[{"name":"Engine","slug":"engine-powertrain"}]'
              rows={8}
              required
              className={`${inputCls} w-full font-mono text-xs`}
            />
          )}

          <div className="grid gap-3 md:grid-cols-4">
            <select value={sourceId} onChange={(e) => setSourceId(e.target.value)} className={inputCls}>
              <option value="">{t('imports.noDatasetSource')}</option>
              {sources.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <input value={sourceName} onChange={(e) => setSourceName(e.target.value)} placeholder={t('imports.sourceName')} className={inputCls} />
            <input value={license} onChange={(e) => setLicense(e.target.value)} placeholder={t('common.license')} className={inputCls} />
            <input value={attribution} onChange={(e) => setAttribution(e.target.value)} placeholder={t('common.attribution')} className={inputCls} />
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={dryRun} onChange={(e) => setDryRun(e.target.checked)} />
              {t('imports.dryRun')}
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={updateExisting} onChange={(e) => setUpdateExisting(e.target.checked)} />
              {t('imports.updateExisting')}
            </label>
            <button disabled={busy} className={btnCls}>
              {busy ? t('imports.importing') : dryRun ? t('imports.validateImport') : t('imports.runImportBtn')}
            </button>
          </div>
          <p className="text-xs text-slate-500">{t('imports.importNote')}</p>
        </form>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-slate-900">{t('imports.history')}</h2>
        <div className="mt-3 overflow-x-auto card shadow-sm">
          <table className="w-full min-w-[640px] divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">{t('imports.date')}</th>
                <th className="px-4 py-3">{t('imports.entity')}</th>
                <th className="px-4 py-3">{t('imports.source')}</th>
                <th className="px-4 py-3">{t('common.status')}</th>
                <th className="px-4 py-3">{t('imports.imported')}</th>
                <th className="px-4 py-3">{t('imports.skipped')}</th>
                <th className="px-4 py-3">{t('imports.failed')}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.map((b) => (
                <Fragment key={b.id}>
                  <tr>
                    <td className="px-4 py-3 text-slate-600">{new Date(b.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-3 font-medium">{b.entityType}{b.dryRun ? ` ${t('imports.dryRunSuffix')}` : ''}</td>
                    <td className="px-4 py-3 text-slate-600">{b.sourceName ?? b.fileName ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusBadge(b.status)}`}>{b.status}</span>
                    </td>
                    <td className="px-4 py-3 text-green-700">{b.imported}</td>
                    <td className="px-4 py-3 text-slate-600">{b.skipped}</td>
                    <td className="px-4 py-3 text-red-600">{b.failed}</td>
                    <td className="px-4 py-3 text-right">
                      {b.errors && b.errors.length > 0 && (
                        <button onClick={() => setExpanded(expanded === b.id ? null : b.id)} className={btnGhostCls}>
                          {expanded === b.id ? t('imports.hide') : t('imports.errorsCount', { count: b.errors.length })}
                        </button>
                      )}
                    </td>
                  </tr>
                  {expanded === b.id && b.errors && (
                    <tr>
                      <td colSpan={8} className="bg-slate-50 px-4 py-3">
                        <ul className="space-y-1 text-xs text-red-700">
                          {b.errors.slice(0, 50).map((err, i) => (
                            <li key={i}>
                              {t('imports.rowLabel', { row: err.row })}
                              {err.field ? ` (${err.field})` : ''}: {err.message}
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {batches.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-slate-500">{t('imports.noImports')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-slate-900">{t('imports.datasetSources')}</h2>
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              () =>
                api('admin/knowledge/dataset-sources', {
                  method: 'POST',
                  body: {
                    name: srcName,
                    license: srcLicense || undefined,
                    attribution: srcAttribution || undefined,
                    url: srcUrl || undefined,
                  },
                }),
              t('imports.datasetSourceAdded'),
            ).then(() => {
              setSrcName('');
              setSrcLicense('');
              setSrcAttribution('');
              setSrcUrl('');
            });
          }}
        >
          <input value={srcName} onChange={(e) => setSrcName(e.target.value)} placeholder={t('imports.sourceName')} required className={`${inputCls} w-52`} />
          <input value={srcLicense} onChange={(e) => setSrcLicense(e.target.value)} placeholder={t('common.license')} className={`${inputCls} w-36`} />
          <input value={srcAttribution} onChange={(e) => setSrcAttribution(e.target.value)} placeholder={t('common.attribution')} className={`${inputCls} w-56`} />
          <input value={srcUrl} onChange={(e) => setSrcUrl(e.target.value)} placeholder="URL" className={`${inputCls} w-64`} />
          <button className={btnCls}>{t('imports.addSource')}</button>
        </form>
        <div className="mt-3 overflow-x-auto card shadow-sm">
          <table className="w-full min-w-[640px] divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">{t('common.name')}</th>
                <th className="px-4 py-3">{t('common.license')}</th>
                <th className="px-4 py-3">{t('common.attribution')}</th>
                <th className="px-4 py-3">{t('common.status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sources.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-medium">{s.name}</td>
                  <td className="px-4 py-3 text-slate-600">{s.license ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{s.attribution ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={badgeCls(s.isActive)}>{s.isActive ? t('common.active') : t('common.inactive')}</span>
                  </td>
                </tr>
              ))}
              {sources.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-slate-500">{t('imports.noSources')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
