'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icons';
import { fullName } from '@/lib/api';
import { useAuth, useRequireAuth } from '@/lib/auth';
import { BRAND } from '@/lib/brand';

const L = [['/profile/me', 'user', 'Mon profil'], ['/notifications', 'bell', 'Notifications'], ['/saved', 'bookmark', 'Enregistrés et aimés'], ['/activity', 'eye', 'Activité et visiteurs'], ['/iptv', 'tv', 'TV en direct'], ['/messages', 'chat', 'Messages'], ['/certification', 'crown', 'Certification'], ['/support', 'help', 'Support'], ['/settings', 'gear', 'Paramètres']];

export default function More() {
  const { user } = useRequireAuth(); const { logout } = useAuth(); const router = useRouter();
  if (!user) return null;
  return (
    <>
      <Link href="/profile/me" className="card row"><Avatar user={user} size={52} /><div><b>{fullName(user)}</b><small>Voir mon profil</small></div></Link>
      <section className="card menu">
        {[...L, ...(['superadmin', 'admin'].includes(String(user.role || '').toLowerCase()) ? [['/admin', 'chat', 'Assistant admin']] : [])].map(([h, i, t]) => <Link key={h} href={h} className="row"><span className="mi"><Icon n={i} size={20} /></span><b>{t}</b><Icon n="chevron" size={18} /></Link>)}
        <button className="row" onClick={async () => { await logout(); router.replace('/login'); }}><span className="mi"><Icon n="out" size={20} /></span><b>Se déconnecter</b></button>
      </section>
      <p className="foot">{BRAND.name}<br />Auteur : {BRAND.author}</p>
    </>
  );
}
