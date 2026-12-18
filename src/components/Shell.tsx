'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, fullName, list } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Notif } from '@/lib/types';
import Avatar from './Avatar';
import Icon from './Icons';
import RightRail from './RightRail';

// Mobile : barre du bas (inchangée)
const tabs = [
  { href: '/', label: 'Accueil', icon: 'home' }, { href: '/reels', label: 'Reels', icon: 'reel' },
  { href: '/iptv', label: 'TV', icon: 'tv' }, { href: '/vod', label: 'VOD', icon: 'play' }, { href: '/messages', label: 'Messages', icon: 'chat' },
  { href: '/more', label: 'Menu', icon: 'menu' },
];
// Ordinateur : barre latérale gauche (Explorer retiré : le fil Accueil + En direct suffisent)
const SIDE = [
  { href: '/', label: 'Accueil', icon: 'home' },
  { href: '/reels', label: 'Reels', icon: 'reel' }, { href: '/iptv', label: 'TV', icon: 'tv' }, { href: '/vod', label: 'VOD', icon: 'play' },
  { href: '/music', label: 'Musique', icon: 'music' }, { href: '/news', label: 'Actualités', icon: 'news' },
  { href: '/market', label: 'Marketplace', icon: 'store' }, { href: '/communities', label: 'Communautés', icon: 'game' }, { href: '/files', label: 'Stockage', icon: 'folder' },
  { href: '/messages', label: 'Messages', icon: 'chat' }, { href: '/notifications', label: 'Notifications', icon: 'bell' },
  { href: '/ai', label: 'OMNIX AI', icon: 'spark' }, { href: '/admin', label: 'Super Admin', icon: 'shield' }, { href: '/create#story', label: 'Créer une story', icon: 'plus' }, { href: '/profile/me', label: 'Profil', icon: 'user' },
  { href: '/more', label: 'Menu', icon: 'menu' },
];
const PILLS = [
  { href: '/', label: 'Accueil', icon: 'home' },
  { href: '/reels', label: 'Reels', icon: 'reel' }, { href: '/messages', label: 'Messages', icon: 'chat' },
];
const refresh = () => window.dispatchEvent(new Event('omnix:refresh'));
const MENU = ['/more', '/settings', '/notifications', '/profile', '/create'];
const AUTH = ['/login', '/register', '/forgot'];

