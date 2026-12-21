'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApi } from '@/lib/client-api';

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
      setError(e instanceof Error ? e.message : 'Failed to load admins');
    }
  }, [api]);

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
      setError(e instanceof Error ? e.message : 'Action failed');
    }
  }

  async function createAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    await run(
      () =>
        api('admin/users', {
          method: 'POST',
          body: { name, email, password },
        }),
      'Admin account created',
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
      !window.confirm(`Deactivate "${admin.name}"? They will no longer be able to sign in.`)
    ) {
      return;
    }
    await run(
      () =>
        api(`admin/users/${admin.id}/status`, {
          method: 'PATCH',
          body: { isActive: activating },
        }),
      activating ? 'Admin activated' : 'Admin deactivated',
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
      setError(err instanceof Error ? err.message : 'Transfer failed');
      setTransferring(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Admin Management</h1>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          {showForm ? 'Close form' : 'New admin'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={createAdmin} className="mt-4 space-y-3 rounded-xl bg-white p-5 shadow-sm">
          <div className="grid gap-3 md:grid-cols-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              required
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              required
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 8 characters)"
              required
              minLength={8}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm password"
              required
              minLength={8}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
            Create admin
          </button>
        </form>
      )}

      {error && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-green-50 px-4 py-2 text-sm text-green-700">{notice}</p>}

      <div className="mt-4 overflow-hidden rounded-xl bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Created</th>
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
                      Owner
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
                    {admin.isActive ? 'Active' : 'Deactivated'}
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
                      {admin.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {admins.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  No admin accounts found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-6 rounded-xl bg-white p-5 shadow-sm">
        <button
          onClick={() => setShowTransfer((v) => !v)}
          className="text-sm font-semibold text-slate-700 hover:text-slate-900"
        >
          {showTransfer ? 'Cancel ownership transfer' : 'Transfer ownership…'}
        </button>

        {showTransfer && (
          <form onSubmit={transferOwnership} className="mt-4 space-y-3">
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Transferring ownership makes the selected admin the new platform Owner.
              Your current Owner account will be <strong>deactivated immediately</strong> and
              you will be signed out. This cannot be undone by you — only the new Owner can
              manage accounts afterwards.
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <input
                type="email"
                value={transferEmail}
                onChange={(e) => setTransferEmail(e.target.value)}
                placeholder="New owner's email"
                required
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="password"
                value={transferPassword}
                onChange={(e) => setTransferPassword(e.target.value)}
                placeholder="Your current password"
                required
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              value={transferConfirm}
              onChange={(e) => setTransferConfirm(e.target.value)}
              placeholder='Type TRANSFER to confirm'
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm md:w-72"
            />
            <button
              disabled={transferring || transferConfirm !== 'TRANSFER'}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-40"
            >
              {transferring ? 'Transferring…' : 'Transfer ownership'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
