import type { Metadata } from 'next';
import NewsClient from './NewsClient';

export async function generateMetadata(): Promise<Metadata> {
  const title = 'Actualités — OMNIX';
  const description = 'Actualités du Cameroun, d’Afrique et du monde, avec des sources clairement identifiées.';
  return { title, description, alternates: { canonical: '/news' }, openGraph: { title, description: 'Actualités du Cameroun, d’Afrique et du monde, avec leurs sources.', type: 'website', url: '/news', images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Actualités OMNIX' }] }, twitter: { card: 'summary_large_image', title, description: 'Actualités du Cameroun, d’Afrique et du monde.', images: ['/opengraph-image'] }, robots: { index: false, follow: true } };
}

export default function NewsPage() { return <NewsClient />; }
