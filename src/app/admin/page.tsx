'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icons';
import { api, ago } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import { BRAND } from '@/lib/brand';

type Stats = { users: number; conversations: number; messages: number; broadcasts: number; channels?: number };
type Metrics = { labels: string[]; messages: number[]; conversations: number[] };
type AU = { id: string; username?: string; firstName?: string; lastName?: string; avatarUrl?: string | null; conversations?: number };
type ACT = { id: string; conversation_id: string; sender_id: string; content: string; created_at: string; is_group?: boolean; conv_name?: string | null; first_name?: string | null; last_name?: string | null; username?: string | null };
type BC = { id: string; title: string; body: string; createdAt: string };
type CH = { id: string; name?: string; category?: string | null; original_url?: string | null; french_url?: string | null; has_original?: boolean; has_french?: boolean; status?: string; last_error?: string | null; checked_at?: string; created_at?: string };
type CR = { id: string; channel_name?: string; requested_url?: string | null; note?: string | null; language?: string; requester_id?: string | null; status?: string; created_at?: string };
type Settings = { maintenance?: boolean; signupOpen?: boolean; broadcastBanner?: boolean };
type Ch = { id: string; name: string; group?: string; logo?: string | null; playUrl: string; active?: boolean; sort?: number };
type Tab = 'overview' | 'clients' | 'tv' | 'channels' | 'broadcasts' | 'settings';

const nameOf = (u?: AU) => [u?.firstName, u?.lastName].filter(Boolean).join(' ') || u?.username || 'Utilisateur';
const initialsOf = (n?: string) => { const p = (n || '').trim().split(/\s+/); return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase() || '?'; };
const shortId = (id?: string) => (id ? (id.length > 16 ? id.slice(0, 10) + '…' : id) : '—');

