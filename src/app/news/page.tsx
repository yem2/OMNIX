'use client';
import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icons';
import { api, ago } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';

// Les flux RSS datent en RFC 822 (« Tue, 16 Dec 2026 10:00:00 GMT »), les flux Atom en
// ISO 8601 : on accepte les deux et on renvoie '' si la date est illisible.
const agoNews = (d?: string | null) => {
  if (!d) return '';
  const t = Date.parse(d);
  if (!Number.isFinite(t)) return '';
  const diff = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (diff < 1) return 'à l’instant';
  if (diff < 60) return `il y a ${diff} min`;
  const h = Math.round(diff / 60); if (h < 24) return `il y a ${h} h`;
  const j = Math.round(h / 24); return `il y a ${j} j`;
};
type Item = { id: string; titre: string; resume?: string; source: string; rubrique: string; url: string; image?: string | null; publie?: string | null; videoId?: string | null; type?: string };
type Src = { id: string; nom: string; rubrique: string };

export default function News() {
  const { user } = useRequireAuth();
  const [items, setItems] = useState<Item[] | null>(null);
  const [sources, setSources] = useState<Src[]>([]);
  const [rubriques, setRubriques] = useState<string[]>([]);
  const [rub, setRub] = useState('');
  const [src, setSrc] = useState('');
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [selected, setSelected] = useState<Item | null>(null);

  const load = () => {
    setErr('');
    api<any>(E.newsItems, { query: { rubrique: rub || undefined, source: src || undefined, q: q || undefined } })
      .then((r) => { setItems(Array.isArray(r?.items) ? r.items : []); setSources(Array.isArray(r?.sources) ? r.sources : []); setRubriques(Array.isArray(r?.rubriques) ? r.rubriques : []); })
      .catch((e: any) => { setItems([]); setErr('Actualités indisponibles : ' + (e?.message || 'erreur')); });
  };
  useEffect(() => { if (user) load(); }, [user, rub, src]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => (items || []).filter((i) => !q || `${i.titre} ${i.resume || ''}`.toLowerCase().includes(q.toLowerCase())), [items, q]);
  if (!user) return null;
  return (
    <>
      <h1>Actualités</h1>
      <p className="muted" style={{ fontSize: 13, marginTop: -4 }}>
        Articles et vidéos récents d’Africanews, RFI Afrique, France 24, BBC Afrique, Équinoxe TV et Canal 2 International. Les contenus restent dans OMNIX.
      </p>
      <div className="tabs" style={{ marginBottom: 10, flexWrap: 'wrap' }}>
        <button className={rub === '' ? 'on' : ''} onClick={() => setRub('')}>Tout</button>
        {rubriques.map((r) => <button key={r} className={rub === r ? 'on' : ''} onClick={() => setRub(r)}>{r}</button>)}
      </div>
      <div className="row" style={{ marginBottom: 10 }}>
        <input placeholder="Rechercher dans les titres…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={src} onChange={(e) => setSrc(e.target.value)} style={{ maxWidth: 170 }}>
          <option value="">Toutes les sources</option>
          {sources.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}
        </select>
        <button className="btn ghost" onClick={load}><Icon n="refresh" size={16} /></button>
      </div>
      {err && <p className="err">{err}</p>}
      {items === null && <p className="muted">Chargement des actualités…</p>}
      {items && items.length === 0 && !err && <p className="muted">Aucune actualité disponible pour l’instant.</p>}
      <div style={{ display: 'grid', gap: 10 }}>
        {filtered.map((it) => (
          <button key={it.id} type="button" onClick={() => setSelected(it)} className="card row" style={{ width: '100%', textAlign: 'left', alignItems: 'flex-start', gap: 12, cursor: 'pointer' }}>
            {it.image && <img src={it.image} alt="" loading="lazy" referrerPolicy="no-referrer" style={{ width: 84, height: 60, objectFit: 'cover', borderRadius: 8, flex: '0 0 auto', background: 'var(--field)' }} onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <b style={{ fontSize: 14, display: 'block', lineHeight: 1.3 }}>{it.titre}</b>
              {it.resume && <small className="muted" style={{ display: 'block', marginTop: 2 }}>{it.resume.slice(0, 220)}{it.resume.length > 220 ? '…' : ''}</small>}
              <small className="muted" style={{ fontSize: 11 }}>{it.source} · {it.rubrique}{it.publie ? ` · ${agoNews(it.publie)}` : ''}</small>
            </div>
          </button>
        ))}
      </div>
      {selected && <div className="sheet" role="dialog" aria-modal="true" aria-label={selected.titre} onClick={() => setSelected(null)}><div className="sheet-in news-reader" onClick={(e) => e.stopPropagation()}>
        <button className="btn ghost" style={{ justifySelf: 'end' }} onClick={() => setSelected(null)}>Fermer ✕</button>
        {selected.videoId && <div className="home-news-frame"><iframe src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(selected.videoId)}?autoplay=1&mute=1&playsinline=1&rel=0`} title={`${selected.source} — ${selected.titre}`} allow="autoplay; encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div>}
        {selected.image && !selected.videoId && <img src={selected.image} alt="" style={{ width: '100%', maxHeight: 260, objectFit: 'cover', borderRadius: 12 }} />}
        <h2>{selected.titre}</h2><small className="muted">{selected.source} · {selected.rubrique}{selected.publie ? ` · ${agoNews(selected.publie)}` : ''}</small>
        <p className="news-reader-copy">{(selected.resume || 'Aucun résumé n’est disponible pour cette publication.').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"')}</p>
        {!selected.videoId && <small className="muted">Résumé du flux éditorial affiché dans OMNIX. L’article complet n’est pas disponible en lecture intégrée par cette source.</small>}
      </div></div>}
    </>
  );
}
