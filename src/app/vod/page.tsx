'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icons';
import Player from '@/components/Player';
import Artwork from '@/components/Artwork';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';

type Item = {
  id: string; archiveId: string; title: string; category: string; kind: string;
  year?: number | null; license?: string | null; description?: string | null;
  thumbnail?: string; ageGated?: boolean; createdAt?: string | null; sort?: number;
};
type Ep = { index: number; name: string; url: string; duration?: number | null };

const PAGE = 60;
const addedDate = (iso?: string | null) => iso && Number.isFinite(Date.parse(iso)) ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const fmtDur = (s?: number | null) => {
  if (!s) return '';
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
};

export default function Vod() {
  const { user } = useRequireAuth();
  const [items, setItems] = useState<Item[] | null>(null);
  const [cats, setCats] = useState<string[]>([]);
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [max, setMax] = useState(PAGE);
  const [err, setErr] = useState('');
  const [adultOk, setAdultOk] = useState(false);
  const [now, setNow] = useState<{ item: Item; url: string; eps?: Ep[]; ep?: number } | null>(null);
  const [loadingId, setLoadingId] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => { try { setAdultOk(localStorage.getItem('omnix.vod18') === '1'); } catch {} }, []);
  useEffect(() => {
    if (!user) return;
    api<any>(E.vodItems, { query: adultOk ? { adult: '1' } : undefined })
      .then((r) => { setItems(Array.isArray(r?.items) ? r.items : []); setCats(Array.isArray(r?.categories) ? r.categories : []); })
      .catch((e: any) => { setItems([]); setErr('Catalogue VOD indisponible : ' + (e?.message || 'erreur')); });
  }, [user, adultOk]);

  const isAdult = (it: Item) => it.ageGated || /18\+\s*$/.test(it.category || '');
  const visible = useMemo(() => (items || []).filter((it) => !isAdult(it) || adultOk).slice().sort((a, b) => {
    const dateDiff = Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '');
    return Number.isFinite(dateDiff) && dateDiff !== 0 ? dateDiff : (a.sort || 0) - (b.sort || 0);
  }), [items, adultOk]);
  const countByCat = useMemo(() => visible.reduce<Record<string, number>>((a, it) => { a[it.category] = (a[it.category] || 0) + 1; return a; }, {}), [visible]);
  const shown = useMemo(() => visible.filter((it) => (!cat || it.category === cat) && (!q || `${it.title} ${it.description || ''}`.toLowerCase().includes(q.toLowerCase()))), [visible, cat, q]);
  useEffect(() => { setMax(PAGE); }, [cat, q]);

  const unlockAdult = () => {
    if (typeof window !== 'undefined' && !window.confirm('Cette section contient des films classiques réservés aux adultes (18 ans et plus). Confirmez que vous avez 18 ans ou plus.')) return;
    setAdultOk(true);
    try { localStorage.setItem('omnix.vod18', '1'); } catch {}
  };

  const play = async (it: Item, episode?: number) => {
    setErr(''); setLoadingId(it.id);
    try {
      const adult = it.ageGated || /18\+\s*$/.test(it.category || '');
      const r = await api<any>(E.vodResolve(it.id), { body: { ...(episode !== undefined ? { episode } : {}), ...(adult ? { adultConfirmed: true } : {}) } });
      if (!r?.url) throw new Error('Aucune source lisible');
      setNow({ item: it, url: r.url, eps: Array.isArray(r.episodes) ? r.episodes : undefined, ep: r.episode || episode || 1 });
      setTimeout(() => wrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (e: any) {
      setErr(`Lecture impossible pour « ${it.title} » : ${e?.message || 'erreur'}`);
    } finally { setLoadingId(''); }
  };

  if (!user) return null;
  return (
    <>
      <h1>Films, séries &amp; anime</h1>
      <p className="muted" style={{ fontSize: 13, marginTop: -4 }}>
        Films, séries et animation vérifiés pour leur lecture sans DRM depuis Internet Archive. Les ajouts les plus récents au catalogue OMNIX apparaissent d’abord ; les dates des œuvres restent indiquées séparément.
      </p>

      <div ref={wrapRef}>
        {now && (
          <div className="card" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <b>{now.item.title}{now.ep ? ` — épisode ${now.ep}` : ''}</b>
              <button className="btn ghost" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => setNow(null)}>Fermer</button>
            </div>
            <Player src={now.url} chanKey={now.url} poster={now.item.thumbnail} />
            {now.item.description && <small className="muted">{now.item.description}</small>}
            {now.eps && now.eps.length > 1 && (
              <div style={{ display: 'grid', gap: 6 }}>
                <b style={{ fontSize: 13 }}>Épisodes ({now.eps.length})</b>
                <div style={{ display: 'grid', gap: 4, maxHeight: 220, overflowY: 'auto' }}>
                  {now.eps.map((ep) => (
                    <button key={ep.index} className={'btn ' + (now.ep === ep.index ? '' : 'ghost')}
                      style={{ justifyContent: 'space-between', display: 'flex', fontSize: 12, padding: '7px 10px' }}
                      onClick={() => play(now.item, ep.index)}>
                      <span style={{ textAlign: 'left' }}>{ep.index}. {ep.name}</span>
                      <span className="muted">{fmtDur(ep.duration)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {err && <div className="card" role="alert"><p className="err">{err}</p><button className="btn ghost" onClick={() => { setErr(''); setItems(null); api<any>(E.vodItems, { query: adultOk ? { adult: '1' } : undefined }).then((r) => { setItems(Array.isArray(r?.items) ? r.items : []); setCats(Array.isArray(r?.categories) ? r.categories : []); }).catch((e: any) => { setItems([]); setErr('Catalogue VOD indisponible : ' + (e?.message || 'erreur')); }); }}>Réessayer le catalogue</button></div>}

      <div className="row" style={{ marginBottom: 10 }}>
        <input placeholder="Rechercher un film, une série, un anime…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {/* Rubriques : chaque univers (Films, Action & Aventure, Séries, Animation, Anime, Documentaires, Classiques 18+) est visible avec son compteur. */}
      <div className="tabs" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
        <button className={cat === '' ? 'on' : ''} onClick={() => setCat('')}>Tout{visible.length ? ` (${visible.length})` : ''}</button>
        {cats.map((c) => {
          const locked = /18\+\s*$/.test(c) && !adultOk;
          const n = countByCat[c] || 0;
          return (
            <button key={c} className={cat === c ? 'on' : ''} onClick={() => (locked ? unlockAdult() : setCat(c))}>
              {c}{locked ? ' 🔒' : n ? ` (${n})` : ''}
            </button>
          );
        })}
      </div>

      {cats.includes('Classiques 18+') && !adultOk && (
        <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <small className="muted" style={{ margin: 0 }}>Les classiques 18+ (films d’exploitation vintage du domaine public) sont masqués par défaut.</small>
          <button className="btn ghost" onClick={unlockAdult}>J’ai 18 ans ou plus — afficher</button>
        </div>
      )}

      {items === null && <p className="muted">Chargement…</p>}
      {items && items.length === 0 && !err && <p className="muted">Aucune œuvre disponible pour l’instant.</p>}
      {items && items.length > 0 && shown.length === 0 && <p className="muted">Aucune œuvre ne correspond à votre recherche.</p>}

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))' }}>
        {shown.slice(0, max).map((it) => (
          <button key={it.id} className="chan" onClick={() => play(it)} disabled={loadingId === it.id} style={{ textAlign: 'left', justifyItems: 'stretch' }}>
            <span className="media-art-wrap">
              <Artwork src={it.thumbnail} title={it.title} kind="film" ratio="2 / 3" />
              {it.kind === 'series' && <span className="art-badge">SÉRIE</span>}
            </span>
            <b style={{ fontSize: 12.5, lineHeight: 1.25 }}>{it.title}</b>
            <small style={{ fontSize: 11, color: 'var(--mut)' }}>
              {it.category}{it.year ? ` · ${it.year}` : ''}{it.kind === 'short' ? ' · court' : ''}
            </small>
            {addedDate(it.createdAt) && <small className="catalog-added">Ajout OMNIX · {addedDate(it.createdAt)}</small>}
            <small style={{ fontSize: 10.5, color: 'var(--mut)' }}>{loadingId === it.id ? 'Chargement…' : it.license || 'Domaine public'}</small>
          </button>
        ))}
      </div>
      {shown.length > max && <p style={{ textAlign: 'center' }}><button className="btn ghost" onClick={() => setMax(max + PAGE)}>Voir plus ({shown.length - max})</button></p>}
    </>
  );
}
