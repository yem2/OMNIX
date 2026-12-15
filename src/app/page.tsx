'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icons';
import PostCard from '@/components/PostCard';
import Stories from '@/components/Stories';
import Suggestions from '@/components/Suggestions';
import { api, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Post } from '@/lib/types';

const merge = (a: Post[], b: Post[]) => { const ids = new Set(a.map((p) => p.id)); return [...a, ...b.filter((p) => !ids.has(p.id))]; };

export default function Feed() {
  const { user } = useRequireAuth();
  const [posts, setPosts] = useState<Post[]>([]); const [fresh, setFresh] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null); const [more, setMore] = useState(true);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [tick, setTick] = useState(0); const [pull, setPull] = useState(0);
  const seed = useRef(String(Date.now())); const last = useRef(Date.now()); const ids = useRef(new Set<string>());
  useEffect(() => { ids.current = new Set(posts.map((p) => p.id)); }, [posts]);

  const fetchPage = (c?: string | null) => api<any>(E.feed, { query: { cursor: c ?? undefined, limit: 15, seed: seed.current } });
  const load = useCallback(async (c?: string | null) => {
    setBusy(true); setErr('');
    try {
      const r = await fetchPage(c); const l = list<Post>(r);
      setPosts((p) => (c ? merge(p, l) : l));
      setCursor(r?.nextCursor ?? null); setMore(!!r?.hasMore || !!r?.nextCursor);
      if (!c) { last.current = Date.now(); setFresh([]); }
    } catch (e: any) { setErr(e.message); setMore(false); }
    setBusy(false);
  }, []);
  const refresh = useCallback(async () => { seed.current = String(Date.now()); setTick((t) => t + 1); window.scrollTo({ top: 0 }); await load(); }, [load]);

  useEffect(() => { if (user) load(); }, [user, load]);
  // Actualisation continue : nouvelles publications toutes les 45 s, rafraîchissement complet au retour dans l'app
  useEffect(() => {
    if (!user) return;
    const nearTop = () => window.scrollY < 250;
    const poll = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const l = list<Post>(await fetchPage()); const nu = l.filter((p) => !ids.current.has(p.id));
        if (!nu.length) return;
        if (nearTop()) { setPosts((p) => merge(nu, p)); setFresh([]); } else setFresh(nu);   // en haut : mise à jour directe, sinon bouton
      } catch {}
    };
    const t = setInterval(poll, 30000);
    // Toutes les 5 min, si on est en haut de page : nouveau tirage du fil (le contenu change)
    const r = setInterval(() => { if (document.visibilityState === 'visible' && nearTop() && Date.now() - last.current > 300000) refresh(); }, 60000);
    const vis = () => { if (document.visibilityState === 'visible' && Date.now() - last.current > 120000) refresh(); };
    const ev = () => refresh();
    document.addEventListener('visibilitychange', vis); window.addEventListener('omnix:refresh', ev);
    return () => { clearInterval(t); clearInterval(r); document.removeEventListener('visibilitychange', vis); window.removeEventListener('omnix:refresh', ev); };
  }, [user, refresh]);
  // Tirer vers le bas pour actualiser
  useEffect(() => {
    let y0 = 0; let on = false; let d = 0;
    const ts = (e: TouchEvent) => { on = window.scrollY <= 0; y0 = e.touches[0].clientY; d = 0; };
    const tm = (e: TouchEvent) => { if (!on) return; d = e.touches[0].clientY - y0; setPull(d > 0 ? Math.min(d, 90) : 0); };
    const te = () => { if (on && d >= 70) refresh(); setPull(0); on = false; };
    window.addEventListener('touchstart', ts, { passive: true }); window.addEventListener('touchmove', tm, { passive: true }); window.addEventListener('touchend', te);
    return () => { window.removeEventListener('touchstart', ts); window.removeEventListener('touchmove', tm); window.removeEventListener('touchend', te); };
  }, [refresh]);
  const showFresh = () => { setPosts((p) => merge(fresh, p)); setFresh([]); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  if (!user) return <p className="muted">Chargement…</p>;
  return (
    <>
      <div className="ptr" style={{ height: pull > 0 || (busy && posts.length === 0) ? Math.max(pull, 28) : 0 }}>{busy && posts.length === 0 ? 'Actualisation…' : pull >= 70 ? 'Relâcher pour actualiser' : pull > 0 ? 'Tirer pour actualiser' : ''}</div>
      {fresh.length > 0 && <div className="newpill"><button className="btn" onClick={showFresh}>↑ {fresh.length} nouvelle{fresh.length > 1 ? 's' : ''} publication{fresh.length > 1 ? 's' : ''}</button></div>}
      <section className="card compose">
        <div className="row"><img className="mini" src="/icon-192" alt="" /><Link href="/create" className="pill">Quoi de neuf ?</Link><Link href="/create" className="sendb" aria-label="Publier"><Icon n="send" size={20} /></Link></div>
        <div className="shortcuts">
          <Link href="/create" className="c-photo"><Icon n="photo" size={18} /> Photo</Link>
          <Link href="/create" className="c-video"><Icon n="video" size={18} /> Vidéo</Link>
          <Link href="/create#reel" className="c-reel"><Icon n="reel" size={18} /> Reels</Link>
          <Link href="/create" className="c-mood"><Icon n="smile" size={18} /> Humeur</Link>
        </div>
      </section>
      <Stories key={tick} />
      {posts.map((p, i) => <div key={p.id}><PostCard post={p} />{i === 1 && <Suggestions />}</div>)}
      {err && <p className="err muted">{err}</p>}
      {!busy && !err && posts.length === 0 && <p className="muted">Aucune publication pour le moment.</p>}
      {more && <p style={{ textAlign: 'center' }}><button className="btn ghost" disabled={busy} onClick={() => load(cursor)}>{busy ? 'Chargement…' : 'Voir plus'}</button></p>}
    </>
  );
}
