'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import Avatar from '@/components/Avatar';
import Comments from '@/components/Comments';
import Icon from '@/components/Icons';
import { api, fullName, list, media } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Reel } from '@/lib/types';

type NewsReel = { id: string; titre: string; source: string; url: string; videoId: string; publie?: string | null };

type ItemProps = { r: Reel; index: number; active: boolean; near: boolean; muted: boolean; setMuted: (m: boolean) => void; onVisible: (i: number) => void; onEnded: (i: number) => void };

function Item({ r, index, active, near, muted, setMuted, onVisible, onEnded }: ItemProps) {
  const v = useRef<HTMLVideoElement>(null); const box = useRef<HTMLElement>(null); const tap = useRef(0);
  const [liked, setLiked] = useState(!!r.likedByMe); const [n, setN] = useState(r.likeCount ?? 0);
  const [saved, setSaved] = useState(false); const [reposted, setReposted] = useState(false); const [cmt, setCmt] = useState(false); const [nc, setNc] = useState(r.commentsCount ?? 0);
  const [paused, setPaused] = useState(false); const [pct, setPct] = useState(0); const [heart, setHeart] = useState(false);

  useEffect(() => {
    const el = v.current; if (!el) return;
    if (active) api(E.reelView(r.id), { body: {} }).catch(() => {});
    if (active) el.play().then(() => setPaused(false)).catch(() => setPaused(true));
    else { el.pause(); el.currentTime = 0; setPaused(false); }
  }, [active, near]);
  useEffect(() => { if (v.current) v.current.muted = muted; }, [muted, near]);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) onVisible(index); }, { threshold: 0.65 });
    io.observe(el); return () => io.disconnect();
  }, [index, onVisible]);

  const like = async () => {
    const next = !liked; setLiked(next); setN((c) => Math.max(0, c + (next ? 1 : -1)));
    try { await api(E.reelLike(r.id), { method: next ? 'POST' : 'DELETE' }); } catch { setLiked(!next); setN((c) => Math.max(0, c + (next ? -1 : 1))); }
  };
  const save = async () => { const n2 = !saved; setSaved(n2); try { await api(E.reelSave(r.id), { method: n2 ? 'POST' : 'DELETE' }); } catch { setSaved(!n2); } };
  const repost = async () => { const n2 = !reposted; setReposted(n2); try { await api(E.reelRepost(r.id), { method: n2 ? 'POST' : 'DELETE' }); } catch { setReposted(!n2); } };
  const click = () => {
    const now = Date.now();
    if (now - tap.current < 300) { tap.current = 0; if (!liked) like(); setHeart(true); setTimeout(() => setHeart(false), 700); return; }
    tap.current = now;
    setTimeout(() => {
      if (tap.current !== now) return; tap.current = 0;
      const el = v.current; if (!el) return;
      if (el.paused) { el.play(); setPaused(false); } else { el.pause(); setPaused(true); }
    }, 300);
  };
  const href = `/profile/${r.author?.id}`;
  return (
    <section ref={box} className="reel" data-reel-index={index}>
      <video ref={v} src={near ? media(r.videoUrl) : undefined} poster={media(r.thumbnailUrl)} playsInline preload={near ? 'auto' : 'none'} onEnded={() => onEnded(index)} onClick={click}
        onTimeUpdate={(e) => { const el = e.currentTarget; if (el.duration) setPct((el.currentTime / el.duration) * 100); }} />
      {paused && <div className="pp"><Icon n="play" size={64} /></div>}
      {heart && <div className="heart"><Icon n="heart" size={110} /></div>}
      <div className="meta"><Link href={href}><b>@{fullName(r.author)}</b></Link>{r.caption && <p>{r.caption}</p>}</div>
      <div className="side">
        <Link href={href}><Avatar user={r.author} size={46} /></Link>
        <button className={liked ? 'on' : ''} onClick={like} aria-label="J’aime"><Icon n="heart" size={32} />{n}</button>
        <button onClick={() => setCmt(true)} aria-label="Commentaires"><Icon n="comment" size={30} />{nc}</button>
        <button className={reposted ? 'on' : ''} onClick={repost} aria-label="Republier"><Icon n="repost" size={28} /></button>
        <button className={saved ? 'on' : ''} onClick={save} aria-label="Enregistrer"><Icon n="bookmark" size={28} /></button>
      </div>
      {cmt && <div className="sheet"><div className="sheet-in"><button className="btn ghost" style={{ justifySelf: 'end' }} onClick={() => setCmt(false)}>Fermer ✕</button><Comments kind="reel" id={r.id} onCount={setNc} /></div></div>}
      <i className="prog" style={{ width: pct + '%' }} />
    </section>
  );
}

