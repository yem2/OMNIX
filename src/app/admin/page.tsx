'use client';
import { useCallback, useEffect, useState } from 'react';
import Icon from '@/components/Icons';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import { BRAND } from '@/lib/brand';

type Stats = { users: number; conversations: number; messages: number; broadcasts: number };
type AU = { id: string; username?: string; firstName?: string; lastName?: string; avatarUrl?: string | null; conversations?: number };
type BC = { id: string; title: string; body: string; createdAt: string };
type Settings = { maintenance?: boolean; signupOpen?: boolean; broadcastBanner?: boolean };

export default function Admin() {
  const { user } = useRequireAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<AU[]>([]);
  const [bcs, setBcs] = useState<BC[]>([]);
  const [set, setSet] = useState<Settings>({});
  const [err, setErr] = useState('');
  const [title, setTitle] = useState(''); const [body, setBody] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const [s, u, b, st] = await Promise.all([
        api<any>(E.adminStats), api<any>(E.adminUsers), api<any>(E.adminBroadcasts), api<any>(E.adminSettings),
      ]);
      setStats(s); setUsers(Array.isArray(u) ? u : []); setBcs(Array.isArray(b) ? b : []); setSet(st || {});
    } catch (e: any) { setErr(e.message || 'Accès refusé'); }
  }, []);
  useEffect(() => { if (user) load(); }, [user, load]);

  const broadcast = async (e: React.FormEvent) => {
    e.preventDefault(); if (!title.trim() || !body.trim()) return;
    try { await api(E.adminBroadcasts, { method: 'POST', body: { title, body } }); setTitle(''); setBody(''); load(); }
    catch (e: any) { setErr(e.message); }
  };
  const toggle = async (k: keyof Settings) => { const next = { ...set, [k]: !set[k] }; setSet(next); try { await api(E.adminSettings, { method: 'PUT', body: next }); } catch (e: any) { setErr(e.message); } };

  if (err && !stats) return <p className="err muted">{err}</p>;
  if (!stats) return <p className="muted">Chargement…</p>;

  const cards = [
    { k: 'users', label: 'Utilisateurs', v: stats.users, icon: 'user' },
    { k: 'conversations', label: 'Conversations', v: stats.conversations, icon: 'chat' },
    { k: 'messages', label: 'Messages', v: stats.messages, icon: 'comment' },
    { k: 'broadcasts', label: 'Annonces', v: stats.broadcasts, icon: 'fire' },
  ];

  return (
    <div style={{ maxWidth: 980, margin: '0 auto' }}>
      <div className="row" style={{ justifyContent: 'space-between', margin: '4px 0 14px' }}>
        <h1 style={{ margin: 0 }}>Super Admin · {BRAND.short}</h1>
        <button className="btn ghost" onClick={load}><Icon n="refresh" size={18} /> Actualiser</button>
      </div>
      {err && <p className="err muted">{err}</p>}

      <section className="card" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', display: 'grid', gap: 12 }}>
        {cards.map((c) => (
          <div key={c.k} style={{ background: 'var(--field)', borderRadius: 14, padding: 16 }}>
            <div className="muted" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}><Icon n={c.icon} size={16} /> {c.label}</div>
            <b style={{ fontSize: 30, display: 'block', marginTop: 6 }}>{c.v}</b>
          </div>
        ))}
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 16, marginTop: 16 }} className="admin-grid">
        <section className="card">
          <h2>Utilisateurs</h2>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead><tr style={{ textAlign: 'left', color: 'var(--mut)' }}><th style={th}>ID</th><th style={th}>Nom</th><th style={th}>Conversations</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} style={{ borderTop: '1px solid var(--line)' }}>
                    <td style={td}><code style={{ fontSize: 12 }}>{u.id}</code></td>
                    <td style={td}>{[u.firstName, u.lastName].filter(Boolean).join(' ') || u.username || '—'}</td>
                    <td style={td}>{u.conversations ?? 0}</td>
                  </tr>
                ))}
                {users.length === 0 && <tr><td style={td} colSpan={3} className="muted">Aucun utilisateur pour l’instant.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <section className="card">
            <h2>Nouvelle annonce</h2>
            <form onSubmit={broadcast} style={{ display: 'grid', gap: 8 }}>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre" maxLength={120} />
              <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Message diffusé à tous les utilisateurs" rows={4} />
              <button className="btn" disabled={!title.trim() || !body.trim()}>Diffuser</button>
            </form>
            <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
              {bcs.slice(0, 4).map((b) => (
                <div key={b.id} style={{ background: 'var(--field)', borderRadius: 10, padding: 10 }}>
                  <b style={{ fontSize: 13 }}>{b.title}</b>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--mut)' }}>{b.body}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <h2>Paramètres plateforme</h2>
            <div style={{ display: 'grid', gap: 10 }}>
              <Toggle label="Mode maintenance" on={!!set.maintenance} onClick={() => toggle('maintenance')} />
              <Toggle label="Inscriptions ouvertes" on={!!set.signupOpen} onClick={() => toggle('signupOpen')} />
              <Toggle label="Bannière d’annonces" on={!!set.broadcastBanner} onClick={() => toggle('broadcastBanner')} />
            </div>
          </section>
        </div>
      </div>
      <p className="foot">Super Admin {BRAND.short} — backend auto-hébergé (server/api.mjs).</p>
    </div>
  );
}

const th: React.CSSProperties = { padding: '8px 6px', fontWeight: 600, fontSize: 12, textTransform: 'uppercase', letterSpacing: '.4px' };
const td: React.CSSProperties = { padding: '8px 6px' };
function Toggle({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', background: 'var(--field)', border: 0, borderRadius: 10, padding: '10px 12px', cursor: 'pointer', color: 'var(--txt)' }}>
      <span>{label}</span>
      <span style={{ width: 42, height: 24, borderRadius: 12, background: on ? 'var(--a)' : 'var(--line)', position: 'relative', transition: 'background .15s' }}>
        <span style={{ position: 'absolute', top: 2, left: on ? 20 : 2, width: 20, height: 20, borderRadius: '50%', background: '#fff', transition: 'left .15s' }} />
      </span>
    </button>
  );
}
