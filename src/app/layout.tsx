import type { Metadata, Viewport } from 'next';
import './globals.css';
import './extra.css';
import Providers from '@/components/Providers';
import Nav from '@/components/Nav';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = {
  title: BRAND.name, description: `${BRAND.name} — réseau social, reels, messages et TV en direct`,
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: BRAND.short, statusBarStyle: 'default' },
  icons: { icon: '/icon-192', apple: '/apple-touch-icon' },
  authors: [{ name: BRAND.author }], creator: BRAND.author, publisher: BRAND.name,
};
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#242526' }], width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr"><body><Providers><Nav /><main>{children}</main></Providers></body></html>
  );
}
