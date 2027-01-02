'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import Avatar from './Avatar';
import Icon from './Icons';

const tabs = [
  { href: '/', label: 'Accueil', icon: 'home' }, { href: '/reels', label: 'Reels', icon: 'reel' },
  { href: '/iptv', label: 'TV', icon: 'tv' }, { href: '/vod', label: 'VOD', icon: 'play' }, { href: '/messages', label: 'Messages', icon: 'chat' },
  { href: '/more', label: 'Menu', icon: 'menu' },
];
const refresh = () => window.dispatchEvent(new Event('omnix:refresh'));
const MENU = ['/more', '/settings', '/notifications', '/profile', '/create', '/saved', '/activity', '/support', '/certification'];

export default function Nav() {
  const p = usePathname(); const { user } = useAuth(); const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!user) return;
    const go = () => api<any>(E.unreadCount).then((r) => setUnread(Number(r?.count ?? r?.unread ?? r) || 0)).catch(() => {});
    go(); const t = setInterval(go, 30000); return () => clearInterval(t);
  }, [user, p]);
  if (['/login', '/register', '/forgot'].includes(p) || !user) return null;
  const on = (h: string) => (h === '/' ? p === '/' : h === '/more' ? MENU.some((m) => p.startsWith(m)) : p.startsWith(h));
  return (
    <>
      <header className={'top' + (p === '/reels' ? ' hide-m' : '')}>
        <Link href="/" className="brand" aria-label="OMNIX" onClick={() => p === '/' && refresh()}><img src="/logo.svg" alt="OMNIX" /></Link>
        <nav className="tabs2">
          {tabs.slice(0, 5).map((t) => <Link key={t.href} href={t.href} className={on(t.href) ? 'on' : ''} aria-label={t.label} onClick={() => t.href === '/' && p === '/' && refresh()}><Icon n={t.icon} size={26} />{t.href === '/messages' && unread > 0 && <b className="badge-n">{unread > 99 ? '99+' : unread}</b>}</Link>)}
        </nav>
        <div className="acts">
          <Link className="ibtn" href="/create" aria-label="Créer"><Icon n="plus" /></Link>
          <Link className="ibtn" href="/notifications" aria-label="Notifications"><Icon n="bell" /></Link>
          <Link href="/profile/me" aria-label="Mon profil"><Avatar user={user} size={40} /></Link>
        </div>
      </header>
      <nav className="bar">
        {tabs.map((t) => <Link key={t.href} href={t.href} className={on(t.href) ? 'on' : ''} onClick={() => t.href === '/' && p === '/' && refresh()}><Icon n={t.icon} /><span>{t.label}{t.href === '/messages' && unread > 0 && <b className="badge-n">{unread > 99 ? '99+' : unread}</b>}</span></Link>)}
      </nav>
    </>
  );
}