export default function Admin() {
  const { user } = useRequireAuth();
  const [tab, setTab] = useState<Tab>('overview');
  const [stats, setStats] = useState<Stats | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [users, setUsers] = useState<AU[]>([]);
  const [activity, setActivity] = useState<ACT[]>([]);
  const [bcs, setBcs] = useState<BC[]>([]);
  const [channels, setChannels] = useState<CH[]>([]);
  const [requests, setRequests] = useState<CR[]>([]);
  const [set, setSet] = useState<Settings>({});
  const [err, setErr] = useState('');
  const [title, setTitle] = useState(''); const [body, setBody] = useState('');
  const [q, setQ] = useState('');
  const [cName, setCName] = useState(''); const [cCat, setCCat] = useState(''); const [cOrig, setCOrig] = useState(''); const [cFr, setCFr] = useState('');
  const [rName, setRName] = useState(''); const [rUrl, setRUrl] = useState(''); const [rNote, setRNote] = useState(''); const [rLang, setRLang] = useState('original');
  const [cFilter, setCFilter] = useState<'all' | 'working' | 'broken' | 'unavailable' | 'unknown'>('all');
  const [checking, setChecking] = useState(false);
  const [chs, setChs] = useState<Ch[]>([]);
  const [chName, setChName] = useState(''); const [chGroup, setChGroup] = useState(''); const [chLogo, setChLogo] = useState(''); const [chUrl, setChUrl] = useState('');
  const [m3u, setM3u] = useState(''); const [chErr, setChErr] = useState(''); const [chOk, setChOk] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const [s, m, u, a, b, tv, ch, cr, st] = await Promise.all([
        api<any>(E.adminStats), api<any>(E.adminMetrics), api<any>(E.adminUsers),
        api<any>(E.adminActivity), api<any>(E.adminBroadcasts), api<any>(E.adminChannels).catch(() => []),
        api<any>(E.adminChannelCatalog).catch(() => []),
        api<any>(E.adminChannelRequests).catch(() => []), api<any>(E.adminSettings),
      ]);
      setStats(s); setMetrics(m || null); setUsers(Array.isArray(u) ? u : []);
      setActivity(Array.isArray(a) ? a : []); setBcs(Array.isArray(b) ? b : []);
      setChs(Array.isArray(tv) ? tv : []);
      setChannels(Array.isArray(ch) ? ch : []); setRequests(Array.isArray(cr) ? cr : []); setSet(st || {});
    } catch (e: any) { setErr(e.message || 'Accès refusé'); }
  }, []);
  useEffect(() => { if (user) load(); }, [user, load]);

  const broadcast = async (e: React.FormEvent) => {
    e.preventDefault(); if (!title.trim() || !body.trim()) return;
    try { await api(E.adminBroadcasts, { method: 'POST', body: { title, body } }); setTitle(''); setBody(''); load(); }
    catch (e: any) { setErr(e.message); }
  };
  const toggle = async (k: keyof Settings) => {
    const next = { ...set, [k]: !set[k] }; setSet(next);
    try { await api(E.adminSettings, { method: 'PUT', body: next }); } catch (e: any) { setErr(e.message); }
  };
  const addCatalogChannel = async (e: React.FormEvent) => {
    e.preventDefault(); if (!cName.trim()) return;
    try { await api(E.adminChannelCatalog, { method: 'POST', body: { name: cName, category: cCat || null, originalUrl: cOrig || null, frenchUrl: cFr || null } }); setCName(''); setCCat(''); setCOrig(''); setCFr(''); load(); }
    catch (e: any) { setErr(e.message); }
  };
  const updCatalogChannel = async (id: string, patch: Record<string, unknown>) => { try { await api(E.adminChannelCatalogItem(id), { method: 'PUT', body: patch }); load(); } catch (e: any) { setErr(e.message); } };
  const delCatalogChannel = async (id: string) => { try { await api(E.adminChannelCatalogItem(id), { method: 'DELETE' }); load(); } catch (e: any) { setErr(e.message); } };
  const checkCatalogOne = async (id: string) => { try { await api(E.adminChannelCatalogCheck(id), { method: 'POST' }); load(); } catch (e: any) { setErr(e.message); } };
  const checkCatalogAll = async () => { setChecking(true); try { await api(E.adminChannelCatalogCheckAll, { method: 'POST' }); load(); } catch (e: any) { setErr(e.message); } finally { setChecking(false); } };
  const setReqStatus = async (id: string, status: string) => { try { await api(E.adminChannelRequest(id), { method: 'PUT', body: { status } }); load(); } catch (e: any) { setErr(e.message); } };

  const addRequest = async (e: React.FormEvent) => {
    e.preventDefault(); if (!rName.trim()) return;
    try { await api(E.adminChannelRequests, { method: 'POST', body: { channelName: rName, requestedUrl: rUrl || null, note: rNote || null, language: rLang } }); setRName(''); setRUrl(''); setRNote(''); setRLang('original'); load(); }
    catch (e: any) { setErr(e.message); }
  };

  // --- Chaînes TV ---
  const addChannel = async (e: React.FormEvent) => {
    e.preventDefault(); setChErr(''); setChOk('');
    try {
      await api(E.adminChannels, { method: 'POST', body: { name: chName, group: chGroup || 'Autres', logo: chLogo || null, playUrl: chUrl } });
      setChName(''); setChGroup(''); setChLogo(''); setChUrl(''); setChOk('Chaîne ajoutée.'); load();
    } catch (e: any) { setChErr(e?.message || 'Ajout impossible'); }
  };
  const importM3u = async () => {
    setChErr(''); setChOk('');
    try {
      const r = await api<any>(E.adminChannelsBulk, { method: 'POST', body: { m3u } });
      setM3u(''); setChOk(`${r?.added ?? 0} chaîne(s) importée(s).`); load();
    } catch (e: any) { setChErr(e?.message || 'Import impossible'); }
  };
  const importFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setChErr(''); setChOk('');
    try {
      const r = await api<any>(E.adminChannelsBulk, { method: 'POST', body: { m3u: await f.text() } });
      setChOk(`${r?.added ?? 0} chaîne(s) importée(s).`); load();
    } catch (e: any) { setChErr(e?.message || 'Import impossible'); }
  };
  const toggleChannel = async (c: Ch) => {
    try { await api(E.adminChannel(c.id), { method: 'PATCH', body: { active: !c.active } }); setChs((l) => l.map((x) => (x.id === c.id ? { ...x, active: !c.active } : x))); }
    catch (e: any) { setChErr(e?.message || 'Modification impossible'); }
  };
  const removeChannel = async (c: Ch) => {
    try { await api(E.adminChannel(c.id), { method: 'DELETE' }); setChs((l) => l.filter((x) => x.id !== c.id)); }
    catch (e: any) { setChErr(e?.message || 'Suppression impossible'); }
  };
  const clearChannels = async () => {
    if (typeof window !== 'undefined' && !window.confirm('Supprimer TOUTES les chaînes TV ?')) return;
    setChErr(''); setChOk('');
    try { await api(E.adminChannels, { method: 'DELETE' }); setChs([]); setChOk('Toutes les chaînes ont été supprimées.'); load(); }
    catch (e: any) { setChErr(e?.message || 'Suppression impossible'); }
  };

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return users;
    return users.filter((u) => nameOf(u).toLowerCase().includes(t) || (u.id || '').toLowerCase().includes(t) || (u.username || '').toLowerCase().includes(t));
  }, [users, q]);
  const top = useMemo(() => [...users].sort((a, b) => (b.conversations ?? 0) - (a.conversations ?? 0)).slice(0, 6), [users]);
  const maxConv = Math.max(1, ...top.map((u) => u.conversations ?? 0));

  const brokenUnavailable = useMemo(() => channels.filter((c) => hStatus(c) === 'broken' || hStatus(c) === 'unavailable'), [channels]);
  if (err && !stats) return <p className="err muted">{err}</p>;
  if (!stats) return <p className="muted">Chargement…</p>;

  const NAV: { id: Tab; label: string; icon: string }[] = [
    { id: 'overview', label: 'Supervision', icon: 'compass' },
    { id: 'clients', label: 'Clients', icon: 'users' },
    { id: 'tv', label: 'Chaînes TV', icon: 'tv' },
    { id: 'channels', label: 'Chaînes & versions', icon: 'comment' },
    { id: 'broadcasts', label: 'Annonces', icon: 'fire' },
    { id: 'settings', label: 'Paramètres', icon: 'gear' },
  ];
  const TITLES: Record<Tab, string> = { overview: 'Supervision de la plateforme', clients: 'Gestion des clients', tv: 'Chaînes TV en direct', channels: 'Gestion des chaînes & versions', broadcasts: 'Annonces & communication', settings: 'Paramètres de la plateforme' };

  const cards = [
    { k: 'users', label: 'Clients', v: stats.users, icon: 'users', sub: 'comptes actifs' },
    { k: 'conversations', label: 'Conversations', v: stats.conversations, icon: 'chat', sub: 'threads' },
    { k: 'messages', label: 'Messages', v: stats.messages, icon: 'comment', sub: 'échangés' },
    { k: 'broadcasts', label: 'Annonces', v: stats.broadcasts, icon: 'fire', sub: 'diffusées' },
    { k: 'channels', label: 'Chaînes TV', v: stats.channels ?? chs.length, icon: 'tv', sub: 'en direct' },
  ];

  return (
    <div className="aconsole">
      {/* Barre latérale */}
      <aside className="acside">
        <div className="acbrand"><span style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(255,255,255,.2)', display: 'grid', placeItems: 'center' }}><Icon n="shield" size={20} /></span> Console</div>
        <nav className="acnav">
          {NAV.map((t) => (
            <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
              <Icon n={t.icon} size={19} /> {t.label}
            </button>
          ))}
        </nav>
        <div className="acfoot">
          <span style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(255,255,255,.25)', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 700, flex: 'none' }}>{initialsOf(nameOf(user as any))}</span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nameOf(user as any)}</div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,.8)' }}>Super Admin</div>
          </div>
        </div>
      </aside>

      {/* Contenu */}
      <div className="acmain">
        <header className="achead">
          <h1>{TITLES[tab]}</h1>
          <span className="pill"><span className="dot" /> Plateforme en ligne</span>
          <span style={{ marginLeft: 'auto' }} />
          <button className="btn ghost" onClick={load} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Icon n="refresh" size={18} /> Actualiser
          </button>
        </header>
        {err && <p className="err muted" style={{ marginTop: 0 }}>{err}</p>}

        {tab === 'overview' && (
          <>
            <section className="acgrid">
              {cards.map((c) => (
                <div key={c.k} className="kpi">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--mut)', fontSize: 13, fontWeight: 600 }}>
                    <Icon n={c.icon} size={16} /> {c.label}
                  </div>
                  <b style={{ fontSize: 30, display: 'block', margin: '8px 0 2px' }}>{c.v.toLocaleString('fr-FR')}</b>
                  <span style={{ fontSize: 12, color: 'var(--mut)' }}>{c.sub}</span>
                </div>
              ))}
            </section>

            <div className="ac2">
              <section className="card" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                  <h2 style={{ margin: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}><Icon n="activity" size={18} /> Activité (14 derniers jours)</h2>
                  <div className="legend">
                    <span><i style={{ background: '#9b2cf0' }} />Messages</span>
                    <span><i style={{ background: '#4f35f2' }} />Conversations</span>
                  </div>
                </div>
                {metrics ? <LineChart labels={metrics.labels} messages={metrics.messages} conversations={metrics.conversations} /> : <p className="muted">…</p>}
              </section>

              <section className="card" style={{ padding: 18 }}>
                <h2 style={{ marginTop: 0, fontSize: 16 }}>Clients les plus actifs</h2>
                <div style={{ display: 'grid', gap: 12 }}>
                  {top.length === 0 && <p className="muted" style={{ fontSize: 13 }}>Aucun client.</p>}
                  {top.map((u) => (
                    <div key={u.id} className="barow">
                      <div className="t"><span style={{ fontWeight: 600 }}>{nameOf(u)}</span><span style={{ color: 'var(--mut)' }}>{u.conversations ?? 0}</span></div>
                      <div className="track"><span style={{ width: `${Math.round(((u.conversations ?? 0) / maxConv) * 100)}%` }} /></div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <section className="card" style={{ padding: 18, marginTop: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}><Icon n="compass" size={18} /> Flux de supervision</h2>
              <div style={{ display: 'grid', gap: 2 }}>
                {activity.length === 0 && <p className="muted" style={{ fontSize: 13 }}>Aucune activité pour l’instant.</p>}
                {activity.map((a) => {
                  const who = [a.first_name, a.last_name].filter(Boolean).join(' ') || a.username || shortId(a.sender_id);
                  return (
                    <div key={a.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '9px 0', borderTop: '1px solid var(--line)' }}>
                      <span style={{ width: 30, height: 30, borderRadius: 9, background: 'var(--field)', color: 'var(--a)', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon n="comment" size={15} /></span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13.5 }}><b>{who}</b> <span style={{ color: 'var(--mut)' }}>→ {a.is_group ? (a.conv_name || 'Groupe') : 'conversation'}</span></div>
                        <div style={{ fontSize: 13, color: 'var(--mut)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.content}</div>
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--mut)', flex: 'none' }}>{ago(a.created_at)}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {tab === 'clients' && (
          <section className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}><Icon n="users" size={18} /> Clients <span style={{ fontSize: 12, color: 'var(--mut)', fontWeight: 500 }}>({filtered.length})</span></h2>
              <div style={{ position: 'relative', flex: '1', minWidth: 200, maxWidth: 320 }}>
                <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--mut)' }}><Icon n="search" size={16} /></span>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un client…" style={{ height: 40, width: '100%', padding: '0 12px 0 36px', borderRadius: 20, border: '1px solid var(--line)', background: 'var(--field)', color: 'var(--txt)', fontSize: 14 }} />
              </div>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="actable" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <thead><tr style={{ textAlign: 'left', color: 'var(--mut)' }}>
                  <th style={th}>Client</th><th style={th}>Identifiant</th><th style={th}>Conversations</th><th style={th}>Statut</th>
                </tr></thead>
                <tbody>
                  {filtered.map((u) => (
                    <tr key={u.id} style={{ borderTop: '1px solid var(--line)' }}>
                      <td style={td} data-label="Client">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ width: 34, height: 34, borderRadius: 10, background: 'var(--grad)', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700, flex: 'none' }}>{initialsOf(nameOf(u))}</span>
                          <b style={{ fontWeight: 600 }}>{nameOf(u)}</b>
                        </div>
                      </td>
                      <td style={td} data-label="Identifiant"><code style={{ fontSize: 12, color: 'var(--mut)' }}>{shortId(u.id)}</code></td>
                      <td style={td} data-label="Conversations">{u.conversations ?? 0}</td>
                      <td style={td} data-label="Statut"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#16a34a', fontWeight: 600 }}><span style={{ width: 7, height: 7, borderRadius: '50%', background: '#22c55e' }} /> Actif</span></td>
                    </tr>
                  ))}
                  {filtered.length === 0 && <tr><td style={td} colSpan={4} className="muted">Aucun client ne correspond.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'channels' && (
          <>
            <section className="acgrid">
              <div className="kpi"><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--mut)', fontSize: 13, fontWeight: 600 }}><Icon n="chat" size={16} /> Demandes en attente</div><b style={{ fontSize: 30, display: 'block', margin: '8px 0 2px' }}>{requests.filter((r) => r.status === 'pending').length}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>à traiter</span></div>
              <div className="kpi"><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--mut)', fontSize: 13, fontWeight: 600 }}><Icon n="tv" size={16} /> Chaînes</div><b style={{ fontSize: 30, display: 'block', margin: '8px 0 2px' }}>{channels.length}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>au catalogue</span></div>
              <div className="kpi"><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--mut)', fontSize: 13, fontWeight: 600 }}><Icon n="comment" size={16} /> Versions originales</div><b style={{ fontSize: 30, display: 'block', margin: '8px 0 2px' }}>{channels.filter((c) => c.has_original).length}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>avec source</span></div>
              <div className="kpi"><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--mut)', fontSize: 13, fontWeight: 600 }}><Icon n="fire" size={16} /> Versions françaises</div><b style={{ fontSize: 30, display: 'block', margin: '8px 0 2px' }}>{channels.filter((c) => c.has_french).length}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>doublées / sous-titrées</span></div>
            </section>

            <section className="acgrid" style={{ marginTop: 14 }}>
              <div className="kpi"><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--mut)', fontSize: 13, fontWeight: 600 }}><span className="dot" style={{ background: '#22c55e' }} /> Fonctionnent</div><b style={{ fontSize: 30, display: 'block', margin: '8px 0 2px' }}>{channels.filter((c) => hStatus(c) === 'working').length}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>chaînes en ligne</span></div>
              <div className="kpi"><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--mut)', fontSize: 13, fontWeight: 600 }}><span className="dot" style={{ background: '#ef2f4b' }} /> En erreur</div><b style={{ fontSize: 30, display: 'block', margin: '8px 0 2px' }}>{channels.filter((c) => hStatus(c) === 'broken').length}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>à corriger</span></div>
              <div className="kpi"><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--mut)', fontSize: 13, fontWeight: 600 }}><span className="dot" style={{ background: '#9b2cf0' }} /> Indisponibles</div><b style={{ fontSize: 30, display: 'block', margin: '8px 0 2px' }}>{channels.filter((c) => hStatus(c) === 'unavailable').length}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>sans URL</span></div>
              <div className="kpi"><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--mut)', fontSize: 13, fontWeight: 600 }}><span className="dot" style={{ background: '#b45309' }} /> Non vérifiées</div><b style={{ fontSize: 30, display: 'block', margin: '8px 0 2px' }}>{channels.filter((c) => hStatus(c) === 'unknown').length}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>jamais testées</span></div>
            </section>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 14 }}>
              <button className="btn" onClick={checkCatalogAll} disabled={checking || channels.length === 0}>{checking ? 'Vérification en cours…' : 'Vérifier la santé des chaînes du catalogue'}</button>
              <span className="muted" style={{ fontSize: 12 }}>Sonde chaque flux (original + français) et marque Fonctionne / En erreur / Indisponible.</span>
            </div>

            {brokenUnavailable.length > 0 && (
              <section className="card" style={{ padding: 18, marginTop: 16, border: '1px solid #f3c6cf', background: 'linear-gradient(180deg,#fff,#fff6f8)' }}>
                <h2 style={{ marginTop: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8, color: '#be123c' }}>⚠ Chaînes en erreur / indisponibles ({brokenUnavailable.length})</h2>
                <div style={{ display: 'grid', gap: 8 }}>
                  {brokenUnavailable.map((ch) => (
                    <div key={ch.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', borderTop: '1px solid var(--line)', paddingTop: 8, flexWrap: 'wrap' }}>
                      <div style={{ minWidth: 0 }}>
                        <b style={{ fontSize: 14 }}>{ch.name || 'Sans nom'}</b> <HealthBadge s={hStatus(ch)} />
                        {ch.last_error && <div className="err" style={{ fontSize: 12, margin: '2px 0 0' }}>⚠ {ch.last_error}</div>}
                      </div>
                      <button className="btn ghost" onClick={() => checkCatalogOne(ch.id)} style={{ padding: '6px 10px' }}>Tester</button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <div className="ac2">
              <section className="card" style={{ padding: 18 }}>
                <h2 style={{ marginTop: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}><Icon n="chat" size={18} /> Demandes de chaînes</h2>
                <div style={{ display: 'grid', gap: 2 }}>
                  {requests.length === 0 && <p className="muted" style={{ fontSize: 13 }}>Aucune demande pour l’instant.</p>}
                  {requests.map((r) => (
                    <div key={r.id} style={{ borderTop: '1px solid var(--line)', padding: '10px 0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                        <div style={{ minWidth: 0 }}><b style={{ fontSize: 14 }}>{r.channel_name || 'Chaîne'}</b> <span className="muted" style={{ fontSize: 12 }}>{r.language === 'french' ? '· version française' : r.language === 'both' ? '· originale + française' : '· version originale'}</span></div>
                        <ReqStatus s={r.status} />
                      </div>
                      {r.note && <p className="muted" style={{ fontSize: 13, margin: '4px 0 0' }}>{r.note}</p>}
                      <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {r.status !== 'approved' && <button className="btn" onClick={() => setReqStatus(r.id, 'approved')}>Approuver</button>}
                        {r.status !== 'rejected' && <button className="btn ghost" onClick={() => setReqStatus(r.id, 'rejected')}>Rejeter</button>}
                      </div>
                    </div>
                  ))}
                </div>
                <form onSubmit={addRequest} style={{ display: 'grid', gap: 8, marginTop: 12 }}>
                  <input value={rName} onChange={(e) => setRName(e.target.value)} placeholder="Nom de la chaîne demandée" style={inp} />
                  <input value={rUrl} onChange={(e) => setRUrl(e.target.value)} placeholder="URL (optionnel)" style={inp} />
                  <select value={rLang} onChange={(e) => setRLang(e.target.value)} style={inp}>
                    <option value="original">Version originale</option>
                    <option value="french">Version française</option>
                    <option value="both">Les deux</option>
                  </select>
                  <input value={rNote} onChange={(e) => setRNote(e.target.value)} placeholder="Note" style={inp} />
                  <button className="btn" disabled={!rName.trim()}>Ajouter la demande</button>
                </form>
              </section>

              <section className="card" style={{ padding: 18 }}>
                <h2 style={{ marginTop: 0, fontSize: 16 }}>Nouvelle chaîne</h2>
                <form onSubmit={addCatalogChannel} style={{ display: 'grid', gap: 8 }}>
                  <input value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Nom de la chaîne" style={inp} />
                  <input value={cCat} onChange={(e) => setCCat(e.target.value)} placeholder="Catégorie (Sport, Films…)" style={inp} />
                  <input value={cOrig} onChange={(e) => setCOrig(e.target.value)} placeholder="URL version originale" style={inp} />
                  <input value={cFr} onChange={(e) => setCFr(e.target.value)} placeholder="URL version française" style={inp} />
                  <button className="btn" disabled={!cName.trim()}>Ajouter la chaîne</button>
                </form>
              </section>
            </div>

            <section className="card" style={{ padding: 18, marginTop: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}><Icon n="tv" size={18} /> Catalogue des chaînes &amp; versions</h2>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '4px 0 10px' }}>
                {([['all', 'Toutes', channels.length], ['working', '✓ Fonctionnent', channels.filter((c) => hStatus(c) === 'working').length], ['broken', '⚠ En erreur', channels.filter((c) => hStatus(c) === 'broken').length], ['unavailable', '✕ Indisponibles', channels.filter((c) => hStatus(c) === 'unavailable').length], ['unknown', '? Non vérif.', channels.filter((c) => hStatus(c) === 'unknown').length]] as const).map(([k, label, n]) => (
                  <button key={k} onClick={() => setCFilter(k)} style={{ border: '1px solid ' + (cFilter === k ? 'var(--a)' : 'var(--line)'), background: cFilter === k ? 'var(--a)' : 'var(--field)', color: cFilter === k ? '#fff' : 'var(--txt)', borderRadius: 16, padding: '6px 12px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>{label} ({n})</button>
                ))}
              </div>
              {channels.length === 0 && <p className="muted" style={{ fontSize: 13 }}>Aucune chaîne au catalogue.</p>}
              {channels.filter((c) => cFilter === 'all' || hStatus(c) === cFilter).map((ch) => <ChannelRow key={ch.id} ch={ch} onSave={updCatalogChannel} onDelete={delCatalogChannel} onCheck={checkCatalogOne} />)}
            </section>
          </>
        )}

        {tab === 'tv' && (
          <section className="card" style={{ padding: 18 }}>
            {chErr && <p className="err" style={{ margin: '0 0 8px' }}>{chErr}</p>}
            {chOk && <p className="muted" style={{ margin: '0 0 8px' }}>{chOk}</p>}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 16 }} className="admin-grid">
              <form onSubmit={addChannel} style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
                <b style={{ fontSize: 14 }}>Ajouter une chaîne</b>
                <input value={chName} onChange={(e) => setChName(e.target.value)} placeholder="Nom de la chaîne" maxLength={160} style={inp} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <input value={chGroup} onChange={(e) => setChGroup(e.target.value)} placeholder="Groupe (ex. Actu, Sport)" maxLength={80} style={inp} />
                  <input value={chLogo} onChange={(e) => setChLogo(e.target.value)} placeholder="URL du logo (optionnel)" style={inp} />
                </div>
                <input value={chUrl} onChange={(e) => setChUrl(e.target.value)} placeholder="URL du flux (https://…m3u8)" style={inp} />
                <button className="btn" disabled={!chName.trim() || !chUrl.trim()}>Ajouter la chaîne</button>
              </form>
              <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
                <b style={{ fontSize: 14 }}>Importer une playlist M3U / M3U8</b>
                <textarea value={m3u} onChange={(e) => setM3u(e.target.value)} placeholder={'#EXTM3U\n#EXTINF:-1 tvg-logo="…" group-title="Actu",Nom de la chaîne\nhttps://…/live.m3u8'} rows={5} style={{ ...inp, height: 'auto', padding: '10px 14px', resize: 'vertical' }} />
                <div className="row">
                  <button className="btn" disabled={!m3u.trim()} onClick={importM3u}>Importer le texte</button>
                  <label className="btn ghost">Fichier .m3u<input hidden type="file" accept=".m3u,.m3u8,text/plain,audio/x-mpegurl" onChange={importFile} /></label>
                </div>
                <small className="muted">Seules les URL http(s) publiques sont conservées ; les flux déjà présents sont ignorés. Utilisez uniquement des flux dont vous avez le droit de diffusion.</small>
              </div>
            </div>
            <div style={{ overflowX: 'auto', marginTop: 16 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <thead><tr style={{ textAlign: 'left', color: 'var(--mut)' }}><th style={th}>Chaîne</th><th style={th}>Groupe</th><th style={th}>Flux</th><th style={th}>Active</th><th style={th}></th></tr></thead>
                <tbody>
                  {chs.map((c) => (
                    <tr key={c.id} style={{ borderTop: '1px solid var(--line)' }}>
                      <td style={td}><b>{c.name}</b></td>
                      <td style={td}>{c.group || 'Autres'}</td>
                      <td style={{ ...td, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><code style={{ fontSize: 11 }} title={c.playUrl}>{c.playUrl}</code></td>
                      <td style={td}><div style={{ width: 96 }}><Toggle label={c.active ? 'Oui' : 'Non'} on={!!c.active} onClick={() => toggleChannel(c)} /></div></td>
                      <td style={td}><button className="btn ghost" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => removeChannel(c)}>Supprimer</button></td>
                    </tr>
                  ))}
                  {chs.length === 0 && <tr><td style={td} colSpan={5} className="muted">Aucune chaîne pour l’instant.</td></tr>}
                </tbody>
              </table>
            </div>
            {chs.length > 0 && <div style={{ marginTop: 12 }}><button className="btn ghost" style={{ padding: '6px 10px', fontSize: 12 }} onClick={clearChannels}>Tout supprimer</button></div>}
          </section>
        )}

        {tab === 'broadcasts' && (
          <div className="ac2">
            <section className="card" style={{ padding: 18 }}>
              <h2 style={{ marginTop: 0, fontSize: 16 }}>Annonces diffusées</h2>
              <div style={{ display: 'grid', gap: 10 }}>
                {bcs.length === 0 && <p className="muted" style={{ fontSize: 13 }}>Aucune annonce pour l’instant.</p>}
                {bcs.map((b) => (
                  <div key={b.id} style={{ background: 'var(--field)', borderRadius: 12, padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <b style={{ fontSize: 14 }}>{b.title}</b>
                      <span style={{ fontSize: 11, color: 'var(--mut)', flex: 'none' }}>{ago(b.createdAt)}</span>
                    </div>
                    <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--mut)' }}>{b.body}</p>
                  </div>
                ))}
              </div>
            </section>
            <section className="card" style={{ padding: 18 }}>
              <h2 style={{ marginTop: 0, fontSize: 16 }}>Nouvelle annonce</h2>
              <form onSubmit={broadcast} style={{ display: 'grid', gap: 10 }}>
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre" maxLength={120} style={inp} />
                <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Message diffusé à tous les clients" rows={5} style={{ ...inp, resize: 'vertical' }} />
                <button className="btn" disabled={!title.trim() || !body.trim()}>Diffuser à tous les clients</button>
              </form>
            </section>
          </div>
        )}

        {tab === 'settings' && (
          <section className="card" style={{ padding: 18, maxWidth: 560 }}>
            <h2 style={{ marginTop: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}><Icon n="gear" size={18} /> Paramètres de la plateforme</h2>
            <div style={{ display: 'grid', gap: 10 }}>
              <Toggle label="Mode maintenance" desc="Bloque l’accès aux clients" on={!!set.maintenance} onClick={() => toggle('maintenance')} />
              <Toggle label="Inscriptions ouvertes" desc="Permet la création de nouveaux comptes" on={!!set.signupOpen} onClick={() => toggle('signupOpen')} />
              <Toggle label="Bannière d’annonces" desc="Affiche la bannière promotionnelle" on={!!set.broadcastBanner} onClick={() => toggle('broadcastBanner')} />
            </div>
          </section>
        )}

        <p className="foot">Console de supervision {BRAND.short} — backend natif Vercel (Postgres / Neon).</p>
      </div>
    </div>
  );
}

function LineChart({ labels, messages, conversations }: { labels: string[]; messages: number[]; conversations: number[] }) {
  const W = 640, H = 220, pl = 30, pr = 12, pt = 14, pb = 26;
  const max = Math.max(1, ...messages, ...conversations);
  const n = labels.length;
  const X = (i: number) => pl + (i * (W - pl - pr)) / Math.max(1, n - 1);
  const Y = (v: number) => pt + (H - pt - pb) * (1 - v / max);
  const path = (d: number[]) => d.map((v, i) => `${i === 0 ? 'M' : 'L'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const area = (d: number[]) => `${path(d)} L${X(n - 1).toFixed(1)},${(H - pb).toFixed(1)} L${X(0).toFixed(1)},${(H - pb).toFixed(1)} Z`;
  const ticks = 4; const step = Math.ceil(n / 7);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }} role="img" aria-label="Activité sur 14 jours">
      <defs>
        <linearGradient id="gM" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#9b2cf0" stopOpacity=".30" /><stop offset="100%" stopColor="#9b2cf0" stopOpacity="0" /></linearGradient>
        <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4f35f2" stopOpacity=".22" /><stop offset="100%" stopColor="#4f35f2" stopOpacity="0" /></linearGradient>
      </defs>
      {Array.from({ length: ticks + 1 }).map((_, i) => {
        const y = pt + (H - pt - pb) * i / ticks; const val = Math.round(max * (1 - i / ticks));
        return <g key={i}><line x1={pl} y1={y} x2={W - pr} y2={y} stroke="var(--line)" strokeWidth="1" /><text x={4} y={y + 3} fontSize="10" fill="var(--mut)">{val}</text></g>;
      })}
      <path d={area(messages)} fill="url(#gM)" />
      <path d={area(conversations)} fill="url(#gC)" />
      <path d={path(messages)} fill="none" stroke="#9b2cf0" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      <path d={path(conversations)} fill="none" stroke="#4f35f2" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {labels.map((l, i) => (i % step === 0 ? <text key={i} x={X(i)} y={H - 8} fontSize="10" fill="var(--mut)" textAnchor="middle">{l}</text> : null))}
    </svg>
  );
}

const th: React.CSSProperties = { padding: '8px 6px', fontWeight: 600, fontSize: 11.5, textTransform: 'uppercase', letterSpacing: '.5px' };
const td: React.CSSProperties = { padding: '10px 6px' };
function Badge({ on, label }: { on?: boolean; label: string }) {
  return <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 9px', borderRadius: 10, background: on ? 'var(--a)' : 'var(--field)', color: on ? '#fff' : 'var(--mut)' }}>{label}</span>;
}
function ReqStatus({ s }: { s?: string }) {
  const map: Record<string, [string, string, string]> = {
    pending: ['En attente', '#b45309', '#fef3e2'], approved: ['Approuvée', '#15803d', '#e9f8ef'], rejected: ['Rejetée', '#be123c', '#fdeaee'],
  };
  const [t, c, bg] = map[s || 'pending'] || map.pending;
  return <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 9px', borderRadius: 10, background: bg, color: c, whiteSpace: 'nowrap' }}>{t}</span>;
}
// --- Santé des chaînes : état de fonctionnement (disponible / en erreur / indisponible) ---
type Health = 'working' | 'broken' | 'unavailable' | 'unknown';
const HEALTH: Record<Health, { label: string; color: string; bg: string }> = {
  working: { label: 'Fonctionne', color: '#15803d', bg: '#e9f8ef' },
  broken: { label: 'En erreur', color: '#be123c', bg: '#fdeaee' },
  unavailable: { label: 'Indisponible', color: '#7a7694', bg: 'var(--field)' },
  unknown: { label: 'Non vérifié', color: '#b45309', bg: '#fef3e2' },
};
function hStatus(ch?: CH): Health {
  const s = (ch as any)?.status;
  return (!s || s === 'active' || !HEALTH[s as Health]) ? 'unknown' : (s as Health);
}
function HealthBadge({ s }: { s?: string }) {
  const h = HEALTH[(s as Health)] || HEALTH.unknown;
  return <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 9px', borderRadius: 10, background: h.bg, color: h.color, whiteSpace: 'nowrap' }}>{h.label}</span>;
}

function ChannelRow({ ch, onSave, onDelete, onCheck }: { ch: CH; onSave: (id: string, p: Record<string, unknown>) => void; onDelete: (id: string) => void; onCheck: (id: string) => void }) {
  const [o, setO] = useState(ch.original_url || '');
  const [f, setF] = useState(ch.french_url || '');
  const same = o === (ch.original_url || '') && f === (ch.french_url || '');
  const h = hStatus(ch);
  return (
    <div style={{ borderTop: '1px solid var(--line)', padding: '12px 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}><b>{ch.name || 'Sans nom'}</b> {ch.category && <span className="muted" style={{ fontSize: 12 }}>· {ch.category}</span>}</div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <HealthBadge s={h} />
          <button className="btn ghost" onClick={() => onCheck(ch.id)} style={{ padding: '6px 10px' }}>Tester</button>
          <Badge on={ch.has_original} label="Original" />
          <Badge on={ch.has_french} label="FR" />
          <button className="btn ghost" onClick={() => onDelete(ch.id)} aria-label="Supprimer" style={{ padding: '6px 10px' }}><Icon n="out" size={16} /></button>
        </div>
      </div>
      <div className="chrow-inputs">
        <input value={o} onChange={(e) => setO(e.target.value)} placeholder="URL version originale" style={inp} />
        <input value={f} onChange={(e) => setF(e.target.value)} placeholder="URL version française" style={inp} />
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
        <select value={h} onChange={(e) => onSave(ch.id, { status: e.target.value })} style={{ ...inp, height: 38, width: 'auto', flex: '1', minWidth: 150 }}>
          <option value="unknown">Non vérifié</option>
          <option value="working">Fonctionne</option>
          <option value="broken">En erreur</option>
          <option value="unavailable">Indisponible</option>
        </select>
        <button className="btn" disabled={same} onClick={() => onSave(ch.id, { originalUrl: o || null, frenchUrl: f || null })}>Enregistrer les versions</button>
      </div>
      {ch.last_error && <p className="err" style={{ fontSize: 12, margin: '6px 0 0' }}>⚠ {ch.last_error}</p>}
      {ch.checked_at && <p className="muted" style={{ fontSize: 11, margin: '2px 0 0' }}>Dernière vérification : {ago(ch.checked_at)}</p>}
    </div>
  );
}
const inp: React.CSSProperties = { height: 44, padding: '0 14px', borderRadius: 12, border: '1px solid var(--line)', background: 'var(--field)', color: 'var(--txt)', fontSize: 14, fontFamily: 'inherit' };
function Toggle({ label, desc, on, onClick }: { label: string; desc?: string; on: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, width: '100%', background: 'var(--field)', border: 0, borderRadius: 12, padding: '12px 14px', cursor: 'pointer', color: 'var(--txt)', textAlign: 'left' }}>
      <span><b style={{ fontSize: 14 }}>{label}</b>{desc && <span style={{ display: 'block', fontSize: 12, color: 'var(--mut)' }}>{desc}</span>}</span>
      <span style={{ width: 44, height: 25, borderRadius: 13, background: on ? 'var(--a)' : 'var(--line)', position: 'relative', transition: 'background .15s', flex: 'none' }}>
        <span style={{ position: 'absolute', top: 2, left: on ? 21 : 2, width: 21, height: 21, borderRadius: '50%', background: '#fff', transition: 'left .15s' }} />
      </span>
    </button>
  );
}