export default function Shell({ children }: { children: React.ReactNode }) {
  const p = usePathname(); const router = useRouter(); const { user, logout } = useAuth();
  const [unread, setUnread] = useState(0); const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [q, setQ] = useState(''); const [menu, setMenu] = useState(false); const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    setTheme(t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light');
  }, []);
  useEffect(() => {
    if (!user) return; let off = false;
    const run = () => api<any>(E.notifications, { query: { page: 1, limit: 50 } }).then((r) => { if (!off) setUnread(list<Notif>(r).filter((n) => !n.read).length); }).catch(() => {});
    run(); const t = setInterval(() => { if (document.visibilityState === 'visible') run(); }, 60000);
    return () => { off = true; clearInterval(t); };
  }, [user, p]);
  useEffect(() => {
    if (!menu) return;
    const f = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f);
  }, [menu]);
  useEffect(() => setMenu(false), [p]);

  const show = !AUTH.includes(p) && !!user;
  const reels = p === '/reels'; const rail = p === '/explore'; const pills = p === '/' || p === '/explore' || p === '/messages';
  const on = (h: string) => (h === '/' ? p === '/' : h === '/more' ? MENU.some((m) => p.startsWith(m)) : p.startsWith(h));
  const onSide = (h: string) => (h === '/' ? p === '/' : h === '/profile/me' ? p.startsWith('/profile') : h === '/more' ? p === '/more' || p.startsWith('/settings') : h.startsWith('/create') ? false : p.startsWith(h));
  const toggle = () => {
    const n = theme === 'dark' ? 'light' : 'dark'; setTheme(n); document.documentElement.dataset.theme = n;
    try { localStorage.setItem('omnix.theme', n); } catch {}
  };
  const search = (e: React.FormEvent) => {
    e.preventDefault(); const s = q.trim();
    router.push(s ? `/explore?q=${encodeURIComponent(s)}` : '/explore'); window.dispatchEvent(new CustomEvent('omnix:search', { detail: s }));
  };
  const home = (h: string) => { if (h === '/' && p === '/') refresh(); };

  return (
    <div className={show ? 'shell' + (rail ? ' has-rail' : '') + (reels ? ' is-reels' : '') + (p.startsWith('/admin') ? ' wide' : '') : 'plain'}>
      {show && (
        <header className={'top' + (reels ? ' hide-m' : '')}>
          <Link href="/" className="brand" aria-label="OMNIX" onClick={() => home('/')}><img src="/logo.svg" alt="OMNIX" /></Link>
          <div className="acts">
            <Link className="ibtn" href="/create" aria-label="Créer"><Icon n="plus" /></Link>
            <Link className="ibtn" href="/notifications" aria-label="Notifications"><Icon n="bell" /></Link>
            <Link href="/profile/me" aria-label="Mon profil"><Avatar user={user} size={40} /></Link>
          </div>
        </header>
      )}
      {show && (
        <aside className="side">
          <Link href="/" className="sbrand" aria-label="OMNIX" onClick={() => home('/')}><img src="/icon-192" alt="" /><span>OMNIX</span></Link>
          <nav className="snav">
            {SIDE.map((t) => (
              <Link key={t.href} href={t.href} className={onSide(t.href) ? 'on' : ''} onClick={() => home(t.href)}>
                <span className="ic">
                  {t.icon === 'plus' ? <span className="cir"><Icon n="plus" size={14} /></span> : <Icon n={t.icon} size={22} />}
                  {t.icon === 'bell' && unread > 0 && <i className="badge">{unread > 99 ? '99+' : unread}</i>}
                </span>
                {t.label}
              </Link>
            ))}
          </nav>
          <Link href="/more" className="plusbox">
            <b><Icon n="crown" size={16} /> OMNIX Plus</b>
            <small>Plus de fonctionnalités, plus d’avantages !</small>
            <span>Découvrir</span>
          </Link>
        </aside>
      )}
      {show && !reels && (
        <div className="dhead">
          <form className="dsearch" onSubmit={search} role="search">
            <Icon n="search" size={20} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher sur OMNIX…" aria-label="Rechercher" />
          </form>
          <div className="dacts">
            <button className="themeb" onClick={toggle} aria-label={theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'}><Icon n={theme === 'dark' ? 'moon' : 'sun'} size={22} /></button>
            <div className="acc" ref={box}>
              <button className="accb" onClick={() => setMenu((m) => !m)} aria-label="Mon compte" aria-expanded={menu}><Avatar user={user} size={34} /><Icon n="down" size={14} /></button>
              {menu && (
                <div className="pop">
                  <Link href="/profile/me"><Avatar user={user} size={26} /> {fullName(user)}</Link>
                  <Link href="/settings"><Icon n="gear" size={18} /> Paramètres</Link>
                  <button onClick={async () => { await logout(); router.replace('/login'); }}><Icon n="out" size={18} /> Se déconnecter</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <main>
        {show && pills && (
          <nav className="dtabs">
            {PILLS.map((t) => <Link key={t.href} href={t.href} className={on(t.href) ? 'on' : ''} onClick={() => home(t.href)}><Icon n={t.icon} size={18} />{t.label}</Link>)}
          </nav>
        )}
        {children}
      </main>
      {show && rail && <RightRail />}
      {show && (
        <nav className="bar">
          {tabs.map((t) => <Link key={t.href} href={t.href} className={on(t.href) ? 'on' : ''} onClick={() => home(t.href)}><Icon n={t.icon} /><span>{t.label}</span></Link>)}
        </nav>
      )}
    </div>
  );
}
