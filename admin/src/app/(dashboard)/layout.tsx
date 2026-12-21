import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import LogoutButton from './LogoutButton';

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getSession();
  if (!user) redirect('/login');

  const navItems = [
    { href: '/dashboard', label: 'Overview' },
    { href: '/dashboard/vehicles', label: 'Vehicles' },
    { href: '/dashboard/vehicle-data', label: 'Vehicle Data' },
    { href: '/dashboard/knowledge', label: 'Knowledge' },
    { href: '/dashboard/guides', label: 'Guides' },
    { href: '/dashboard/imports', label: 'Imports' },
    { href: '/dashboard/assistance', label: 'Assistance' },
    ...(user.isOwner
      ? [{ href: '/dashboard/admins', label: 'Admin Management' }]
      : []),
  ];

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-56 flex-col border-r border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <span className="text-lg font-bold text-slate-900">AutoLink</span>
          <p className="text-xs text-slate-500">Admin Console</p>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-200 px-5 py-4">
          <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
          <p className="text-xs text-slate-500">{user.email ?? user.phone}</p>
          <div className="mt-2">
            <LogoutButton />
          </div>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto p-6 lg:p-8">{children}</main>
    </div>
  );
}
