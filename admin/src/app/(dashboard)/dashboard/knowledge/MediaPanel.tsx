'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n';
import { localizedText } from '@/lib/record-label';
import { LangTabs, type ContentLang } from '@/components/lang-tabs';
import type { MediaAsset, Paged } from '@/lib/knowledge';
import { badgeCls, btnCls, btnGhostCls, inputCls } from '@/lib/knowledge';

const TYPES = ['IMAGE', 'DIAGRAM', 'VIDEO', 'AUDIO', 'DOCUMENT'] as const;

export default function MediaPanel() {
  const api = useApi();
  const { t, lang } = useI18n();
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [formLang, setFormLang] = useState<ContentLang>('en');

  const [type, setType] = useState<string>('IMAGE');
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [altText, setAltText] = useState('');
  const [source, setSource] = useState('');
  const [license, setLicense] = useState('');
  const [attribution, setAttribution] = useState('');
  const [ownerType, setOwnerType] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [amTitle, setAmTitle] = useState('');
  const [amDescription, setAmDescription] = useState('');
  const [amAltText, setAmAltText] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api<Paged<MediaAsset>>('admin/knowledge/media', {
        query: { pageSize: 100 },
      });
      setError(null);
      setMedia(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('knowledge.media.failedLoad'));
    }
  }, [api, t]);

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
    amTitle.trim() || amDescription.trim() || amAltText.trim()
      ? {
          am: {
            ...(amTitle.trim() ? { title: amTitle.trim() } : {}),
            ...(amDescription.trim() ? { description: amDescription.trim() } : {}),
            ...(amAltText.trim() ? { altText: amAltText.trim() } : {}),
          },
        }
      : undefined;

  return (
    <section>
      <form
        className="space-y-3 card p-5 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () =>
              api('admin/knowledge/media', {
                method: 'POST',
                body: {
                  type,
                  url,
                  title: title || undefined,
                  description: description || undefined,
                  altText: altText || undefined,
                  source: source || undefined,
                  license: license || undefined,
                  attribution: attribution || undefined,
                  ownerType: ownerType || undefined,
                  ownerId: ownerId || undefined,
                  ...(translations ? { translations } : {}),
                },
              }),
            t('knowledge.media.mediaAdded'),
          ).then(() => {
            setUrl('');
            setTitle('');
            setDescription('');
            setAltText('');
            setSource('');
            setLicense('');
            setAttribution('');
            setOwnerType('');
            setOwnerId('');
            setAmTitle('');
            setAmDescription('');
            setAmAltText('');
          });
        }}
      >
        <div className="flex items-center justify-between">
          <LangTabs value={formLang} onChange={setFormLang} />
        </div>

        {formLang === 'en' ? (
          <>
            <div className="grid gap-3 md:grid-cols-2">
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('common.title')} className={inputCls} />
              <input value={altText} onChange={(e) => setAltText(e.target.value)} placeholder={t('knowledge.media.altText')} className={inputCls} />
            </div>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('common.description')} className={`${inputCls} w-full`} />
          </>
        ) : (
          <>
            <div className="grid gap-3 md:grid-cols-2">
              <input value={amTitle} onChange={(e) => setAmTitle(e.target.value)} placeholder={`${t('knowledge.langTabs.amharic')} — ${t('common.title')}`} className={inputCls} dir="auto" />
              <input value={amAltText} onChange={(e) => setAmAltText(e.target.value)} placeholder={`${t('knowledge.langTabs.amharic')} — ${t('knowledge.media.altText')}`} className={inputCls} dir="auto" />
            </div>
            <input value={amDescription} onChange={(e) => setAmDescription(e.target.value)} placeholder={`${t('knowledge.langTabs.amharic')} — ${t('common.description')}`} className={`${inputCls} w-full`} dir="auto" />
          </>
        )}

        <div className="grid gap-3 md:grid-cols-3">
          <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls}>
            {TYPES.map((tp) => (
              <option key={tp} value={tp}>{tp}</option>
            ))}
          </select>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t('knowledge.media.externalUrl')} required className={`${inputCls} md:col-span-2`} />
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <input value={source} onChange={(e) => setSource(e.target.value)} placeholder={t('common.source')} className={inputCls} />
          <input value={license} onChange={(e) => setLicense(e.target.value)} placeholder={t('knowledge.media.licenseExample')} className={inputCls} />
          <input value={attribution} onChange={(e) => setAttribution(e.target.value)} placeholder={t('common.attribution')} className={inputCls} />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <input value={ownerType} onChange={(e) => setOwnerType(e.target.value)} placeholder={t('knowledge.media.ownerType')} className={inputCls} />
          <input value={ownerId} onChange={(e) => setOwnerId(e.target.value)} placeholder={t('knowledge.media.ownerId')} className={inputCls} />
        </div>
        <p className="text-xs text-slate-500">{t('knowledge.media.externalOnly')}</p>
        <button className={btnCls}>{t('knowledge.media.addMedia')}</button>
      </form>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      <div className="mt-4 overflow-x-auto card shadow-sm">
        <table className="w-full min-w-[640px] divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">{t('knowledge.media.type')}</th>
              <th className="px-4 py-3">{t('knowledge.media.titleOrUrl')}</th>
              <th className="px-4 py-3">{t('common.license')}</th>
              <th className="px-4 py-3">{t('knowledge.media.owner')}</th>
              <th className="px-4 py-3">{t('common.status')}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {media.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{m.type}</span>
                </td>
                <td className="max-w-xs px-4 py-3">
                  <p className="truncate font-medium">{localizedText(m.title, m.translations, lang, 'title') || m.url}</p>
                  <p className="truncate text-xs text-slate-400">{m.url}</p>
                </td>
                <td className="px-4 py-3 text-slate-600">{m.license ?? t('common.dash')}</td>
                <td className="px-4 py-3 text-slate-600">{m.ownerType ?? t('common.dash')}</td>
                <td className="px-4 py-3">
                  <span className={badgeCls(m.isActive)}>{m.isActive ? t('common.active') : t('common.inactive')}</span>
                </td>
                <td className="space-x-2 px-4 py-3 text-right">
                  <button
                    onClick={() =>
                      void run(
                        () => api(`admin/knowledge/media/${m.id}`, { method: 'PATCH', body: { isActive: !m.isActive } }),
                        m.isActive ? t('knowledge.media.mediaDeactivated') : t('knowledge.media.mediaActivated'),
                      )
                    }
                    className={btnGhostCls}
                  >
                    {m.isActive ? t('common.deactivate') : t('common.activate')}
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(t('knowledge.media.deleteMediaConfirm'))) {
                        void run(() => api(`admin/knowledge/media/${m.id}`, { method: 'DELETE' }), t('knowledge.media.mediaDeleted'));
                      }
                    }}
                    className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    {t('common.delete')}
                  </button>
                </td>
              </tr>
            ))}
            {media.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-500">{t('knowledge.media.noMedia')}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
