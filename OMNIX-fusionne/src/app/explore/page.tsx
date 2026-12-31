'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Avatar from '@/components/Avatar';
import PostCard from '@/components/PostCard';
import { api, fullName, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Post, User } from '@/lib/types';

const merge = (a: Post[], b: Post[]) => { const ids = new Set(a.map((p) => p.id)); return [...a, ...b.filter((p) => !ids.has(p.id))]; };

export default function Explore() {
  const { user } = useRequireAuth();
  const [posts, setPosts] = useState<Post[]>([]); const [cursor, setCursor] = useState<string | null>(null); const [more, setMore] = useState(true);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [q, setQ] = useState('');
  const seed = useRef(String(Date.now()));
  const [people, setPeople] = useState<User[]>([]);
  const [directoryResults, setDirectoryResults] = useState<{ kind: string; label: string; href: string; detail: string }[]>([]);
  const [searchBusy, setSearchBusy] = useState(false);
  useEffect(() => {
    const s = q.trim(); if (s.length < 2 || !user) { setPeople([]); return; }
    const t = setTimeout(() => api<any>(E.searchUsers, { query: { q: s } }).then((r) => setPeople(list<User>(r?.users ?? r))).catch(() => setPeople([])), 300);
    return () => clearTimeout(t);
  }, [q, user]);

  useEffect(() => {
    const term = q.trim().toLocaleLowerCase();
    if (term.length < 2 || !user) { setDirectoryResults([]); setSearchBusy(false); return; }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchBusy(true);
      const sources = [
        { kind: 'Communauté', href: '/communities', endpoint: E.communities },
        { kind: 'Annonce', href: '/market', endpoint: E.marketListings },
        { kind: 'Actualité', href: '/news', endpoint: E.newsItems },
        { kind: 'Chaîne TV', href: '/iptv', endpoint: E.tvChannels },
        { kind: 'Vidéo à la demande', href: '/vod', endpoint: E.vodItems },
        { kind: 'Musique', href: '/more', endpoint: E.musicItems },
      ];
      const batches = await Promise.all(sources.map(async (source) => {
        try {
          const response = await api<any>(source.endpoint);
          const rows = Array.isArray(response) ? response : Array.isArray(response?.items) ? response.items : [];
          return rows.map((row: any) => {
            const label = String(row.name ?? row.title ?? row.label ?? '');
            const detail = String(row.description ?? row.category ?? row.group ?? row.theme ?? '');
            return { kind: source.kind, label, href: source.href, detail };
          }).filter((row: any) => row.label && `${row.label} ${row.detail}`.toLocaleLowerCase().includes(term));
        } catch { return []; }
      }));
      if (!cancelled) {
        const seen = new Set<string>();
        setDirectoryResults(batches.flat().filter((item: any) => {
          const key = `${item.kind}:${item.label}`;
          if (seen.has(key)) return false;
          seen.add(key); return true;
        }).slice(0, 30));
        setSearchBusy(false);
      }
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [q, user]);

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
      {q.trim().length >= 2 && <section className="card" aria-live="polite" style={{ marginBottom: 12 }}>
        <h2 style={{ marginTop: 0 }}>Personnes</h2>
        {people.length === 0 && <small className="muted">Aucun profil correspondant.</small>}
        {people.slice(0, 8).map((u) => <Link key={u.id} href={`/profile/${u.id}`} className="row" style={{ padding: '8px 12px' }}><Avatar user={u} size={40} /><div><b>{fullName(u)}</b>{u.username && <small>@{u.username}</small>}</div></Link>)}
      </section>}
      {q.trim().length >= 2 && <section className="card" style={{ marginBottom: 12 }}>
        <h2 style={{ marginTop: 0 }}>Dans OMNIX {searchBusy && <small className="muted">Recherche…</small>}</h2>
        {!searchBusy && directoryResults.length === 0 && <small className="muted">Aucun résultat dans les autres rubriques.</small>}
        <div style={{ display: 'grid', gap: 6 }}>{directoryResults.map((item, i) => <Link key={`${item.kind}-${item.label}-${i}`} href={item.href} className="row" style={{ justifyContent: 'space-between', padding: '8px 4px', borderBottom: '1px solid var(--line)' }}><span><b>{item.label}</b>{item.detail && <small className="muted" style={{ display: 'block' }}>{item.detail}</small>}</span><small className="muted">{item.kind} →</small></Link>)}</div>
      </section>}
      {shown.map((p) => <PostCard key={p.id} post={p} />)}
      {err && <p className="err muted">{err}</p>}
      {!busy && !err && shown.length === 0 && <p className="muted">{q.trim() ? 'Aucune publication ne correspond dans celles déjà chargées.' : 'Aucune publication pour le moment.'}</p>}
      {more && <p style={{ textAlign: 'center' }}><button className="btn ghost" disabled={busy} onClick={() => load(cursor)}>{busy ? 'Chargement…' : 'Voir plus'}</button></p>}
    </>
  );
}
