import type { Metadata } from 'next';
import './globals.css';
import { themeInitScript } from '@/lib/theme';
import { I18nProvider } from '@/lib/i18n';

export const metadata: Metadata = {
  title: 'AutoLink Admin',
  description: 'AutoLink administration dashboard',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
