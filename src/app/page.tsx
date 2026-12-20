'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icons';
import Avatar from '@/components/Avatar';
import PostCard from '@/components/PostCard';
import Stories from '@/components/Stories';
import Suggestions from '@/components/Suggestions';
import { api, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Post } from '@/lib/types';

const merge = (a: Post[], b: Post[]) => {
  const ids = new Set(a.map((p) => p.id));
  return [...a, ...b.filter((p) => !ids.has(p.id))];
};

type FeedScope = 'for-you' | 'following';

export default function Feed() {
  const { user } = useRequireAuth();
  const [scope, setScope] = useState<FeedScope>('for-you');
  const [posts, setPosts] = useState<Post[]>([]);
  const [fresh, setFresh] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [tick, setTick] = useState(0);
  const [pull, setPull] = useState(0);
  const seed = useRef(String(Date.now()));
  const last = useRef(Date.now());
  const ids = useRef(new Set<string>());
  const loading = useRef(false);
  const generation = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => { ids.current = new Set(posts.map((p) => p.id)); }, [posts]);

  const fetchPage = useCallback((c?: string | null) => api<any>(E.feed, {
    query: { cursor: c ?? undefined, limit: 15, seed: seed.current, scope: scope === 'following' ? 'following' : undefined },
  }), [scope]);

  const load = useCallback(async (c?: string | null) => {
    if (loading.current) return;
    const request = ++generation.current;
    loading.current = true;
    setBusy(true);
    setErr('');
    try {
      const r = await fetchPage(c);
      if (request !== generation.current) return;
      const page = list<Post>(r);
      setPosts((current) => c ? merge(current, page) : page);
      setCursor(r?.nextCursor ?? null);
      setMore(Boolean(r?.hasMore || r?.nextCursor));
      if (!c) { last.current = Date.now(); setFresh([]); }
    } catch (e: any) {
      if (request === generation.current) setErr(e?.message || 'Impossible de charger le fil.');
    } finally {
      if (request === generation.current) { loading.current = false; setBusy(false); }
    }
  }, [fetchPage]);

  const refresh = useCallback(async () => {
    seed.current = String(Date.now());
    setTick((value) => value + 1);
    await load();
  }, [load]);

  useEffect(() => { if (user) void load(); }, [user, load]);

  // Découverte des nouvelles publications : insertion immédiate près du haut,
  // sinon une action explicite évite de déplacer le contenu en cours de lecture.
  useEffect(() => {
    if (!user) return;
    const nearTop = () => window.scrollY < 250;
    const poll = async () => {
      if (document.visibilityState !== 'visible' || loading.current) return;
      try {
        const page = list<Post>(await fetchPage());
        const unseen = page.filter((post) => !ids.current.has(post.id));
        if (!unseen.length) return;
        if (nearTop()) { setPosts((current) => merge(unseen, current)); setFresh([]); }
        else setFresh((current) => merge(current, unseen));
      } catch { /* les erreurs du polling ne masquent pas le fil déjà affiché */ }
    };
    const pollTimer = setInterval(poll, 30000);
    const refreshTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && nearTop() && Date.now() - last.current > 300000) void refresh();
    }, 60000);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - last.current > 120000) void refresh();
    };
    const onRefresh = () => { void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('omnix:refresh', onRefresh);
    return () => {
      clearInterval(pollTimer); clearInterval(refreshTimer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('omnix:refresh', onRefresh);
    };
  }, [user, fetchPage, refresh]);

  // Chargement progressif automatique avec bouton de secours accessible.
  useEffect(() => {
    const target = sentinel.current;
    if (!target || !user || !more || busy || err || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void load(cursor);
    }, { rootMargin: '640px 0px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [user, more, busy, err, cursor, load]);

  // Geste mobile « tirer vers le bas pour actualiser ».
  useEffect(() => {
    let startY = 0; let tracking = false; let distance = 0;
    const start = (event: TouchEvent) => { tracking = window.scrollY <= 0; startY = event.touches[0].clientY; distance = 0; };
    const move = (event: TouchEvent) => {
      if (!tracking) return;
      distance = event.touches[0].clientY - startY;
      setPull(distance > 0 ? Math.min(distance, 90) : 0);
    };
    const end = () => { if (tracking && distance >= 70) void refresh(); setPull(0); tracking = false; };
    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchmove', move, { passive: true });
    window.addEventListener('touchend', end);
    return () => {
      window.removeEventListener('touchstart', start); window.removeEventListener('touchmove', move); window.removeEventListener('touchend', end);
    };
  }, [refresh]);

  const showFresh = () => {
    setPosts((current) => merge(fresh, current));
    setFresh([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const changeScope = (next: FeedScope) => {
    if (next === scope) return;
    generation.current += 1;
    loading.current = false;
    setBusy(false);
    setScope(next); setPosts([]); setFresh([]); setCursor(null); setMore(true); setErr('');
  };

  if (!user) return <p className="muted" role="status">Chargement du compte…</p>;
  return (
    <>
      <h1 className="sr-only">Fil d’actualité</h1>
      <div className="ptr" role="status" aria-live="polite" style={{ height: pull > 0 || (busy && posts.length === 0) ? Math.max(pull, 28) : 0 }}>
        {busy && posts.length === 0 ? 'Actualisation…' : pull >= 70 ? 'Relâcher pour actualiser' : pull > 0 ? 'Tirer pour actualiser' : ''}
      </div>
      <section className="card compose" aria-label="Créer une publication">
        <div className="row">
          <Avatar user={user} size={38} />
          <Link href="/create" className="pill">Quoi de neuf, {user.firstName || 'vous'} ?</Link>
          <Link href="/create" className="sendb" aria-label="Créer une publication"><Icon n="send" size={20} /></Link>
        </div>
        <div className="shortcuts" aria-label="Raccourcis de publication">
          <Link href="/create" className="c-photo"><Icon n="photo" size={18} /> Photo</Link>
          <Link href="/create" className="c-video"><Icon n="video" size={18} /> Vidéo</Link>
          <Link href="/create#reel" className="c-reel"><Icon n="reel" size={18} /> Reel</Link>
          <Link href="/create" className="c-mood"><Icon n="smile" size={18} /> Humeur</Link>
        </div>
      </section>

      <Stories key={tick} />

      <div className="feed-header">
        <nav className="feed-tabs" aria-label="Choisir les publications">
          <button type="button" aria-pressed={scope === 'for-you'} className={scope === 'for-you' ? 'on' : ''} onClick={() => changeScope('for-you')}>Pour vous</button>
          <button type="button" aria-pressed={scope === 'following'} className={scope === 'following' ? 'on' : ''} onClick={() => changeScope('following')}>Abonnements</button>
        </nav>
        <button type="button" className="feed-refresh" onClick={() => void refresh()} disabled={busy} aria-label="Actualiser le fil"><Icon n="refresh" size={18} /></button>
      </div>

      {fresh.length > 0 && <div className="newpill"><button className="btn" onClick={showFresh}>↑ {fresh.length} nouvelle{fresh.length > 1 ? 's' : ''} publication{fresh.length > 1 ? 's' : ''}</button></div>}

      <section aria-label={scope === 'following' ? 'Publications des abonnements' : 'Publications recommandées'} aria-busy={busy}>
        {posts.map((post, index) => <div key={post.id}><PostCard post={post} />{index === 2 && <Suggestions />}</div>)}
        {busy && posts.length === 0 && <div className="feed-loading" role="status">Chargement des publications…</div>}
        {!busy && !err && posts.length === 0 && (
          <div className="card feed-empty">
            <h2>{scope === 'following' ? 'Ton fil d’abonnements est calme' : 'Bienvenue dans ton fil'}</h2>
            <p>{scope === 'following' ? 'Abonne-toi à des personnes pour retrouver leurs publications ici.' : 'Les publications des personnes et pages que tu suis apparaîtront ici.'}</p>
            <Link className="btn ghost" href="/explore">Découvrir des comptes</Link>
          </div>
        )}
        {err && <div className="card feed-error" role="alert"><p>Le fil n’a pas pu être actualisé. {err}</p><button className="btn ghost" onClick={() => void (posts.length ? load(cursor) : refresh())}>Réessayer</button></div>}
        {busy && posts.length > 0 && <p className="muted feed-loading" role="status">Chargement…</p>}
        {more && !err && <div ref={sentinel} className="feed-sentinel"><button className="btn ghost" disabled={busy} onClick={() => void load(cursor)}>{busy ? 'Chargement…' : 'Voir plus de publications'}</button></div>}
        {!more && posts.length > 0 && <p className="muted feed-end">Tu es à jour.</p>}
      </section>
    </>
  );
}
