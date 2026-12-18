'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icons';
import Artwork from '@/components/Artwork';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';

type Album = { id: string; archiveId: string; title: string; artist?: string | null; category: string; license?: string | null; description?: string | null; thumbnail?: string; createdAt?: string | null; sort?: number };
type Track = { index: number; name: string; title: string; url: string; duration?: number | null; format?: string | null; size?: number | null };

const addedDate = (iso?: string | null) => iso && Number.isFinite(Date.parse(iso)) ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const fmt = (s?: number | null) => {
  if (!s) return '';
  const m = Math.floor(s / 60), r = Math.round(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
};

export default function Music() {
  const { user } = useRequireAuth();
  const [items, setItems] = useState<Album[] | null>(null);
  const [cats, setCats] = useState<string[]>([]);
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [album, setAlbum] = useState<Album | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [cur, setCur] = useState<{ album: Album; track: Track } | null>(null);
  const [continuous, setContinuous] = useState(true);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (!user) return;
    api<any>(E.musicItems)
      .then((r) => { setItems(Array.isArray(r?.items) ? r.items : []); setCats(Array.isArray(r?.categories) ? r.categories : []); })
      .catch((e: any) => { setItems([]); setErr('Catalogue musique indisponible : ' + (e?.message || 'erreur')); });
  }, [user]);

  const shown = useMemo(() => (items || []).filter((a) => (!cat || a.category === cat) && (!q || `${a.title} ${a.artist || ''} ${a.description || ''}`.toLowerCase().includes(q.toLowerCase()))).slice().sort((a, b) => {
    const dateDiff = Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '');
    return Number.isFinite(dateDiff) && dateDiff !== 0 ? dateDiff : (a.sort || 0) - (b.sort || 0);
  }), [items, cat, q]);

  const playTrack = async (al: Album, t: Track) => {
    setCur({ album: al, track: t });
    setTimeout(() => { const a = audioRef.current; if (a) { a.load(); a.play().catch(() => {}); } }, 30);
  };
  const openAlbum = async (al: Album) => {
    setErr(''); setBusy(al.id); setAlbum(al); setTracks([]);
    try {
      const r = await api<any>(E.musicTracks(al.id));
      const tr: Track[] = Array.isArray(r?.tracks) ? r.tracks : [];
      setTracks(tr);
      if (tr.length) await playTrack(al, tr[0]);
      else setErr('Aucune piste lisible pour cet album.');
    } catch (e: any) { setErr(`Album « ${al.title} » : ${e?.message || 'erreur'}`); }
    finally { setBusy(''); }
  };
  const next = async () => {
    if (!cur) return;
    const i = tracks.findIndex((t) => t.index === cur.track.index);
    const n = tracks[i + 1];
    if (n) return playTrack(cur.album, n);
    // Album fini : enchaîner sur l'album suivant de la liste affichée (lecture continue).
    const list = shown.length ? shown : items || [];
    const j = list.findIndex((a) => a.id === cur.album.id);
    const al = list[j + 1];
    if (al) await openAlbum(al);
  };

  if (!user) return null;
  return (
    <>
      <h1>Musique &amp; audio</h1>
      <p className="muted" style={{ fontSize: 13, marginTop: -4 }}>
        Musique et livres audio libres ou autorisés, lus depuis Internet Archive. Les ajouts les plus récents au catalogue OMNIX apparaissent d’abord ; cela ne signifie pas nécessairement une sortie musicale récente.
      </p>

      {cur && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ width: 64, flex: '0 0 auto' }}><Artwork src={cur.album.thumbnail} title={cur.album.title} kind="music" ratio="1 / 1" /></span>
            <div style={{ flex: 1, minWidth: 180 }}>
              <b style={{ display: 'block' }}>{cur.track.title}</b>
              <small className="muted">{cur.album.title}{cur.album.artist ? ` — ${cur.album.artist}` : ''}</small>
            </div>
            <button className="btn ghost" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => { setCur(null); setAlbum(null); setTracks([]); audioRef.current?.pause(); }}>Fermer</button>
          </div>
          <audio ref={audioRef} controls autoPlay style={{ width: '100%', marginTop: 10 }}
            src={cur.track.url}
            onEnded={() => { if (continuous) next(); }}
            onError={() => setErr('Lecture audio interrompue — vérifiez votre connexion puis réessayez.')} />
          <div className="row" style={{ marginTop: 8 }}>
            <label className="row" style={{ gap: 6, fontSize: 12, flex: 1 }}>
              <input type="checkbox" checked={continuous} onChange={(e) => setContinuous(e.target.checked)} style={{ width: 'auto' }} />
              Lecture continue (enchaîner les albums)
            </label>
            <button className="btn ghost" onClick={next}><Icon n="play" size={16} /> Suivant</button>
          </div>
        </div>
      )}

      {album && tracks.length > 0 && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <b style={{ fontSize: 14 }}>{album.title} — {tracks.length} piste{tracks.length > 1 ? 's' : ''}</b>
            <button className="btn ghost" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => { setAlbum(null); setTracks([]); }}>Réduire</button>
          </div>
          <div style={{ display: 'grid', gap: 4, maxHeight: 280, overflowY: 'auto', marginTop: 8 }}>
            {tracks.map((t) => (
              <button key={t.index + t.name} className={'btn ' + (cur?.track.index === t.index && cur?.album.id === album.id ? '' : 'ghost')}
                style={{ justifyContent: 'space-between', display: 'flex', fontSize: 12, padding: '7px 10px' }}
                onClick={() => playTrack(album, t)}>
                <span style={{ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.index}. {t.title}</span>
                <span className="muted">{fmt(t.duration)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {err && <div className="card" role="alert"><p className="err">{err}</p><button className="btn ghost" onClick={() => { setErr(''); setItems(null); api<any>(E.musicItems).then((r) => { setItems(Array.isArray(r?.items) ? r.items : []); setCats(Array.isArray(r?.categories) ? r.categories : []); }).catch((e: any) => { setItems([]); setErr('Catalogue musique indisponible : ' + (e?.message || 'erreur')); }); }}>Réessayer le catalogue</button></div>}

      <div className="tabs" style={{ marginBottom: 10, flexWrap: 'wrap' }}>
        <button className={cat === '' ? 'on' : ''} onClick={() => setCat('')}>Tout</button>
        {cats.map((c) => <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>)}
      </div>
      <div className="row" style={{ marginBottom: 10 }}>
        <input placeholder="Rechercher un album, un artiste…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {items === null && <p className="muted">Chargement…</p>}
      {items && items.length === 0 && !err && <p className="muted">Aucun album disponible pour l’instant.</p>}
      {items && items.length > 0 && shown.length === 0 && <p className="muted">Aucun album ne correspond à votre recherche.</p>}

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))' }}>
        {shown.map((al) => (
          <button key={al.id} className="chan" onClick={() => openAlbum(al)} disabled={busy === al.id} style={{ textAlign: 'left', justifyItems: 'stretch' }}>
            <Artwork src={al.thumbnail} title={al.title} kind="music" ratio="1 / 1" />
            <b style={{ fontSize: 12.5, lineHeight: 1.25 }}>{al.title}</b>
            <small style={{ fontSize: 11, color: 'var(--mut)' }}>{al.artist || 'Artiste inconnu'}</small>
            <small style={{ fontSize: 10.5, color: 'var(--mut)' }}>{busy === al.id ? 'Chargement…' : al.category}</small>
            {addedDate(al.createdAt) && <small className="catalog-added">Ajout OMNIX · {addedDate(al.createdAt)}</small>}
          </button>
        ))}
      </div>
    </>
  );
}
