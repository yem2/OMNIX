import type { Viewport } from 'next';
import './globals.css';
import './extra.css';
import { AuthProvider } from '@/lib/auth';

export const metadata = {
  title: { default: 'OMNIX', template: '%s | OMNIX' },
  description: 'OMNIX — réseau social, messages et divertissement en direct.',
  applicationName: 'OMNIX',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'OMNIX' },
  robots: { index: true, follow: true },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="fr"><body><AuthProvider><main>{children}</main></AuthProvider></body></html>;
}
