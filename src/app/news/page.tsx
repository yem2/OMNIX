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
        Articles et vidéos récents d’Africanews, RFI Afrique, France 24, BBC Afrique, Équinoxe TV et Canal 2 International. Les publications vidéo ouvrent la chaîne officielle.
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
          <a key={it.id} href={it.url} target="_blank" rel="noreferrer noopener" className="card row" style={{ alignItems: 'flex-start', gap: 12, textDecoration: 'none' }}>
            {it.image && <img src={it.image} alt="" loading="lazy" referrerPolicy="no-referrer" style={{ width: 84, height: 60, objectFit: 'cover', borderRadius: 8, flex: '0 0 auto', background: 'var(--field)' }} onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <b style={{ fontSize: 14, display: 'block', lineHeight: 1.3 }}>{it.titre}</b>
              {it.resume && <small className="muted" style={{ display: 'block', marginTop: 2 }}>{it.resume.slice(0, 220)}{it.resume.length > 220 ? '…' : ''}</small>}
              <small className="muted" style={{ fontSize: 11 }}>{it.source} · {it.rubrique}{it.publie ? ` · ${agoNews(it.publie)}` : ''}</small>
            </div>
          </a>
        ))}
      </div>
    </>
  );
}
