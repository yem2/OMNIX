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

// Onglets de l'accueil (doublons fusionnés) : Accueil · Vidéo (vidéos + Réels) · En direct · Photo
type Cat = '' | 'video' | 'live' | 'photo';
const SCOPES: { key: Cat; label: string }[] = [
  { key: '', label: 'Accueil' },
  { key: 'video', label: 'Vidéo' },
  { key: 'live', label: 'En direct' },
  { key: 'photo', label: 'Photo' },
];

const isLive = (p: Post): boolean => { const a = p as any; return a.live === true || a.isLive === true || a.type === 'LIVE' || (typeof a.category === 'string' && /live/i.test(a.category)) || (typeof p.videoUrl === 'string' && /live/i.test(p.videoUrl)); };
const isVideo = (p: Post): boolean => !!p.videoUrl && !isLive(p);
const isPhoto = (p: Post): boolean => !!p.imageUrl && !p.videoUrl;
const inCatAll = (p: Post, c: Cat): boolean => c === '' ? true : c === 'live' ? isLive(p) : c === 'photo' ? isPhoto(p) : true;
const merge = (a: Post[], b: Post[]) => { const ids = new Set(a.map((p) => p.id)); return [...a, ...b.filter((p) => !ids.has(p.id))]; };
const byDate = (a: Post, b: Post) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
const mergeSorted = (prev: Post[], adds: Post[]) => { const m = new Map(prev.map((p) => [p.id, p] as const)); adds.forEach((p) => { if (!m.has(p.id)) m.set(p.id, p); }); return [...m.values()].sort(byDate); };
// Convertit un Reel en Post affichable (lien reel conservé via __reelId pour like/save)
const reelToPost = (r: any): Post => ({
  id: 'r' + r.id, __reelId: String(r.id), author: r.author, content: r.caption ?? '',
  imageUrl: null, videoUrl: r.videoUrl, thumbnailUrl: r.thumbnailUrl,
  createdAt: r.createdAt ?? '', likeCount: r.likeCount ?? 0, likedByMe: !!r.likedByMe, commentCount: r.commentsCount ?? 0, savedByMe: false,
} as unknown as Post);

const MAX_PAGES = 40; // garde anti-boucle

