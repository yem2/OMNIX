import type { Metadata } from 'next';
import HomeClient from './HomeClient';

export async function generateMetadata(): Promise<Metadata> {
  const title = 'OMNIX — votre univers numérique';
  const description = 'Découvrez OMNIX : actualités du Cameroun et du monde, vidéos, communautés et divertissement.';
  return {
    title, description, alternates: { canonical: '/' },
    openGraph: { title, description, type: 'website', url: '/', siteName: 'OMNIX', images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: title }] },
    twitter: { card: 'summary_large_image', title, description, images: ['/opengraph-image'] },
  };
}

export default function HomePage() {
  return <><header className="home-ssr-intro"><h1>OMNIX</h1><p>Actualités, vidéos et communautés du Cameroun et du monde.</p></header><HomeClient /></>;
}
