'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApi } from '@/lib/client-api';
import { useI18n } from '@/lib/i18n';

interface AdminUser {
  id: string;
  name: string;
  email: string | null;
  isOwner: boolean;
  isActive: boolean;
  createdAt: string;
}

export default function AdminsManager({ currentUserId }: { currentUserId: string }) {
  const api = useApi();
  const { t } = useI18n();
  const router = useRouter();
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [transferEmail, setTransferEmail] = useState('');
  const [transferPassword, setTransferPassword] = useState('');
  const [transferConfirm, setTransferConfirm] = useState('');
  const [showTransfer, setShowTransfer] = useState(false);
  const [transferring, setTransferring] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api<AdminUser[]>('admin/users');
      setError(null);
      setAdmins(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('admins.failedLoad'));
    }
  }, [api, t]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  async function run(action: () => Promise<unknown>, okMessage: string) {
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(okMessage);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.actionFailed'));
    }
  }

  async function createAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError(t('admins.passwordsMismatch'));
      return;
    }
    await run(
      () =>
        api('admin/users', {
          method: 'POST',
          body: { name, email, password },
        }),
      t('admins.adminCreated'),
    );
    setName('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setShowForm(false);
  }

  async function setStatus(admin: AdminUser) {
    const activating = !admin.isActive;
    if (
      !activating &&
      !window.confirm(t('admins.deactivateConfirm', { name: admin.name }))
    ) {
      return;
    }
    await run(
      () =>
        api(`admin/users/${admin.id}/status`, {
          method: 'PATCH',
          body: { isActive: activating },
        }),
      activating ? t('admins.adminActivated') : t('admins.adminDeactivated'),
    );
  }

  async function transferOwnership(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setTransferring(true);
    try {
      await api('admin/transfer-ownership', {
        method: 'POST',
        body: {
          email: transferEmail,
          password: transferPassword,
          confirmation: transferConfirm,
        },
      });
      // Ownership moved: this account is now deactivated server-side.
      // Clear the session cookie and return to login.
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('admins.transferFailed'));
      setTransferring(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-500">{t('admins.subtitle')}</span>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-600"
        >
          {showForm ? t('admins.closeForm') : t('admins.newAdmin')}
        </button>
      </div>

      {showForm && (
        <form onSubmit={createAdmin} className="mt-4 space-y-3 card p-5 shadow-sm">
          <div className="grid gap-3 md:grid-cols-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('admins.fullName')}
              required
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('common.email')}
              required
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('admins.passwordMin')}
              required
              minLength={8}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t('admins.confirmPassword')}
              required
              minLength={8}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-600">
            {t('admins.createAdmin')}
          </button>
        </form>
      )}

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      <div className="mt-4 overflow-x-auto card shadow-sm">
        <table className="w-full min-w-[560px] divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">{t('common.name')}</th>
              <th className="px-4 py-3">{t('common.email')}</th>
              <th className="px-4 py-3">{t('common.status')}</th>
              <th className="px-4 py-3">{t('admins.created')}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {admins.map((admin) => (
              <tr key={admin.id}>
                <td className="px-4 py-3 font-medium text-slate-900">
                  {admin.name}
                  {admin.isOwner && (
                    <span className="ml-2 rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-700">
                      {t('shell.owner')}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-600">{admin.email ?? '—'}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      admin.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {admin.isActive ? t('common.active') : t('common.deactivated')}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-500">
                  {new Date(admin.createdAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-3 text-right">
                  {!admin.isOwner && admin.id !== currentUserId && (
                    <button
                      onClick={() => void setStatus(admin)}
                      className={`rounded-lg border px-3 py-1 text-xs font-medium ${
                        admin.isActive
                          ? 'border-red-200 text-red-600 hover:bg-red-50'
                          : 'border-green-200 text-green-700 hover:bg-green-50'
                      }`}
                    >
                      {admin.isActive ? t('common.deactivate') : t('common.activate')}
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {admins.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  {t('admins.noAdmins')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-6 card p-5 shadow-sm">
        <button
          onClick={() => setShowTransfer((v) => !v)}
          className="text-sm font-semibold text-slate-700 hover:text-slate-900"
        >
          {showTransfer ? t('admins.cancelTransfer') : t('admins.transferOwnership')}
        </button>

        {showTransfer && (
          <form onSubmit={transferOwnership} className="mt-4 space-y-3">
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {t('admins.transferWarning')}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <input
                type="email"
                value={transferEmail}
                onChange={(e) => setTransferEmail(e.target.value)}
                placeholder={t('admins.newOwnerEmail')}
                required
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="password"
                value={transferPassword}
                onChange={(e) => setTransferPassword(e.target.value)}
                placeholder={t('admins.currentPassword')}
                required
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              value={transferConfirm}
              onChange={(e) => setTransferConfirm(e.target.value)}
              placeholder={t('admins.transferConfirmPlaceholder')}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm md:w-72"
            />
            <button
              disabled={transferring || transferConfirm !== 'TRANSFER'}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-40"
            >
              {transferring ? t('admins.transferring') : t('admins.transferBtn')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
