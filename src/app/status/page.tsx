'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ago } from '@/lib/api';
import { E } from '@/lib/endpoints';
import Icon from '@/components/Icons';

type CH = { id: string; name?: string; category?: string | null; status?: string; playUrl?: string; active?: boolean; last_error?: string | null; checked_at?: string | null };
const HEALTH: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  working: { label: 'Fonctionne', color: '#15803d', bg: '#e9f8ef', dot: '#22c55e' },
  broken: { label: 'En erreur', color: '#be123c', bg: '#fdeaee', dot: '#ef2f4b' },
  unavailable: { label: 'Indisponible', color: '#7a7694', bg: 'var(--field)', dot: '#9b2cf0' },
  unknown: { label: 'Non vérifié', color: '#b45309', bg: '#fef3e2', dot: '#b45309' },
};
type H = 'working' | 'broken' | 'unavailable' | 'unknown';
const hStatus = (c: CH): H => { const s = c.status; return (s === 'active' || !s || !HEALTH[s as H]) ? 'unknown' : (s as H); };

type VStatus = { total: number; byCategory: Record<string, number> };
export default function StatusPage() {
  const [chs, setChs] = useState<CH[] | null>(null);
  const [vod, setVod] = useState<VStatus | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api<any>(E.publicChannelCatalog).then((r) => setChs(Array.isArray(r) ? r : [])).catch((e) => setErr(e?.message || 'Indisponible'));
    api<any>(E.publicVodStatus).then((r) => setVod(r && typeof r.total === 'number' ? r : null)).catch(() => {});
  }, []);

  const counts = { working: 0, broken: 0, unavailable: 0, unknown: 0 };
  (chs || []).forEach((c) => { counts[hStatus(c)]++; });
  const incidents = counts.broken + counts.unavailable;

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 12px 48px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <span style={{ width: 36, height: 36, borderRadius: 11, background: 'var(--grad)', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 800, fontSize: 18 }}>O</span>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>État du service OMNIX</div>
          <div className="muted" style={{ fontSize: 12 }}>Disponibilité des chaînes en direct</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 14, marginBottom: 16, background: incidents ? '#fff6f8' : '#eafaf0', border: '1px solid ' + (incidents ? '#f3c6cf' : '#bfe9cd') }}>
        <span style={{ fontSize: 22 }}>{incidents ? '⚠️' : '✅'}</span>
        <div style={{ fontWeight: 600, fontSize: 14 }}>{incidents ? `${incidents} chaîne(s) en perturbation` : 'Tous les services fonctionnent'}</div>
      </div>

      <section className="acgrid" style={{ marginBottom: 18 }}>
        {(['working', 'broken', 'unavailable', 'unknown'] as const).map((k) => (
          <div key={k} className="kpi">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--mut)', fontSize: 13, fontWeight: 600 }}><span className="dot" style={{ background: HEALTH[k].dot }} /> {HEALTH[k].label}</div>
            <b style={{ fontSize: 30, display: 'block', margin: '8px 0 2px' }}>{counts[k]}</b>
          </div>
        ))}
      </section>

      <h2 style={{ fontSize: 16, margin: '4px 0 10px', display: 'flex', alignItems: 'center', gap: 8 }}><Icon n="tv" size={18} /> Chaînes ({chs?.length ?? 0})</h2>
      {err && <p className="err muted">{err}</p>}
      {!chs && <p className="muted">Chargement…</p>}
      {chs && chs.length === 0 && <p className="muted">Aucune chaîne configurée.</p>}
      <div style={{ display: 'grid', gap: 10 }}>
        {(chs || []).map((c) => {
          const h = HEALTH[hStatus(c)];
          return (
            <div key={c.id} className="card" style={{ padding: 14, display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
                <div style={{ minWidth: 0 }}><b style={{ fontSize: 15 }}>{c.name || 'Sans nom'}</b> {c.category && <span className="muted" style={{ fontSize: 12 }}>· {c.category}</span>}</div>
                <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 9px', borderRadius: 10, background: h.bg, color: h.color, whiteSpace: 'nowrap', flex: 'none' }}>{h.label}</span>
              </div>
              {c.last_error && hStatus(c) !== 'working' && <p className="err" style={{ fontSize: 12, margin: 0 }}>⚠ {c.last_error}</p>}
              {c.checked_at && <p className="muted" style={{ fontSize: 11, margin: 0 }}>Vérifié {ago(c.checked_at)}</p>}
            </div>
          );
        })}
      </div>

      {vod && (
        <>
          <h2 style={{ fontSize: 16, margin: '22px 0 10px', display: 'flex', alignItems: 'center', gap: 8 }}><Icon n="play" size={18} /> Catalogue VOD ({vod.total})</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {Object.entries(vod.byCategory || {}).map(([c, n]) => (
              <span key={c} style={{ fontSize: 12, fontWeight: 600, padding: '6px 11px', borderRadius: 10, background: 'var(--field)', color: 'var(--txt)' }}>{c} : {n}</span>
            ))}
          </div>
          <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Œuvres du domaine public / licence libre (archive.org), sans DRM. Les catalogues payants (Crunchyroll, Canal+ VOD) ne sont pas intégrés.</p>
        </>
      )}

      <p className="foot">
        Page publique — OMNIX<br />
        <Link href="/">Retour à l’accueil</Link>
      </p>
    </div>
  );
}
