'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRequireAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { E } from '@/lib/endpoints';

type VodItem = {
  id: string; title: string; category: string; kind: 'movie' | 'series' | 'short';
  year: number | null; license: string | null; description: string | null;
  thumbnail: string; ageGated: boolean;
};
type Episode = { index: number; name: string; url: string };

/**
 * OMNIX VOD — films, séries, animation et anime du domaine public (archive.org),
 * déjà géré côté serveur (server/vod-default.mjs, server/vod-archive.mjs) mais
 * sans aucune page pour le consommer. Les œuvres « 18+ » restent masquées tant
 * que l'avertissement n'est pas confirmé (contrôle appliqué aussi côté serveur).
 */
export default function Vod() {
  const { user } = useRequireAuth();
  const [categories, setCategories] = useState<string[]>([]);
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [items, setItems] = useState<VodItem[] | null>(null);
  const [showAdult, setShowAdult] = useState(false);
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [err, setErr] = useState('');

  const [playing, setPlaying] = useState<{ item: VodItem; url: string; episodes?: Episode[]; episode?: number } | null>(null);
  const [resolveErr, setResolveErr] = useState('');

  useEffect(() => {
    if (!user) return;
    setItems(null); setErr('');
    api<{ categories: string[]; items: VodItem[] }>(E.vodItems, { query: { category: cat || undefined, q: q || undefined, adult: showAdult ? '1' : undefined } })
      .then((r) => { setCategories(r.categories); setItems(r.items); })
      .catch((e) => setErr(e.message));
  }, [user, cat, q, showAdult]);

  const filtered = useMemo(() => items ?? [], [items]);

  async function play(item: VodItem, episode?: number) {
    setResolveErr(''); setPlaying(null);
    if (item.ageGated && !adultConfirmed) {
      if (!confirm('Cette œuvre est classée 18+. Confirmer avoir au moins 18 ans pour la lire ?')) return;
      setAdultConfirmed(true);
    }
    try {
      const r = await api<{ url: string; episodes?: Episode[]; episode?: number }>(E.vodResolve(item.id), { method: 'POST', body: { episode, adultConfirmed: item.ageGated ? true : undefined } });
      setPlaying({ item, url: r.url, episodes: r.episodes, episode: r.episode });
    } catch (e: any) { setResolveErr(e.message || 'Lecture impossible'); }
  }

  if (!user) return null;

  return (
    <>
      <h1>Films & séries</h1>
      <p className="muted">Catalogue domaine public / licence libre (archive.org) — films, séries, animation, anime, documentaires.</p>

      {playing && (
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <b>{playing.item.title}{playing.episode ? ` — épisode ${playing.episode}` : ''}</b>
            <button className="btn ghost" onClick={() => setPlaying(null)}>Fermer</button>
          </div>
          <video key={playing.url} src={playing.url} controls autoPlay style={{ width: '100%', borderRadius: 10, marginTop: 8 }} />
          {resolveErr && <p className="err">{resolveErr}</p>}
          {playing.episodes && playing.episodes.length > 1 && (
            <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {playing.episodes.map((e) => (
                <button key={e.index} className={'btn ghost' + (playing.episode === e.index ? ' on' : '')} style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => play(playing.item, e.index)}>
                  Ép. {e.index}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="tabs" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
        <button className={cat === '' ? 'on' : ''} onClick={() => setCat('')}>Tout</button>
        {categories.filter((c) => !/18\+\s*$/.test(c)).map((c) => (
          <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>
        ))}
      </div>
      <input placeholder="Rechercher un titre" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 8 }} />
      <label className="row" style={{ gap: 6, marginBottom: 12 }}>
        <input type="checkbox" checked={showAdult} onChange={(e) => setShowAdult(e.target.checked)} /> Afficher les classiques 18+ (confirmation demandée à la lecture)
      </label>

      {err && <p className="err">{err}</p>}
      {items === null && !err && <p className="muted">Chargement…</p>}
      {items?.length === 0 && <p className="muted">Aucun résultat.</p>}

      <div className="grid">
        {filtered.map((it) => (
          <button key={it.id} className="chan" style={{ textAlign: 'left' }} onClick={() => play(it)}>
            <img src={it.thumbnail} alt="" loading="lazy" style={{ aspectRatio: '2/3', objectFit: 'cover' }} onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
            <small>{it.title} {it.year && <span className="muted">({it.year})</span>}</small>
            {it.ageGated && <small style={{ color: '#e23' }}>18+</small>}
          </button>
        ))}
      </div>
    </>
  );
}
