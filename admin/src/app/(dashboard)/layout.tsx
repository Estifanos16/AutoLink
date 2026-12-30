import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import AppShell from '@/components/app-shell';
import { I18nProvider } from '@/lib/i18n';

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getSession();
  if (!user) redirect('/login');

  // The inner provider applies the account language preference (authoritative
  // for authenticated users) on top of the root provider's local persistence.
  return (
    <I18nProvider accountLang={user.preferredLanguage}>
      <AppShell user={user}>{children}</AppShell>
    </I18nProvider>
  );
}