function NewsReelCard({ item, index, active, onVisible }: { item: NewsReel; index: number; active: boolean; onVisible: (i: number) => void }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const io = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) onVisible(index); }, { threshold: 0.65 });
    io.observe(el); return () => io.disconnect();
  }, [index, onVisible]);
  return <section ref={box} className="reel news-reel" data-reel-index={index}>
    <iframe src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.videoId)}?playsinline=1&rel=0&autoplay=${active ? 1 : 0}&mute=1`} title={`${item.source} — ${item.titre}`} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
    <div className="news-reel-overlay"><span>ACTUALITÉ · {item.source}</span><b>{item.titre}</b><a href={item.url} target="_blank" rel="noopener noreferrer">Voir la publication originale ↗</a></div>
  </section>;
}

export default function Reels() {
  const { user } = useRequireAuth();
  const [items, setItems] = useState<Reel[]>([]); const [newsItems, setNewsItems] = useState<NewsReel[]>([]); const [page, setPage] = useState(0); const [more, setMore] = useState(true);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [active, setActive] = useState(0); const [muted, setMuted] = useState(false);
  const seed = useRef(String(Date.now())); const box = useRef<HTMLDivElement>(null); const last = useRef(Date.now());

  const load = useCallback(async (p: number) => {
    setBusy(true);
    try {
      const l = list<Reel>(await api<any>(E.reels, { query: { page: p, limit: 8, seed: seed.current } }));
      setItems((prev) => { const ids = new Set(prev.map((x) => x.id)); return [...prev, ...l.filter((x) => !ids.has(x.id))]; });
      setMore(l.length > 0); setPage(p);
    } catch (e: any) { setErr(e.message); setMore(false); }
    setBusy(false);
  }, []);
  useEffect(() => { if (user) load(1); }, [user, load]);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    const refreshNews = () => api<any>(E.newsItems, { query: { media: 'video' } }).then((r) => {
      if (!alive) return;
      const candidates: NewsReel[] = (Array.isArray(r?.items) ? r.items : []).filter((x: any) => x.videoId && x.url && /^https:\/\/www\.youtube\.com\/watch\?v=/i.test(x.url));
      const fresh = [...new Map<string, NewsReel>(candidates.map((x) => [x.videoId, x])).values()].slice(0, 12);
      setNewsItems(fresh);
    }).catch(() => {});
    void refreshNews();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refreshNews(); }, 5 * 60 * 1000);
    return () => { alive = false; clearInterval(timer); };
  }, [user]);
  const offset = newsItems.length;
  useEffect(() => { if (more && !busy && items.length > 0 && active - offset >= items.length - 3) load(page + 1); }, [active, offset, items.length, more, busy, page, load]);
  const onVisible = useCallback((i: number) => setActive(i), []);
  const onEnded = useCallback((i: number) => {
    const next = document.querySelector<HTMLElement>(`[data-reel-index="${i + 1}"]`);
    if (next) { next.scrollIntoView({ behavior: 'smooth', block: 'start' }); setActive(i + 1); }
    else if (more && !busy) load(page + 1);
  }, [more, busy, load, page]);
  // Actualisation automatique : nouveau tirage au retour dans l'app (2 min) et toutes les 3 min si on est au début
  const reload = useCallback(() => {
    seed.current = String(Date.now()); last.current = Date.now();
    setItems([]); setActive(0); setPage(0); setMore(true); setErr(''); box.current?.scrollTo({ top: 0 }); load(1);
  }, [load]);
  useEffect(() => {
    if (!user) return;
    const vis = () => { if (document.visibilityState === 'visible' && Date.now() - last.current > 120000) reload(); };
    const t = setInterval(() => { if (document.visibilityState === 'visible' && active <= 1 && Date.now() - last.current > 180000) reload(); }, 30000);
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, [user, active, reload]);

  if (!user) return null;
  return (
    <div className="tt" ref={box}>
      <button className="mute" onClick={() => setMuted(!muted)} aria-label={muted ? 'Activer le son' : 'Couper le son'}><Icon n={muted ? 'mute' : 'volume'} size={20} /></button>
      {newsItems.map((item, i) => <NewsReelCard key={item.id} item={item} index={i} active={active === i} onVisible={onVisible} />)}
      {items.map((r, i) => <Item key={r.id} r={r} index={i + offset} active={i + offset === active} near={Math.abs(i + offset - active) <= 1} muted={muted} setMuted={setMuted} onVisible={onVisible} onEnded={onEnded} />)}
      {items.length === 0 && <div className="empty">{err || (busy ? 'Chargement…' : 'Aucun reel pour le moment.')}</div>}
    </div>
  );
}
