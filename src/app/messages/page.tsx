'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Avatar from '@/components/Avatar';
import { ago, api, fullName, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Conversation } from '@/lib/types';

export default function Messages() {
  const { user } = useRequireAuth();
  const [items, setItems] = useState<Conversation[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!user) return;
    const go = () => api<any>(E.conversations).then((r) => setItems(list<Conversation>(r))).catch((e) => setErr(e.message));
    go(); const t = setInterval(go, 10000); return () => clearInterval(t);
  }, [user]);
  return (
    <>
      <h1>Messages</h1>
      {err && <p className="err muted">{err}</p>}
      {items === null && !err && <p className="muted">Chargement…</p>}
      {items?.length === 0 && <p className="muted">Aucune conversation.</p>}
      {items?.map((c) => {
        const o = c.otherUser ?? c.participants?.find((p) => p.id !== user?.id);
        const title = c.isGroup ? c.name || 'Groupe' : fullName(o);
        if (title.trim().toUpperCase() === 'OMNIX') return null;
        return (
          <Link key={c.id} href={`/messages/${c.id}`} className="card row">
            <Avatar user={c.isGroup ? { firstName: title, avatarUrl: c.photoUrl } : o} size={48} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>{title}</b>
              <small style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.lastMessage?.content || ''}</small>
            </div>
            <div style={{ textAlign: 'right' }}><small>{ago(c.lastMessage?.createdAt ?? c.updatedAt)}</small>{!!c.unreadCount && <b className="err">●&nbsp;{c.unreadCount}</b>}</div>
          </Link>
        );
      })}
    </>
  );
}
