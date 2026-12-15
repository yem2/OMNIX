'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PostCard from '@/components/PostCard';
import { api, fullName, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Post } from '@/lib/types';

const merge = (a: Post[], b: Post[]) => { const ids = new Set(a.map((p) => p.id)); return [...a, ...b.filter((p) => !ids.has(p.id))]; };

export default function Explore() {
  const { user } = useRequireAuth();
  const [posts, setPosts] = useState<Post[]>([]); const [cursor, setCursor] = useState<string | null>(null); const [more, setMore] = useState(true);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [q, setQ] = useState('');
  const seed = useRef(String(Date.now()));

  useEffect(() => {
    setQ(new URLSearchParams(location.search).get('q') ?? '');
    const h = (e: Event) => setQ(String((e as CustomEvent).detail ?? ''));
    window.addEventListener('omnix:search', h); return () => window.removeEventListener('omnix:search', h);
  }, []);
  const load = useCallback(async (c?: string | null) => {
    setBusy(true); setErr('');
    try {
      const r = await api<any>(E.feed, { query: { cursor: c ?? undefined, limit: 20, seed: seed.current } }); const l = list<Post>(r);
      setPosts((p) => (c ? merge(p, l) : l)); setCursor(r?.nextCursor ?? null); setMore(!!r?.hasMore || !!r?.nextCursor);
    } catch (e: any) { setErr(e.message); setMore(false); }
    setBusy(false);
  }, []);
  useEffect(() => { if (user) load(); }, [user, load]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? posts.filter((p) => (p.content ?? '').toLowerCase().includes(s) || fullName(p.author).toLowerCase().includes(s)) : posts;
  }, [posts, q]);

  if (!user) return <p className="muted">Chargement…</p>;
  return (
    <>
      <h1>{q.trim() ? `Résultats pour « ${q.trim()} »` : 'Explorer'}</h1>
      {shown.map((p) => <PostCard key={p.id} post={p} />)}
      {err && <p className="err muted">{err}</p>}
      {!busy && !err && shown.length === 0 && <p className="muted">{q.trim() ? 'Aucune publication ne correspond dans celles déjà chargées.' : 'Aucune publication pour le moment.'}</p>}
      {more && <p style={{ textAlign: 'center' }}><button className="btn ghost" disabled={busy} onClick={() => load(cursor)}>{busy ? 'Chargement…' : 'Voir plus'}</button></p>}
    </>
  );
}
