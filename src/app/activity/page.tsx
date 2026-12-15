'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Avatar from '@/components/Avatar';
import { ago, api, fullName, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';

export default function Activity() {
  const { user } = useRequireAuth(); const [tab, setTab] = useState<'visitors' | 'activity'>('visitors');
  const [items, setItems] = useState<any[] | null>(null); const [err, setErr] = useState('');
  useEffect(() => {
    if (!user) return; setItems(null); setErr('');
    api<any>(tab === 'visitors' ? E.visitors : E.activity, { query: { page: 1, limit: 50 } }).then((r) => setItems(list<any>(r))).catch((e) => { setErr(e.message); setItems([]); });
  }, [user, tab]);
  if (!user) return null;
  return (<>
    <h1>Activité</h1>
    <div className="tabs"><button className={tab === 'visitors' ? 'on' : ''} onClick={() => setTab('visitors')}>Visiteurs du profil</button><button className={tab === 'activity' ? 'on' : ''} onClick={() => setTab('activity')}>Mon activité</button></div>
    {items === null && <p className="muted">Chargement…</p>}
    {items?.map((it, i) => {
      const u = it.user ?? it.visitor ?? it.actor ?? it.author;
      return (
        <Link key={it.id ?? i} href={u?.id ? `/profile/${u.id}` : '#'} className="card row">
          {u && <Avatar user={u} size={44} />}
          <div style={{ flex: 1 }}><b>{u ? fullName(u) : (it.type ?? 'Activité')}</b><small>{it.message ?? it.description ?? ''}</small></div>
          <small>{ago(it.createdAt ?? it.visitedAt)}</small>
        </Link>
      );
    })}
    {items?.length === 0 && <p className="muted">{err || 'Rien à afficher pour le moment.'}</p>}
  </>);
}
