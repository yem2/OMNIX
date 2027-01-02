'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icons';
import { useRequireAuth } from '@/lib/auth';
import * as tmdb from '@/lib/tmdb';
import type { MediaType, TmdbItem } from '@/lib/tmdb';

/**
 * Catalogue de films/séries — métadonnées légales via TMDB (affiches,
 * synopsis, notes, plateformes légales de diffusion). OMNIX ne diffuse
 * aucun flux vidéo de film/série : voir la fiche détail pour les liens
 * « Où regarder » vers les plateformes officielles.
 */

function Poster({ it }: { it: TmdbItem }) {
  const src = tmdb.poster(it.poster_path);
  return (
    <Link href={`/films/${it.media_type || 'movie'}/${it.id}`} className="chan" style={{ textAlign: 'left' }}>
      {src ? <img src={src} alt="" loading="lazy" style={{ aspectRatio: '2/3', objectFit: 'cover' }} /> : <span className="ph"><Icon n="video" size={32} /></span>}
      <small>{tmdb.title(it)} {tmdb.year(it) && <span className="muted">({tmdb.year(it)})</span>}</small>
    </Link>
  );
}

export default function Films() {
  const { user } = useRequireAuth();
  const [tab, setTab] = useState<'movie' | 'tv'>('movie');
  const [q, setQ] = useState('');
  const [items, setItems] = useState<TmdbItem[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!user) return;
    setItems(null); setErr('');
    const run = q.trim() ? tmdb.search(tab, q.trim()).then((r) => r.results) : tmdb.trending(tab as MediaType);
    run.then(setItems).catch((e) => setErr(e.message));
  }, [user, tab, q]);

  if (!user) return null;
  return (
    <>
      <h1>Films & séries</h1>
      <p className="muted">Découverte via TMDB — pour regarder, chaque fiche renvoie vers les plateformes légales disponibles.</p>
      <div className="tabs" style={{ marginBottom: 12 }}>
        <button className={tab === 'movie' ? 'on' : ''} onClick={() => setTab('movie')}>Films</button>
        <button className={tab === 'tv' ? 'on' : ''} onClick={() => setTab('tv')}>Séries</button>
      </div>
      <input placeholder="Rechercher un titre" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />
      {err && <p className="err">{err}</p>}
      {items === null && !err && <p className="muted">Chargement…</p>}
      {items?.length === 0 && <p className="muted">Aucun résultat.</p>}
      <div className="grid">{items?.map((it) => <Poster key={it.id} it={{ ...it, media_type: tab }} />)}</div>
    </>
  );
}
