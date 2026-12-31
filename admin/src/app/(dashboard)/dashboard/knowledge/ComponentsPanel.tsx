'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n';
import { localizedText } from '@/lib/record-label';
import { LangTabs, type ContentLang } from '@/components/lang-tabs';
import type { Component, Paged, SystemEntry } from '@/lib/knowledge';
import { badgeCls, btnCls, btnGhostCls, inputCls } from '@/lib/knowledge';

export default function ComponentsPanel() {
  const api = useApi();
  const { t, lang } = useI18n();
  const [systems, setSystems] = useState<SystemEntry[]>([]);
  const [components, setComponents] = useState<Component[]>([]);
  const [systemFilter, setSystemFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [formLang, setFormLang] = useState<ContentLang>('en');

  const [systemId, setSystemId] = useState('');
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [amName, setAmName] = useState('');
  const [amPurpose, setAmPurpose] = useState('');
  const [amLocation, setAmLocation] = useState('');
  const [amDescription, setAmDescription] = useState('');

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
      setError(e instanceof Error ? e.message : t('knowledge.components.failedLoad'));
    }
  }, [api, systemFilter, t]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 200);
    return () => clearTimeout(timer);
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

  const translations =
    amName.trim() || amPurpose.trim() || amLocation.trim() || amDescription.trim()
      ? {
          am: {
            ...(amName.trim() ? { name: amName.trim() } : {}),
            ...(amPurpose.trim() ? { purpose: amPurpose.trim() } : {}),
            ...(amLocation.trim() ? { location: amLocation.trim() } : {}),
            ...(amDescription.trim() ? { description: amDescription.trim() } : {}),
          },
        }
      : undefined;

  return (
    <section>
      <form
        className="space-y-3 card p-4 shadow-sm"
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
                  ...(translations ? { translations } : {}),
                },
              }),
            t('knowledge.components.componentCreated'),
          ).then(() => {
            setName('');
            setPurpose('');
            setLocation('');
            setDescription('');
            setAmName('');
            setAmPurpose('');
            setAmLocation('');
            setAmDescription('');
          });
        }}
      >
        <div className="flex items-center gap-3">
          <LangTabs value={formLang} onChange={setFormLang} />
          <select value={systemId} onChange={(e) => setSystemId(e.target.value)} className={inputCls} required>
            {systems.map((s) => (
              <option key={s.id} value={s.id}>{localizedText(s.name, s.translations, lang, 'name')}</option>
            ))}
          </select>
        </div>

        {formLang === 'en' ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('knowledge.components.componentName')} required className={`${inputCls} w-48`} />
            <input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder={t('knowledge.components.purpose')} className={`${inputCls} w-56`} />
            <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder={t('knowledge.components.location')} className={`${inputCls} w-40`} />
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('knowledge.components.description')} className={`${inputCls} w-56`} />
          </div>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <input value={amName} onChange={(e) => setAmName(e.target.value)} placeholder={`${t('knowledge.langTabs.amharic')} — ${t('knowledge.components.componentName')}`} dir="auto" className={`${inputCls} w-48`} />
            <input value={amPurpose} onChange={(e) => setAmPurpose(e.target.value)} placeholder={`${t('knowledge.langTabs.amharic')} — ${t('knowledge.components.purpose')}`} dir="auto" className={`${inputCls} w-56`} />
            <input value={amLocation} onChange={(e) => setAmLocation(e.target.value)} placeholder={`${t('knowledge.langTabs.amharic')} — ${t('knowledge.components.location')}`} dir="auto" className={`${inputCls} w-40`} />
            <input value={amDescription} onChange={(e) => setAmDescription(e.target.value)} placeholder={`${t('knowledge.langTabs.amharic')} — ${t('knowledge.components.description')}`} dir="auto" className={`${inputCls} w-56`} />
          </div>
        )}
        <div>
          <button className={btnCls}>{t('knowledge.components.addComponent')}</button>
        </div>
      </form>

      <div className="mt-4 flex gap-2">
        <select value={systemFilter} onChange={(e) => setSystemFilter(e.target.value)} className={inputCls}>
          <option value="">{t('knowledge.components.allSystems')}</option>
          {systems.map((s) => (
            <option key={s.id} value={s.id}>{localizedText(s.name, s.translations, lang, 'name')}</option>
          ))}
        </select>
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      <div className="mt-4 overflow-x-auto card shadow-sm">
        <table className="w-full min-w-[720px] divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">{t('knowledge.components.componentName')}</th>
              <th className="px-4 py-3">{t('knowledge.components.system')}</th>
              <th className="px-4 py-3">{t('knowledge.components.purpose')}</th>
              <th className="px-4 py-3">{t('knowledge.components.location')}</th>
              <th className="px-4 py-3">{t('knowledge.components.refs')}</th>
              <th className="px-4 py-3">{t('common.status')}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {components.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-medium">{localizedText(c.name, c.translations, lang, 'name')}</td>
                <td className="px-4 py-3 text-slate-600">{c.system.name}</td>
                <td className="px-4 py-3 text-slate-600">{c.purpose ?? t('common.dash')}</td>
                <td className="px-4 py-3 text-slate-600">{c.location ?? t('common.dash')}</td>
                <td className="px-4 py-3 text-slate-600">{c.procedureCount + c.problemCount}</td>
                <td className="px-4 py-3">
                  <span className={badgeCls(c.isActive)}>{c.isActive ? t('common.active') : t('common.inactive')}</span>
                </td>
                <td className="space-x-2 px-4 py-3 text-right">
                  <button
                    onClick={() =>
                      void run(
                        () => api(`admin/knowledge/components/${c.id}`, { method: 'PATCH', body: { isActive: !c.isActive } }),
                        c.isActive ? t('knowledge.components.componentDeactivated') : t('knowledge.components.componentActivated'),
                      )
                    }
                    className={btnGhostCls}
                  >
                    {c.isActive ? t('common.deactivate') : t('common.activate')}
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(t('knowledge.components.deleteComponentConfirm', { name: c.name }))) {
                        void run(() => api(`admin/knowledge/components/${c.id}`, { method: 'DELETE' }), t('knowledge.components.componentDeleted'));
                      }
                    }}
                    className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    {t('common.delete')}
                  </button>
                </td>
              </tr>
            ))}
            {components.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-slate-500">{t('knowledge.components.noComponents')}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
