import { getSession } from '@/lib/auth';
import AdminsManager from './AdminsManager';

export const dynamic = 'force-dynamic';

export default async function AdminsPage() {
  const user = await getSession();

  if (!user?.isOwner) {
    return (
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Admin Management</h1>
        <p className="mt-3 text-sm text-slate-600">
          This section is only available to the platform owner.
        </p>
      </div>
    );
  }

  return <AdminsManager currentUserId={user.id} />;
}