export default function Feed() {
  const { user } = useRequireAuth();
  // Source "fil" (Accueil / En direct / Photo)
  const [all, setAll] = useState<Post[]>([]); const [cursor, setCursor] = useState<string | null>(null); const [more, setMore] = useState(true); const [busy, setBusy] = useState(false);
  // Source "Vidéo" (vidéos du fil + Reels fusionnés)
  const [videos, setVideos] = useState<Post[]>([]); const [vCursor, setVCursor] = useState<string | null>(null); const [vPage, setVPage] = useState(1); const [vMore, setVMore] = useState(true); const [vBusy, setVBusy] = useState(false);
  const [fresh, setFresh] = useState<Post[]>([]);
  const [err, setErr] = useState(''); const [tick, setTick] = useState(0); const [pull, setPull] = useState(0);
  const [cat, setCat] = useState<Cat>('');
  const seed = useRef(String(Date.now())); const last = useRef(Date.now()); const ids = useRef(new Set<string>()); const catRef = useRef<Cat>(''); catRef.current = cat;
  const sentinel = useRef<HTMLDivElement>(null);
  // refs par source
  const cursorRef = useRef<string | null>(null); const moreRef = useRef(true); const busyRef = useRef(false); const intersectingRef = useRef(true); const pagesRef = useRef(0);
  const vCursorRef = useRef<string | null>(null); const vPageRef = useRef(1); const vMoreRef = useRef(true); const vBusyRef = useRef(false); const vIntersectingRef = useRef(true); const vPagesRef = useRef(0);
  useEffect(() => { ids.current = new Set(all.map((p) => p.id)); }, [all]);

  const fetchFeed = (c?: string | null) => api<any>(E.feed, { query: { cursor: c ?? undefined, limit: 15, seed: seed.current } });
  const fetchReels = (p: number) => api<any>(E.reels, { query: { page: p, limit: 15, seed: seed.current } });

  // Chaîne de chargement pour le fil (Accueil/En direct/Photo) — `busy` reste stable (pas de flicker)
  const startAll = useCallback(async () => {
    if (busyRef.current) return;
    if (!moreRef.current && pagesRef.current > 0) return;
    busyRef.current = true; setBusy(true);
    try {
      do {
        const r = await fetchFeed(cursorRef.current); const l = list<Post>(r);
        setAll((p) => (p.length === 0 ? l : merge(p, l)));
        const nc = r?.nextCursor ?? null; cursorRef.current = nc; setCursor(nc);
        const m = !!(r?.hasMore || nc); moreRef.current = m; setMore(m);
        pagesRef.current++; if (pagesRef.current === 1) { last.current = Date.now(); setFresh([]); }
      } while (intersectingRef.current && moreRef.current && pagesRef.current < MAX_PAGES);
    } catch (e: any) { setErr(e.message); moreRef.current = false; setMore(false); }
    busyRef.current = false; setBusy(false);
  }, []);

  // Chaîne pour l'onglet Vidéo : fusionne vidéos du fil + Reels, scroll infini sur les deux sources
  const startVideos = useCallback(async () => {
    if (vBusyRef.current) return;
    if (!vMoreRef.current && vPagesRef.current > 0) return;
    vBusyRef.current = true; setVBusy(true);
    try {
      do {
        const [fr, rr] = await Promise.all([fetchFeed(vCursorRef.current), fetchReels(vPageRef.current)]);
        const adds = [...list<Post>(fr).filter(isVideo), ...list<any>(rr).map(reelToPost)];
        setVideos((p) => (p.length === 0 ? adds.sort(byDate) : mergeSorted(p, adds)));
        const nc = fr?.nextCursor ?? null; vCursorRef.current = nc; setVCursor(nc);
        const fm = !!(fr?.hasMore || nc); const rm = !!(rr?.hasMore || rr?.nextPage);
        const np = vPageRef.current + 1; vPageRef.current = np; setVPage(np);
        vMoreRef.current = fm || rm; setVMore(vMoreRef.current);
        vPagesRef.current++; if (vPagesRef.current === 1) { last.current = Date.now(); setFresh([]); }
      } while (vIntersectingRef.current && vMoreRef.current && vPagesRef.current < MAX_PAGES);
    } catch (e: any) { setErr(e.message); vMoreRef.current = false; setVMore(false); }
    vBusyRef.current = false; setVBusy(false);
  }, []);

  const loadAll = useCallback(() => { setAll([]); setCursor(null); setMore(true); setErr(''); pagesRef.current = 0; cursorRef.current = null; moreRef.current = true; busyRef.current = false; setBusy(false); startAll(); }, [startAll]);
  const refresh = useCallback(async () => {
    seed.current = String(Date.now()); setTick((t) => t + 1); window.scrollTo({ top: 0 });
    if (catRef.current === 'video') { setVideos([]); setVCursor(null); setVPage(1); setVMore(true); setErr(''); vPagesRef.current = 0; vCursorRef.current = null; vMoreRef.current = true; vBusyRef.current = false; setVBusy(false); startVideos(); }
    else loadAll();
  }, [loadAll, startVideos]);
  const pick = (c: Cat) => {
    setCat(c); window.scrollTo({ top: 0, behavior: 'smooth' });
    if (c === 'video') { if (videos.length === 0 && vMoreRef.current) startVideos(); }
    else if (all.length === 0 && moreRef.current) startAll();
  };

  useEffect(() => { if (user) loadAll(); }, [user, loadAll]);
  // Scroll infini : déclenche la chaîne de la source active en approchant le bas
  useEffect(() => {
    const el = sentinel.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (catRef.current === 'video') vIntersectingRef.current = e.isIntersecting; else intersectingRef.current = e.isIntersecting;
      if (e.isIntersecting) { if (catRef.current === 'video') startVideos(); else startAll(); }
    }, { rootMargin: '800px 0px' });
    io.observe(el); return () => io.disconnect();
  }, [startAll, startVideos]);

  // Actualisation continue du fil
  useEffect(() => {
    if (!user) return;
    const nearTop = () => window.scrollY < 250;
    const poll = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const l = list<Post>(await fetchFeed()); const nu = l.filter((p) => !ids.current.has(p.id));
        if (!nu.length) return;
        if (nearTop()) { setAll((p) => merge(nu, p)); setFresh([]); } else setFresh(nu);
      } catch { }
    };
    const t = setInterval(poll, 300000); // nouveau contenu ajouté automatiquement toutes les 5 min
    const r = setInterval(() => { if (document.visibilityState === 'visible' && nearTop() && Date.now() - last.current > 600000) refresh(); }, 60000);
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

  const posts = useMemo(() => (cat === 'video' ? videos : all.filter((p) => inCatAll(p, cat))), [all, videos, cat]);
  const aMore = cat === 'video' ? vMore : more; const aBusy = cat === 'video' ? vBusy : busy;

  if (!user) return <p className="muted">Chargement…</p>;
  return (
    <>
      <div className="ptr" style={{ height: pull > 0 || (aBusy && posts.length === 0) ? Math.max(pull, 28) : 0 }}>{aBusy && posts.length === 0 ? 'Actualisation…' : pull >= 70 ? 'Relâcher pour actualiser' : pull > 0 ? 'Tirer pour actualiser' : ''}</div>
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
      <div className="tabrow">
        <div className="tabs" role="tablist" aria-label="Filtres du fil">
          {SCOPES.map((s) => <button key={s.key || 'all'} role="tab" aria-selected={cat === s.key} className={cat === s.key ? 'on' : ''} onClick={() => pick(s.key)}>{s.label}</button>)}
        </div>
        <button className="rbtn" onClick={refresh} aria-label="Actualiser le fil"><Icon n="refresh" size={18} /></button>
      </div>
      <Stories key={tick} />
      {posts.map((p, i) => <div key={p.id}><PostCard post={p} />{i === 1 && <Suggestions />}</div>)}
      {err && <p className="err muted">{err}</p>}
      {!aBusy && !err && posts.length === 0 && <p className="muted">Aucune publication pour le moment.</p>}
      {aMore && !aBusy && <div className="muted" style={{ textAlign: 'center', padding: '6px 0' }}><button className="btn ghost" onClick={() => (catRef.current === 'video' ? startVideos() : startAll())}>Voir plus</button></div>}
      <div ref={sentinel} className="muted" style={{ textAlign: 'center', padding: '18px 0', minHeight: 20 }}>
        {aBusy ? 'Chargement…' : aMore ? '' : (posts.length ? '— Fin du fil —' : '')}
      </div>
    </>
  );
}
