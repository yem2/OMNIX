import type { Metadata, Viewport } from 'next';
import './globals.css';
import './extra.css';
import './ui.css';
import './a11y.css';
import './responsive.css';
import Providers from '@/components/Providers';
import Shell from '@/components/Shell';
import { BRAND } from '@/lib/brand';
import { SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: { default: `${BRAND.name} — votre univers numérique`, template: `%s | ${BRAND.name}` },
  description: `${BRAND.name} — réseau social, actualités, reels, messages et divertissement.`,
  openGraph: { type: 'website', siteName: BRAND.name, title: `${BRAND.name} — votre univers numérique`, description: 'Actualités, vidéos et communautés du Cameroun et du monde.', images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'OMNIX — votre univers numérique' }] },
  twitter: { card: 'summary_large_image', title: `${BRAND.name} — votre univers numérique`, description: 'Actualités, vidéos et communautés du Cameroun et du monde.', images: ['/opengraph-image'] },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: BRAND.short, statusBarStyle: 'default' },
  icons: { icon: '/icon-192', apple: '/apple-touch-icon' },
};
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#1c1830' }], width: 'device-width', initialScale: 1, viewportFit: 'cover' };

// Applique le thème choisi avant l'affichage (évite le flash clair/sombre)
const THEME = "try{var d=document.documentElement,t=localStorage.getItem('omnix.theme');if(t)d.dataset.theme=t;['contrast','motion','textScale'].forEach(function(k){var v=localStorage.getItem('omnix.a11y.'+k);if(v)d.dataset[k]=v})}catch(e){}";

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
