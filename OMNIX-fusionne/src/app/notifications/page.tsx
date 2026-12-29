'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Avatar from '@/components/Avatar';
import { ago, api, fullName, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Notif } from '@/lib/types';

export default function Notifications() {
  const { user } = useRequireAuth();
  const [items, setItems] = useState<Notif[] | null>(null);
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (nextPage = 1) => {
    if (!user || busy) return;
    setBusy(true); setErr('');
    try {
      const response = await api<any>(E.notifications, { query: { page: nextPage, limit: 30 } });
      const batch = list<Notif>(response);
      setItems((current) => nextPage === 1 ? batch : [...(current ?? []), ...batch.filter((n) => !(current ?? []).some((old) => old.id === n.id))]);
      setPage(nextPage);
      setMore(Boolean(response?.hasMore ?? response?.nextPage ?? batch.length === 30));
    } catch (error: any) { setErr(error.message || 'Impossible de charger les notifications.'); }
    finally { setBusy(false); }
  }, [user, busy]);

  useEffect(() => { if (user) void load(1); }, [user]);
  const visible = useMemo(() => (items ?? []).filter((item) => filter === 'all' || !item.read), [items, filter]);
  const markOneRead = async (item: Notif) => {
    if (item.read) return;
    try { await api(E.notifRead(item.id), { method: 'PATCH' }); setItems((all) => all?.map((n) => n.id === item.id ? { ...n, read: true } : n) ?? all); }
    catch (error: any) { setErr(error.message || 'Impossible de mettre à jour cette notification.'); }
  };
  const readAll = async () => {
    try { await api(E.readAll, { method: 'PATCH' }); setItems((all) => all?.map((n) => ({ ...n, read: true })) ?? all); }
    catch (error: any) { setErr(error.message || 'Impossible de tout marquer comme lu.'); }
  };

  if (!user) return null;
  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Notifications</h1>
        <button className="btn ghost" disabled={!(items ?? []).some((n) => !n.read)} onClick={readAll}>Tout marquer comme lu</button>
      </div>
      <div className="tabs" role="tablist" aria-label="Filtrer les notifications">
        <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>Toutes <small>{items?.length ?? '…'}</small></button>
        <button className={filter === 'unread' ? 'on' : ''} onClick={() => setFilter('unread')}>Non lues <small>{items?.filter((n) => !n.read).length ?? '…'}</small></button>
      </div>
      {err && <p className="err muted" role="status">{err}</p>}
      {items === null && <p className="muted">Chargement des notifications…</p>}
      {items !== null && visible.length === 0 && <p className="muted">{filter === 'unread' ? 'Tout est à jour : aucune notification non lue.' : 'Rien pour le moment.'}</p>}
      <div style={{ display: 'grid', gap: 8 }}>
        {visible.map((n) => {
          const href = n.postId ? `/explore#post-${encodeURIComponent(n.postId)}` : n.reelId ? `/reels?reel=${encodeURIComponent(n.reelId)}` : n.actor?.id ? `/profile/${n.actor.id}` : '/activity';
          return <Link key={n.id} href={href} onClick={() => { void markOneRead(n); }} className="card row" style={{ opacity: n.read ? 0.68 : 1, borderLeft: n.read ? undefined : '3px solid var(--accent)', alignItems: 'center' }}>
            <Avatar user={n.actor} />
            <div style={{ flex: 1, minWidth: 0 }}><b>{fullName(n.actor)}</b> {n.message || n.type}<small>{ago(n.createdAt)}{!n.read && <span style={{ color: 'var(--accent)', marginLeft: 8 }}>• Non lue</span>}</small></div>
          </Link>;
        })}
      </div>
      {more && <p style={{ textAlign: 'center', marginTop: 14 }}><button className="btn ghost" disabled={busy} onClick={() => void load(page + 1)}>{busy ? 'Chargement…' : 'Charger plus'}</button></p>}
    </>
  );
}
