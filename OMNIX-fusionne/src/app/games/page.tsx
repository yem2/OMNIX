import type { Metadata } from 'next';
import GamesClient from './GamesClient';

export async function generateMetadata(): Promise<Metadata> {
  const title = 'Jeux — OMNIX';
  const description = 'Mini-jeux d’aventure, de mémoire et de stratégie à jouer dans OMNIX.';
  return { title, description, robots: { index: false, follow: false }, openGraph: { title, description, type: 'website', images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: title }] }, twitter: { card: 'summary_large_image', title, description, images: ['/opengraph-image'] } };
}

export default function GamesPage() { return <GamesClient />; }
