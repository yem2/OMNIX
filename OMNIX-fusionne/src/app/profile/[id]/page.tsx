import type { Metadata } from 'next';
import ProfileClient from './ProfileClient';
import { getPublicProfile } from '@/lib/public-profile';

const personName = (profile: Awaited<ReturnType<typeof getPublicProfile>>) => [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || (profile?.username ? `@${profile.username}` : 'Profil OMNIX');

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const profile = await getPublicProfile(id);
  const title = `${personName(profile)} — OMNIX`;
  const description = profile?.bio || `Découvrez le profil public de ${personName(profile)} sur OMNIX.`;
  return {
    title,
    description,
    robots: id === 'me' || !profile ? { index: false, follow: false } : { index: true, follow: true },
    alternates: id === 'me' ? undefined : { canonical: `/profile/${encodeURIComponent(id)}` },
    openGraph: { type: 'profile', title, description, url: `/profile/${encodeURIComponent(id)}`, siteName: 'OMNIX', images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: title }] },
    twitter: { card: 'summary_large_image', title, description, images: ['/opengraph-image'] },
  };
}

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getPublicProfile(id);
  return <ProfileClient initialProfile={profile} />;
}
