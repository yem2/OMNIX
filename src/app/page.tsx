'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icons';
import PostCard from '@/components/PostCard';
import Stories from '@/components/Stories';
import Suggestions from '@/components/Suggestions';
import { api, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Post } from '@/lib/types';

// Filtres du fil (style Facebook), appliqués CÔTÉ CLIENT sur le fil complet.
// Le backend ne documente pas de valeur `scope` fiable, donc on trie par type de média.
// Les champs `live`/`type`/`category` ne sont pas dans le type TS mais peuvent exister à l'API : on les lit en mode tolérant.
type Cat = '' | 'live' | 'video' | 'photo' | 'announcement';
const SCOPES: { key: Cat; label: string }[] = [
  { key: '', label: 'Actualité' },
  { key: 'live', label: 'En direct' },
  { key: 'video', label: 'Vidéo' },
  { key: 'photo', label: 'Photo' },
  { key: 'announcement', label: 'Annonce' },
];

const isLive = (p: Post): boolean => { const a = p as any; return a.live === true || a.isLive === true || a.type === 'LIVE' || (typeof a.category === 'string' && /live/i.test(a.category)) || (typeof p.videoUrl === 'string' && /live/i.test(p.videoUrl)); };
const isVideo = (p: Post): boolean => !!p.videoUrl && !isLive(p);
const isPhoto = (p: Post): boolean => !!p.imageUrl && !p.videoUrl;
const isAnnounce = (p: Post): boolean => { const a = p as any; return a.type === 'ANNOUNCEMENT' || a.pinned === true || (typeof a.category === 'string' && /annonc/i.test(a.category)) || (typeof p.content === 'string' && /\b(annonce|communiqué|officiel)\b/i.test(p.content)); };
const inCat = (p: Post, c: Cat): boolean => c === '' ? true : c === 'live' ? isLive(p) : c === 'video' ? isVideo(p) : c === 'photo' ? isPhoto(p) : isAnnounce(p);
const merge = (a: Post[], b: Post[]) => { const ids = new Set(a.map((p) => p.id)); return [...a, ...b.filter((p) => !ids.has(p.id))]; };

const MAX_PAGES = 40; // garde anti-boucle : on ne parcourt jamais plus de 40 pages pour une catégorie

export default function Feed() {
  const { user } = useRequireAuth();
  const [all, setAll] = useState<Post[]>([]); const [fresh, setFresh] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null); const [more, setMore] = useState(true);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [tick, setTick] = useState(0); const [pull, setPull] = useState(0);
  const [cat, setCat] = useState<Cat>('');
  const seed = useRef(String(Date.now())); const last = useRef(Date.now());
  const ids = useRef(new Set<string>());
  const cursorRef = useRef<string | null>(null); const moreRef = useRef(true);
  const busyRef = useRef(false); const intersectingRef = useRef(true); const pagesRef = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => { ids.current = new Set(all.map((p) => p.id)); }, [all]);

  const fetchPage = (c?: string | null) => api<any>(E.feed, { query: { cursor: c ?? undefined, limit: 15, seed: seed.current } });

  // Charge en chaîne tant que le sentinel est visible, sans jamais relâcher `busy` entre deux pages
  // (évite le clignotement « Chargement… » = l'effet « secousse »).
  const startChain = useCallback(async () => {
    if (busyRef.current) return;
    if (!moreRef.current && pagesRef.current > 0) return; // plus rien à charger
    busyRef.current = true; setBusy(true);
    try {
      do {
        const r = await fetchPage(cursorRef.current);
        const l = list<Post>(r);
        setAll((p) => merge(p, l));
        const nc = r?.nextCursor ?? null; cursorRef.current = nc; setCursor(nc);
        const m = !!(r?.hasMore || nc); moreRef.current = m; setMore(m);
        pagesRef.current++;
        if (pagesRef.current === 1) { last.current = Date.now(); setFresh([]); }
      } while (intersectingRef.current && moreRef.current && pagesRef.current < MAX_PAGES);
    } catch (e: any) { setErr(e.message); moreRef.current = false; setMore(false); }
    busyRef.current = false; setBusy(false);
  }, []);

  const loadInitial = useCallback(() => {
    setAll([]); setCursor(null); setMore(true); setFresh([]); setErr('');
    pagesRef.current = 0; cursorRef.current = null; moreRef.current = true;
    busyRef.current = false; setBusy(false);
    startChain();
  }, [startChain]);

  const refresh = useCallback(async () => { seed.current = String(Date.now()); setTick((t) => t + 1); window.scrollTo({ top: 0 }); loadInitial(); }, [loadInitial]);

  // Recharge le fil complet quand l'utilisateur change ; les onglets filtrent côté client (pas de recharge réseau)
  useEffect(() => { if (user) loadInitial(); }, [user, loadInitial]);
  const pick = (c: Cat) => { setCat(c); window.scrollTo({ top: 0, behavior: 'smooth' }); if (moreRef.current) startChain(); };

  // Scroll infini : le sentinel déclenche la chaîne de chargement en approchant le bas
  useEffect(() => {
    const el = sentinel.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { intersectingRef.current = e.isIntersecting; if (e.isIntersecting) startChain(); }, { rootMargin: '800px 0px' });
    io.observe(el); return () => io.disconnect();
  }, [startChain]);

  // Actualisation continue : nouvelles publications toutes les 30 s, rafraîchissement complet au retour dans l'app
  useEffect(() => {
    if (!user) return;
    const nearTop = () => window.scrollY < 250;
    const poll = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const l = list<Post>(await fetchPage()); const nu = l.filter((p) => !ids.current.has(p.id));
        if (!nu.length) return;
        if (nearTop()) { setAll((p) => merge(nu, p)); setFresh([]); } else setFresh(nu);
      } catch { }
    };
    const t = setInterval(poll, 30000);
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
  const showFresh = () => { setAll((p) => merge(fresh, p)); setFresh([]); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const posts = useMemo(() => all.filter((p) => inCat(p, cat)), [all, cat]);

  if (!user) return <p className="muted">Chargement…</p>;
  return (
    <>
      <div className="ptr" style={{ height: pull > 0 || (busy && all.length === 0) ? Math.max(pull, 28) : 0 }}>{busy && all.length === 0 ? 'Actualisation…' : pull >= 70 ? 'Relâcher pour actualiser' : pull > 0 ? 'Tirer pour actualiser' : ''}</div>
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
      <div className="tabs" role="tablist" aria-label="Filtres du fil">
        {SCOPES.map((s) => <button key={s.key || 'all'} role="tab" aria-selected={cat === s.key} className={cat === s.key ? 'on' : ''} onClick={() => pick(s.key)}>{s.label}</button>)}
      </div>
      <Stories key={tick} />
      {posts.map((p, i) => <div key={p.id}><PostCard post={p} />{i === 1 && <Suggestions />}</div>)}
      {err && <p className="err muted">{err}</p>}
      {!busy && !err && posts.length === 0 && <p className="muted">Aucune publication pour le moment.</p>}
      {more && !busy && <div className="muted" style={{ textAlign: 'center', padding: '6px 0' }}><button className="btn ghost" onClick={() => startChain()}>Voir plus</button></div>}
      <div ref={sentinel} className="muted" style={{ textAlign: 'center', padding: '18px 0', minHeight: 20 }}>
        {busy ? 'Chargement…' : more ? '' : (all.length ? '— Fin du fil —' : '')}
      </div>
    </>
  );
}
