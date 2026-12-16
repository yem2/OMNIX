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

export default function Feed() {
  const { user } = useRequireAuth();
  const [all, setAll] = useState<Post[]>([]); const [fresh, setFresh] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null); const [more, setMore] = useState(true);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [tick, setTick] = useState(0); const [pull, setPull] = useState(0);
  const [cat, setCat] = useState<Cat>('');
  const seed = useRef(String(Date.now())); const last = useRef(Date.now()); const ids = useRef(new Set<string>());
  const catRef = useRef<Cat>(''); catRef.current = cat;
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => { ids.current = new Set(all.map((p) => p.id)); }, [all]);

  const fetchPage = (c?: string | null) => api<any>(E.feed, { query: { cursor: c ?? undefined, limit: 15, seed: seed.current } });
  const load = useCallback(async (c?: string | null) => {
    setBusy(true); setErr('');
    try {
      const r = await fetchPage(c); const l = list<Post>(r);
      setAll((p) => (c ? merge(p, l) : l));
      setCursor(r?.nextCursor ?? null); setMore(!!r?.hasMore || !!r?.nextCursor);
      if (!c) { last.current = Date.now(); setFresh([]); }
    } catch (e: any) { setErr(e.message); setMore(false); }
    setBusy(false);
  }, []);
  const refresh = useCallback(async () => { seed.current = String(Date.now()); setTick((t) => t + 1); window.scrollTo({ top: 0 }); await load(); }, [load]);

  // Recharge le fil complet quand l'utilisateur change (pas à chaque changement d'onglet : les onglets filtrent côté client)
  useEffect(() => { if (user) { setAll([]); setCursor(null); setMore(true); setFresh([]); load(); } }, [user, load]);
  // Au changement d'onglet : remonte en haut
  const pick = (c: Cat) => { setCat(c); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  // Scroll infini : charge la page suivante du fil en approchant le bas (s'applique à tous les onglets)
  useEffect(() => {
    const el = sentinel.current; if (!el) return;
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting && more && !busy) load(cursor); }, { rootMargin: '800px 0px' });
    io.observe(el); return () => io.disconnect();
  }, [more, busy, cursor, load]);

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
      <div ref={sentinel} className="muted" style={{ textAlign: 'center', padding: '18px 0', minHeight: 20 }}>
        {busy ? 'Chargement…' : more ? '' : (all.length ? '— Fin du fil —' : '')}
      </div>
    </>
  );
}
