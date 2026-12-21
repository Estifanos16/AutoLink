'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/lib/client-api';
import type { MediaAsset, Paged } from '@/lib/knowledge';
import { badgeCls, btnCls, btnGhostCls, inputCls } from '@/lib/knowledge';

const TYPES = ['IMAGE', 'DIAGRAM', 'VIDEO', 'AUDIO', 'DOCUMENT'] as const;

export default function MediaPanel() {
  const api = useApi();
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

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

  const load = useCallback(async () => {
    try {
      const res = await api<Paged<MediaAsset>>('admin/knowledge/media', {
        query: { pageSize: 100 },
      });
      setError(null);
      setMedia(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load media');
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
        className="space-y-3 rounded-xl bg-white p-5 shadow-sm"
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
                },
              }),
            'Media reference added',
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
          });
        }}
      >
        <div className="grid gap-3 md:grid-cols-3">
          <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls}>
            {TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="External media URL" required className={`${inputCls} md:col-span-2`} />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className={inputCls} />
          <input value={altText} onChange={(e) => setAltText(e.target.value)} placeholder="Alt text" className={inputCls} />
        </div>
        <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className={`${inputCls} w-full`} />
        <div className="grid gap-3 md:grid-cols-3">
          <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source" className={inputCls} />
          <input value={license} onChange={(e) => setLicense(e.target.value)} placeholder="License (e.g. CC-BY-4.0)" className={inputCls} />
          <input value={attribution} onChange={(e) => setAttribution(e.target.value)} placeholder="Attribution" className={inputCls} />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <input value={ownerType} onChange={(e) => setOwnerType(e.target.value)} placeholder="Owner type (e.g. VehicleModel)" className={inputCls} />
          <input value={ownerId} onChange={(e) => setOwnerId(e.target.value)} placeholder="Owner ID (UUID)" className={inputCls} />
        </div>
        <p className="text-xs text-slate-500">
          Only external URLs are stored — no files are uploaded. Record the license and attribution for every asset.
        </p>
        <button className={btnCls}>Add media reference</button>
      </form>

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      <div className="mt-4 overflow-hidden rounded-xl bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Title / URL</th>
              <th className="px-4 py-3">License</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Status</th>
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
                  <p className="truncate font-medium">{m.title ?? m.url}</p>
                  <p className="truncate text-xs text-slate-400">{m.url}</p>
                </td>
                <td className="px-4 py-3 text-slate-600">{m.license ?? '—'}</td>
                <td className="px-4 py-3 text-slate-600">{m.ownerType ?? '—'}</td>
                <td className="px-4 py-3">
                  <span className={badgeCls(m.isActive)}>{m.isActive ? 'Active' : 'Inactive'}</span>
                </td>
                <td className="space-x-2 px-4 py-3 text-right">
                  <button
                    onClick={() =>
                      void run(
                        () => api(`admin/knowledge/media/${m.id}`, { method: 'PATCH', body: { isActive: !m.isActive } }),
                        `Media ${m.isActive ? 'deactivated' : 'activated'}`,
                      )
                    }
                    className={btnGhostCls}
                  >
                    {m.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm('Delete this media reference?')) {
                        void run(() => api(`admin/knowledge/media/${m.id}`, { method: 'DELETE' }), 'Media deleted');
                      }
                    }}
                    className="rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {media.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-500">No media references yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
