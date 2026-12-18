import type { Metadata, Viewport } from 'next';
import './globals.css';
import './extra.css';
import './ui.css';
import Providers from '@/components/Providers';
import Shell from '@/components/Shell';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = {
  title: BRAND.name, description: `${BRAND.name} — réseau social, reels, messages et TV en direct`,
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: BRAND.short, statusBarStyle: 'default' },
  icons: { icon: '/icon-192', apple: '/apple-touch-icon' },
  authors: [{ name: BRAND.author }], creator: BRAND.author, publisher: BRAND.name,
};
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#1c1830' }], width: 'device-width', initialScale: 1, viewportFit: 'cover' };

// Applique le thème choisi avant l'affichage (évite le flash clair/sombre)
const THEME = "try{var t=localStorage.getItem('omnix.theme');if(t)document.documentElement.dataset.theme=t}catch(e){}";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // lang="fr" par défaut ; src/lib/i18n.ts bascule le texte applicatif (pas cet attribut,
    // fixé au rendu serveur) selon la langue choisie — voir I18nProvider dans Providers.tsx
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body><Providers><Shell>{children}</Shell></Providers></body>
    </html>
  );
}
