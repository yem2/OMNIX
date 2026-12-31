import type { Metadata } from 'next';
import TagClient from './TagClient';

export async function generateMetadata({ params }: { params: Promise<{ tag: string }> }): Promise<Metadata> {
  const { tag } = await params;
  const value = decodeURIComponent(tag).replace(/[<>]/g, '').slice(0, 80);
  const title = `#${value} — OMNIX`;
  const description = `Publications et discussions autour de #${value} sur OMNIX.`;
  return { title, description, robots: { index: false, follow: false }, alternates: { canonical: `/tag/${encodeURIComponent(value)}` }, openGraph: { title, description, type: 'website', images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: title }] }, twitter: { card: 'summary_large_image', title, description, images: ['/opengraph-image'] } };
}

export default function TagPage() { return <TagClient />; }
