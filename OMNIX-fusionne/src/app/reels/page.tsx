import type { Metadata } from 'next';
import ReelsClient from './ReelsClient';

export async function generateMetadata(): Promise<Metadata> {
  const title = 'Reels — OMNIX';
  const description = 'Des vidéos courtes, des découvertes et des actualités à regarder sur OMNIX.';
  return { title, description, robots: { index: false, follow: false }, openGraph: { title, description: 'Vidéos et découvertes à regarder dans OMNIX.', type: 'website', images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Reels OMNIX' }] }, twitter: { card: 'summary_large_image', title, description, images: ['/opengraph-image'] } };
}

export default function ReelsPage() {
  return <><h1 className="sr-only">Reels OMNIX</h1><ReelsClient /></>;
}
