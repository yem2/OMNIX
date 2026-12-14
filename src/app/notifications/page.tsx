'use client';
import { useEffect, useState } from 'react';
import Avatar from '@/components/Avatar';
import { ago, api, fullName, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Notif } from '@/lib/types';

export default function Notifications() {
  const { user } = useRequireAuth(); const [items, setItems] = useState<Notif[] | null>(null); const [err, setErr] = useState('');
  useEffect(() => { if (user) api<any>(E.notifications, { query: { page: 1, limit: 30 } }).then((r) => setItems(list<Notif>(r))).catch((e) => setErr(e.message)); }, [user]);
  const readAll = async () => { try { await api(E.readAll, { method: 'PATCH' }); setItems((i) => i?.map((n) => ({ ...n, read: true })) ?? i); } catch {} };
  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}><h1>Notifications</h1><button className="btn ghost" onClick={readAll}>Tout lu</button></div>
      {err && <p className="err muted">{err}</p>}
      {items?.length === 0 && <p className="muted">Rien pour le moment.</p>}
      {items?.map((n) => (
        <div key={n.id} className="card row" style={{ opacity: n.read ? 0.65 : 1 }}>
          <Avatar user={n.actor} />
          <div><b>{fullName(n.actor)}</b> {n.message || n.type}<small>{ago(n.createdAt)}</small></div>
        </div>
      ))}
    </>
  );
}
