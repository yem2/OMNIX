'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icons';
import { api, ago, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import { DEFAULT_PLANS, type OmnixPlan } from '@/lib/plans';

type Stats = { users: number; conversations: number; messages: number; broadcasts: number; channels?: number; iptvSubscriptions?: { active: number; pending: number; past_due: number; canceled: number; expired: number } };
type Metrics = { labels: string[]; messages: number[]; conversations: number[] };
type AU = { id: string; username?: string; firstName?: string; lastName?: string; avatarUrl?: string | null; conversations?: number; activeDevices?: number; lastSeen?: string | null; suspended?: boolean; plusPlan?: string | null; plusStatus?: string | null };
type ACT = { id: string; conversation_id: string; sender_id: string; content: string; created_at: string; is_group?: boolean; conv_name?: string | null; first_name?: string | null; last_name?: string | null; username?: string | null };
type BC = { id: string; title: string; body: string; createdAt: string };
type CH = { id: string; name?: string; category?: string | null; original_url?: string | null; french_url?: string | null; has_original?: boolean; has_french?: boolean; status?: string; last_error?: string | null; checked_at?: string; created_at?: string };
type CR = { id: string; channel_name?: string; requested_url?: string | null; note?: string | null; language?: string; requester_id?: string | null; status?: string; created_at?: string };
type Settings = { maintenance?: boolean; signupOpen?: boolean; broadcastBanner?: boolean };
type Ch = { id: string; name: string; group?: string; logo?: string | null; playUrl: string; active?: boolean; sort?: number; health?: string; lastError?: string | null; checkedAt?: string | null };
type Tab = 'overview' | 'clients' | 'payments' | 'tv' | 'vod' | 'channels' | 'broadcasts' | 'plans' | 'iptv' | 'settings' | 'terminal';
type VItem = { id: string; archiveId: string; title: string; category: string; kind: string; year?: number | null; license?: string | null; description?: string | null; active?: boolean; sort?: number; thumbnail?: string };

const nameOf = (u?: AU) => [u?.firstName, u?.lastName].filter(Boolean).join(' ') || u?.username || 'Utilisateur';
const initialsOf = (n?: string) => { const p = (n || '').trim().split(/\s+/); return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase() || '?'; };
const shortId = (id?: string) => (id ? (id.length > 16 ? id.slice(0, 10) + '…' : id) : '—');
const formatMinorMoney = (amount: unknown, currency?: string | null) => {
  const value = Number(amount); const code = String(currency || '').toUpperCase();
  if (!Number.isFinite(value) || !/^[A-Z]{3}$/.test(code)) return '—';
  try { return new Intl.NumberFormat('fr-FR', { style:'currency', currency:code }).format(value / (new Intl.NumberFormat('fr-FR',{style:'currency',currency:code}).resolvedOptions().maximumFractionDigits === 0 ? 1 : 100)); }
  catch { return `${(value / 100).toLocaleString('fr-FR')} ${code}`; }
};

export default function Admin() {
  const { user } = useRequireAuth();
  const [adminAllowed, setAdminAllowed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [stats, setStats] = useState<Stats | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [users, setUsers] = useState<AU[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [userDetail, setUserDetail] = useState<any>(null);
  const [userDetailBusy, setUserDetailBusy] = useState(false);
  const [userActionBusy, setUserActionBusy] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');
  const [suspendUntil, setSuspendUntil] = useState('');
  const [paymentOverview, setPaymentOverview] = useState<any>(null);
  const [activity, setActivity] = useState<ACT[]>([]);
  const [bcs, setBcs] = useState<BC[]>([]);
  const [channels, setChannels] = useState<CH[]>([]);
  const [requests, setRequests] = useState<CR[]>([]);
  const [set, setSet] = useState<Settings>({});
  const [err, setErr] = useState('');
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [title, setTitle] = useState(''); const [body, setBody] = useState('');
  const [q, setQ] = useState('');
  const [cName, setCName] = useState(''); const [cCat, setCCat] = useState(''); const [cOrig, setCOrig] = useState(''); const [cFr, setCFr] = useState('');
  const [rName, setRName] = useState(''); const [rUrl, setRUrl] = useState(''); const [rNote, setRNote] = useState(''); const [rLang, setRLang] = useState('original');
  const [checking, setChecking] = useState(false);
  const [uidCopied, setUidCopied] = useState(false);
  const [chs, setChs] = useState<Ch[]>([]);
  const [chName, setChName] = useState(''); const [chGroup, setChGroup] = useState(''); const [chLogo, setChLogo] = useState(''); const [chUrl, setChUrl] = useState('');
  const [m3u, setM3u] = useState(''); const [chErr, setChErr] = useState(''); const [chOk, setChOk] = useState('');
  const [vods, setVods] = useState<VItem[]>([]);
  const [plans, setPlans] = useState<OmnixPlan[]>(DEFAULT_PLANS);
  const [plansSaved, setPlansSaved] = useState('');
  const [iptvPkgs, setIptvPkgs] = useState<any[]>([]);
  const [iptvLicenses, setIptvLicenses] = useState<any[]>([]);
  const [licChannel, setLicChannel] = useState(''); const [licHolder, setLicHolder] = useState('');
  const [licTerr, setLicTerr] = useState(''); const [licFrom, setLicFrom] = useState(''); const [licUntil, setLicUntil] = useState('');
  const [licLive, setLicLive] = useState(false); const [licReplay, setLicReplay] = useState(false); const [licErr, setLicErr] = useState('');
  const [vArch, setVArch] = useState(''); const [vTitle, setVTitle] = useState(''); const [vCat, setVCat] = useState('Films'); const [vKind, setVKind] = useState('movie');
  const [vYear, setVYear] = useState(''); const [vDesc, setVDesc] = useState('');
  const [vErr, setVErr] = useState(''); const [vOk, setVOk] = useState(''); const [vBusy, setVBusy] = useState(false);

  const load = useCallback(async () => {
    setErr('');
    try {
      const [s, m, u, a, b, tv, ch, cr, st, vd, pl, payments] = await Promise.all([
        api<any>(E.adminStats), api<any>(E.adminMetrics), api<any>(E.adminUsers),
        api<any>(E.adminActivity), api<any>(E.adminBroadcasts), api<any>(E.adminChannels).catch(() => []),
        api<any>(E.adminChannelCatalog).catch(() => []),
        api<any>(E.adminChannelRequests).catch(() => []), api<any>(E.adminSettings),
        api<any>(E.adminVod).catch(() => []), api<any>(E.adminPlans).catch(() => null), api<any>(E.adminPayments).catch(() => null),
      ]);
      api<any>(E.adminIptvPackages).then((r) => setIptvPkgs(Array.isArray(r?.items) ? r.items : [])).catch(() => {});
      api<any>(E.adminIptvLicenses).then((r) => setIptvLicenses(Array.isArray(r?.items) ? r.items : [])).catch(() => {});
      setStats(s); setMetrics(m || null); setUsers(Array.isArray(u) ? u : []);
      setActivity(Array.isArray(a) ? a : []); setBcs(Array.isArray(b) ? b : []);
      setChs((Array.isArray(tv) ? tv : []).slice().sort(sortCh));
      setChannels((Array.isArray(ch) ? ch : []).slice().sort((a, b) => String(a.name || b.channel_name || '').localeCompare(String(b.name || b.channel_name || ''), 'fr', { sensitivity: 'base', numeric: true }))); setRequests(Array.isArray(cr) ? cr : []); setSet(st || {});
      setVods(Array.isArray(vd) ? vd : []); setPaymentOverview(payments);
      setPlans(Array.isArray(pl?.items) && pl.items.length === DEFAULT_PLANS.length && pl.items.every((p: any) => DEFAULT_PLANS.some((base) => base.id === p.id) && Array.isArray(p.benefits)) ? pl.items : DEFAULT_PLANS);
      setLastRefreshed(new Date());
    } catch (e: any) { setErr(e.message || 'Accès refusé'); }
  }, []);
  useEffect(() => {
    let alive = true;
    setAdminAllowed(null);
    if (user) api(E.adminAccess).then(() => { if (alive) setAdminAllowed(true); }).catch(() => { if (alive) setAdminAllowed(false); });
    return () => { alive = false; };
  }, [user]);
  useEffect(() => { if (user && adminAllowed) load(); }, [user, adminAllowed, load]);

  const broadcast = async (e: React.FormEvent) => {
    e.preventDefault(); if (!title.trim() || !body.trim()) return;
    try { await api(E.adminBroadcasts, { method: 'POST', body: { title, body } }); setTitle(''); setBody(''); load(); }
    catch (e: any) { setErr(e.message); }
  };
  const savePlans = async () => {
    setPlansSaved('');
    try {
      const r = await api<{ items: OmnixPlan[] }>(E.adminPlans, { method: 'PUT', body: { items: plans } });
      setPlans(r.items); setPlansSaved('Formules enregistrées.');
    } catch (e: any) { setErr(e.message || 'Enregistrement impossible'); }
  };
  const patchPlan = (id: string, patch: Partial<OmnixPlan>) => setPlans((current) => current.map((p) => p.id === id ? { ...p, ...patch } : p));

  const patchIptvPackage = async (id: string, patch: any) => {
    try {
      const updated = await api<any>(E.adminIptvPackageItem(id), { method: 'PATCH', body: patch });
      setIptvPkgs((cur) => cur.map((p) => (p.id === id ? updated : p)));
    } catch (e: any) { setErr(e.message); }
  };
  const addLicense = async (e: React.FormEvent) => {
    e.preventDefault(); setLicErr('');
    if (!licChannel) { setLicErr('Choisis une chaîne'); return; }
    try {
      const created = await api<any>(E.adminIptvLicenses, { method: 'POST', body: {
        channelId: licChannel, rightsHolder: licHolder || null,
        territories: licTerr.split(',').map((s) => s.trim()).filter(Boolean),
        validFrom: licFrom || null, validUntil: licUntil || null, liveAllowed: licLive, replayAllowed: licReplay,
      } });
      setIptvLicenses((cur) => [{ ...created, channelName: chs.find((c) => c.id === licChannel)?.name }, ...cur]);
      setLicChannel(''); setLicHolder(''); setLicTerr(''); setLicFrom(''); setLicUntil(''); setLicLive(false); setLicReplay(false);
    } catch (e: any) { setLicErr(e.message); }
  };
  const removeLicense = async (id: string) => {
    try { await api(E.adminIptvLicenseItem(id), { method: 'DELETE' }); setIptvLicenses((cur) => cur.filter((l) => l.id !== id)); }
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
  const checkTvOne = async (id: string) => { try { await api(E.adminChannelHealthCheck(id), { method: 'POST' }); load(); } catch (e: any) { setChErr(e.message); } };
  // Sonde par lots : le serveur s'arrête avant la limite serverless et indique combien
  // de chaînes restent (`remaining`). On enchaîne les appels jusqu'à couvrir tout le
  // catalogue (garde-fou : 30 tours max).
  const checkTvAll = async () => {
    setChecking(true); setChErr(''); setChOk('');
    try {
      let offset = 0, checked = 0, working = 0, broken = 0;
      for (let round = 0; round < 30; round++) {
        const r = await api<any>(E.adminChannelHealthCheckAll, { method: 'POST', body: { offset } });
        const total = Number(r?.total) || 0;
        const done = Number(r?.checked) || 0;
        checked += done; working += Number(r?.working)||0; broken += Number(r?.broken)||0;
        if (!r?.remaining || !done) break;
        offset += done;
        if (total && offset >= total) break;
      }
      setChOk(`Contrôle terminé : ${checked} chaîne(s) testée(s), ${working} disponibles, ${broken} en erreur${checked < chs.length ? `, ${chs.length-checked} non testée(s)` : ''}.`);
      await load();
    } catch (e: any) { setChErr(e.message); } finally { setChecking(false); }
  };
  const removePersistentlyBrokenChannels = async () => {
    const candidates = chs.filter((c) => hStatus(c) === 'broken');
    if (!candidates.length) { setChOk('Aucune chaîne en erreur à recontrôler. Lance d’abord une analyse complète.'); return; }
    if (typeof window !== 'undefined' && !window.confirm(`Recontrôler ${candidates.length} chaîne(s) en erreur et supprimer seulement celles qui échouent encore ?`)) return;
    setChecking(true); setChErr(''); setChOk('');
    try {
      for (let i = 0; i < candidates.length; i += 40) {
        await api(E.adminChannelHealthCheckAll, { method: 'POST', body: { ids: candidates.slice(i, i + 40).map((c) => c.id) } });
      }
      const latest = await api<Ch[]>(E.adminChannels);
      const candidateIds = new Set(candidates.map((c) => c.id));
      const stillBroken = latest.filter((c) => candidateIds.has(c.id) && hStatus(c) === 'broken');
      for (const channel of stillBroken) await api(E.adminChannel(channel.id), { method: 'DELETE' });
      setChs(latest.filter((c) => !stillBroken.some((broken) => broken.id === c.id)).slice().sort(sortCh));
      setChOk(`${stillBroken.length} chaîne(s) supprimée(s) après deux contrôles en erreur. Les autres ont été conservées.`);
    } catch (e: any) { setChErr(e?.message || 'Nettoyage impossible'); await load(); }
    finally { setChecking(false); }
  };
  const copyUid = () => { try { navigator.clipboard?.writeText((user as any)?.id || ''); setUidCopied(true); setTimeout(() => setUidCopied(false), 2000); } catch {} };
  const openUserDetail = async (id: string) => {
    setSelectedUserId(id); setUserDetailBusy(true); setUserDetail(null); setErr('');
    try { setUserDetail(await api(E.adminUser(id))); }
    catch (e: any) { setErr(e.message || 'Détails utilisateur indisponibles'); }
    finally { setUserDetailBusy(false); }
  };
  const updateUserControl = async (suspended: boolean) => {
    if (!selectedUserId) return;
    setUserActionBusy(true); setErr('');
    try {
      const next = await api<any>(E.adminUserControl(selectedUserId), { method: 'PUT', body: { suspended, reason: suspended ? suspendReason : '', until: suspended && suspendUntil ? new Date(suspendUntil).toISOString() : null } });
      setUserDetail((d: any) => d ? { ...d, control: next } : d); setSuspendReason(''); setSuspendUntil(''); load();
    } catch (e: any) { setErr(e.message || 'Modification impossible'); }
    finally { setUserActionBusy(false); }
  };
  const [reqUrls, setReqUrls] = useState<Record<string, string>>({});
  const setReqStatus = async (id: string, status: string) => {
    try {
      const url = (reqUrls[id] || '').trim();
      await api(E.adminChannelRequest(id), { method: 'PUT', body: url ? { status, url } : { status } });
      load();
    } catch (e: any) { setErr(e.message); }
  };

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

  // --- VOD ---
  const addVod = async (e: React.FormEvent) => {
    e.preventDefault(); setVErr(''); setVOk('');
    try {
      await api(E.adminVod, { method: 'POST', body: { archiveId: vArch.trim(), title: vTitle.trim(), category: vCat, kind: vKind, year: vYear ? Number(vYear) : null, description: vDesc || null } });
      setVArch(''); setVTitle(''); setVYear(''); setVDesc(''); setVOk('Œuvre ajoutée au catalogue VOD.'); load();
    } catch (e: any) { setVErr(e?.message || 'Ajout impossible'); }
  };
  const toggleVod = async (v: VItem) => {
    try { await api(E.adminVodItem(v.id), { method: 'PATCH', body: { active: !v.active } }); setVods((l) => l.map((x) => (x.id === v.id ? { ...x, active: !v.active } : x))); }
    catch (e: any) { setVErr(e?.message || 'Modification impossible'); }
  };
  const removeVod = async (v: VItem) => {
    try { await api(E.adminVodItem(v.id), { method: 'DELETE' }); setVods((l) => l.filter((x) => x.id !== v.id)); }
    catch (e: any) { setVErr(e?.message || 'Suppression impossible'); }
  };
  const probeVod = async () => {
    if (!vArch.trim()) return; setVBusy(true); setVErr(''); setVOk('');
    try {
      const r = await api<any>(E.adminVodProbe, { query: { archiveId: vArch.trim() } });
      setVOk(r?.playable ? `✓ Fichier lisible : ${r.best?.name} (${r.count} fichier(s) lisible(s))` : 'Aucun fichier MP4 lisible trouvé pour cet identifiant.');
    } catch (e: any) { setVErr(e?.message || 'Vérification impossible'); } finally { setVBusy(false); }
  };

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return users;
    return users.filter((u) => nameOf(u).toLowerCase().includes(t) || (u.id || '').toLowerCase().includes(t) || (u.username || '').toLowerCase().includes(t));
  }, [users, q]);
  const top = useMemo(() => [...users].sort((a, b) => (b.conversations ?? 0) - (a.conversations ?? 0)).slice(0, 6), [users]);
  const maxConv = Math.max(1, ...top.map((u) => u.conversations ?? 0));
  const brokenUnavailable = useMemo(() => chs.filter((c) => hStatus(c) === 'broken'), [chs]);
  if (adminAllowed === false) return <section className="card admin-denied"><Icon n="shield" size={28} /><h1>Administration réservée</h1><p>Ce compte n’a pas les droits nécessaires pour accéder à la console.</p><Link className="btn" href="/admin/login">Connexion super-administrateur</Link><Link className="btn ghost" href="/">Retour au compte utilisateur</Link></section>;
  if (adminAllowed !== true) return <p className="muted">Vérification de l’accès administrateur…</p>;
  if (err && !stats) return <p className="err muted">{err}</p>;
  if (!stats) return <p className="muted">Chargement…</p>;

  const NAV: { id: Tab; label: string; icon: string }[] = [
    { id: 'overview', label: 'Supervision', icon: 'compass' },
    { id: 'clients', label: 'Clients', icon: 'users' },
    { id: 'payments', label: 'Encaissements', icon: 'credit' },
    { id: 'tv', label: 'Chaînes TV', icon: 'tv' },
    { id: 'vod', label: 'VOD', icon: 'play' },
    { id: 'channels', label: 'Chaînes & versions', icon: 'comment' },
    { id: 'iptv', label: 'IPTV : formules & droits', icon: 'crown' },
    { id: 'broadcasts', label: 'Annonces', icon: 'fire' },
    { id: 'plans', label: 'Offres OMNIX Plus', icon: 'crown' },
    { id: 'settings', label: 'Paramètres', icon: 'gear' },
    { id: 'terminal', label: 'Assistant OMNIX', icon: 'spark' },
  ];
  const TITLES: Record<Tab, string> = { overview: 'Supervision de la plateforme', clients: 'Gestion des clients', payments: 'Encaissements', tv: 'Chaînes TV en direct', vod: 'VOD — films, séries & anime', channels: 'Gestion des chaînes & versions', broadcasts: 'Annonces & communication', plans: 'Gestion des offres OMNIX Plus', iptv: 'IPTV — formules & droits de diffusion', settings: 'Paramètres de la plateforme', terminal: 'Assistant OMNIX — pilotage de la plateforme' };

  const cards = [
    { k: 'users', label: 'Clients', v: stats.users, icon: 'users', sub: 'comptes actifs' },
    { k: 'conversations', label: 'Conversations', v: stats.conversations, icon: 'chat', sub: 'threads' },
    { k: 'messages', label: 'Messages', v: stats.messages, icon: 'comment', sub: 'échangés' },
    { k: 'broadcasts', label: 'Annonces', v: stats.broadcasts, icon: 'fire', sub: 'diffusées' },
    { k: 'channels', label: 'Chaînes TV', v: stats.channels ?? chs.length, icon: 'tv', sub: 'en direct' },
    { k: 'iptvActive', label: 'Abonnements IPTV actifs', v: stats.iptvSubscriptions?.active ?? 0, icon: 'crown', sub: `${stats.iptvSubscriptions?.pending ?? 0} en attente` },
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
            <button onClick={copyUid} title="Copier mon UID" style={{ marginTop: 6, fontSize: 11, color: 'rgba(255,255,255,.92)', background: 'rgba(0,0,0,.20)', border: 0, borderRadius: 8, padding: '4px 8px', cursor: 'pointer', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {uidCopied ? '✓ UID copié' : 'UID : ' + ((user as any)?.id || '—')}
            </button>
          </div>
        </div>
      </aside>

      {/* Contenu */}
      <div className="acmain">
        <header className="achead">
          <h1>{TITLES[tab]}</h1>
          <span className="pill" role="status" title={err || undefined}><span className="dot" style={{ background: err ? '#ef4444' : lastRefreshed ? '#22c55e' : '#f59e0b' }} /> {err ? 'Synchronisation en erreur' : lastRefreshed ? `Données actualisées à ${lastRefreshed.toLocaleTimeString('fr-FR')}` : 'Chargement des données…'}</span>
          <span style={{ marginLeft: 'auto' }} />
          <button className="btn ghost" onClick={load} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Icon n="refresh" size={18} /> Actualiser
          </button>
          <Link className="btn ghost" href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icon n="home" size={18} /> Compte utilisateur</Link>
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

            <section className="card supervision-panel">
              <div className="supervision-heading">
                <div><span className="plans-eyebrow">CENTRE DE CONTRÔLE</span><h2>Santé de la plateforme</h2><p className="muted">État des flux TV, accès clients et catalogue. Sélectionnez un compte pour ouvrir ses outils de maintenance.</p></div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn ghost" onClick={removePersistentlyBrokenChannels} disabled={checking || !brokenUnavailable.length}>Recontrôler et retirer les flux en erreur ({brokenUnavailable.length})</button>
                  <button className="btn" onClick={checkTvAll} disabled={checking || chs.length===0}><Icon n="refresh" size={16}/>{checking?'Analyse en cours…':'Analyser toutes les chaînes'}</button>
                </div>
              </div>
              {chErr && <p className="err" role="alert">{chErr}</p>}{chOk && <p className="supervision-scan-result" role="status">{chOk}</p>}
              <div className="supervision-stats">
                <div><span>Chaînes disponibles</span><b>{chs.filter(c=>hStatus(c)==='working').length}<small> / {chs.length}</small></b></div>
                <div><span>Chaînes en erreur</span><b className="is-danger">{chs.filter(c=>hStatus(c)==='broken').length}</b></div>
                <div><span>Comptes clients</span><b>{users.length}</b></div>
                <div><span>Comptes suspendus</span><b className={users.some(u=>u.suspended)?'is-danger':''}>{users.filter(u=>u.suspended).length}</b></div>
                <div><span>Appareils actifs signalés</span><b>{users.reduce((n,u)=>n+(u.activeDevices||0),0)}</b></div>
              </div>
              <div className="supervision-columns">
                <section className="supervision-list-card">
                  <header><div><h3>Chaînes TV</h3><p className="muted">Sonde serveur · {chs.length} au total</p></div><span className="pill">{chs.filter(c=>hStatus(c)==='unknown').length} à vérifier</span></header>
                  <div className="supervision-list">
                    {chs.map(c=><div className="supervision-row" key={c.id}><div className="supervision-row-main"><b>{c.name}</b><small className="muted">{c.group || 'Autres'}{c.checkedAt ? ` · ${new Date(c.checkedAt).toLocaleString('fr-FR')}` : ' · Jamais testée'}</small></div><HealthBadge s={hStatus(c)}/>{hStatus(c)==='broken'&&<button className="btn ghost" onClick={()=>checkTvOne(c.id)}>Retester</button>}</div>)}
                    {!chs.length&&<p className="muted">Aucune chaîne disponible.</p>}
                  </div>
                </section>
                <section className="supervision-list-card">
                  <header><div><h3>Comptes utilisateurs</h3><p className="muted">Accès et appareils · {users.length} comptes</p></div><button className="btn ghost" onClick={()=>setTab('clients')}>Gérer tous</button></header>
                  <div className="supervision-list">
                    {users.map(u=><button key={u.id} className="supervision-user-row" onClick={()=>{setTab('clients');void openUserDetail(u.id)}}><span className="supervision-avatar">{initialsOf(nameOf(u))}</span><span className="supervision-row-main"><b>{nameOf(u)}</b><small className="muted">{shortId(u.id)} · {u.activeDevices||0} appareil(s) actif(s){u.lastSeen?` · vu ${ago(u.lastSeen)}`:''}</small></span><span className={`payment-status ${u.suspended?'status-failed':(u.activeDevices||0)>0?'status-accepted':'status-unknown'}`}>{u.suspended?'Suspendu':(u.activeDevices||0)>0?'En ligne':'Sans signal récent'}</span><Icon n="chevron" size={16}/></button>)}
                    {!users.length&&<p className="muted">Aucun compte recensé.</p>}
                  </div>
                </section>
              </div>
              <section className="supervision-catalog">
                <div><h3>Catalogue média</h3><p className="muted">État de publication — ne sonde pas la lecture des sources tierces.</p></div>
                <div className="supervision-catalog-stats">{[['Publiés',vods.filter(v=>v.active!==false).length],['Désactivés',vods.filter(v=>v.active===false).length],['Films',vods.filter(v=>v.kind==='movie').length],['Séries',vods.filter(v=>v.kind==='series').length],['Anime',vods.filter(v=>/anime/i.test(`${v.category} ${v.kind} ${v.title}`)).length]].map(([label,value])=><div key={String(label)}><span>{label}</span><b>{value}</b></div>)}</div>
              </section>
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
                  <th style={th}>Client</th><th style={th}>Identifiant</th><th style={th}>Conversations</th><th style={th}>Appareils · OMNIX+</th><th style={th}>Statut</th>
                </tr></thead>
                <tbody>
                  {filtered.map((u) => (
                    <tr key={u.id} onClick={() => openUserDetail(u.id)} style={{ borderTop: '1px solid var(--line)', cursor: 'pointer' }}>
                      <td style={td} data-label="Client">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ width: 34, height: 34, borderRadius: 10, background: 'var(--grad)', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700, flex: 'none' }}>{initialsOf(nameOf(u))}</span>
                          <b style={{ fontWeight: 600 }}>{nameOf(u)}</b>
                        </div>
                      </td>
                      <td style={td} data-label="Identifiant"><code style={{ fontSize: 12, color: 'var(--mut)' }}>{shortId(u.id)}</code></td>
                      <td style={td} data-label="Conversations">{u.conversations ?? 0}</td>
                      <td style={td} data-label="Appareils · OMNIX+">{u.activeDevices ?? 0} actif(s) · {u.plusStatus ? `${u.plusPlan || 'OMNIX+'} — ${u.plusStatus}` : 'Aucun abonnement'}</td>
                      <td style={td} data-label="Statut"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: u.suspended ? '#dc2626' : '#16a34a', fontWeight: 600 }}><span style={{ width: 7, height: 7, borderRadius: '50%', background: u.suspended ? '#ef4444' : (u.activeDevices||0)>0 ? '#22c55e' : '#94a3b8' }} /> {u.suspended ? 'Suspendu' : (u.activeDevices||0)>0 ? 'En ligne' : 'Sans signal récent'}{u.lastSeen ? <small className="muted" style={{display:'block',fontWeight:500,marginLeft:13}}>Vu {ago(u.lastSeen)}</small> : null}</span></td>
                    </tr>
                  ))}
                  {filtered.length === 0 && <tr><td style={td} colSpan={5} className="muted">Aucun client ne correspond.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'clients' && selectedUserId && (
          <section className="card" style={{padding:18,marginTop:14}}>
            <div style={{display:'flex',justifyContent:'space-between',gap:8,alignItems:'center'}}><h2 style={{margin:0,fontSize:17}}>Dossier diagnostic — {userDetail?.user?.username || shortId(selectedUserId)}</h2><button className="btn ghost" onClick={()=>{setSelectedUserId('');setUserDetail(null)}}>Fermer</button></div>
            {userDetailBusy && <p className="muted">Chargement du dossier…</p>}
            {userDetail && <>
              <div className="acgrid" style={{marginTop:14}}>
                {[['Créé',userDetail.user.createdAt ? new Date(userDetail.user.createdAt).toLocaleString() : 'Non disponible'],['OMNIX+',userDetail.subscription ? `${userDetail.subscription.plan_id || 'Offre'} · ${userDetail.subscription.status || 'statut inconnu'}` : 'Aucun abonnement enregistré'],['Appareils actifs',userDetail.activeDevices ?? 0],['Conversations',userDetail.usage?.conversations ?? 0],['Messages envoyés',userDetail.usage?.messagesSent ?? 0]].map(([k,v])=><div className="kpi" key={String(k)}><span className="muted">{k}</span><b style={{display:'block',fontSize:15,marginTop:8}}>{v}</b></div>)}
              </div>
              <h3>Contrôle du compte (restriction d’accès OMNIX)</h3>
              <p className="muted">{userDetail.control?.suspended ? `Suspendu · ${userDetail.control.reason || 'motif non précisé'}${userDetail.control.until ? ` · jusqu’au ${new Date(userDetail.control.until).toLocaleString()}` : ''}` : 'Compte non suspendu.'}</p>
              {userDetail.control?.suspended ? <button className="btn" disabled={userActionBusy} onClick={()=>updateUserControl(false)}>Rétablir l’accès</button> : <div style={{display:'grid',gap:8,maxWidth:540}}><input style={inp} placeholder="Motif obligatoire et visible à l’utilisateur" value={suspendReason} onChange={e=>setSuspendReason(e.target.value)} maxLength={500}/><input style={inp} type="datetime-local" value={suspendUntil} onChange={e=>setSuspendUntil(e.target.value)}/><button className="btn ghost" disabled={userActionBusy || !suspendReason.trim()} onClick={()=>updateUserControl(true)}>Suspendre le compte</button></div>}
              <h3>Bibliothèque / demandes TV</h3><p className="muted">Chaînes personnelles : {userDetail.library?.personalChannels?.length ?? 0} · demandes : {userDetail.library?.channelRequests ?? 0}. Les bibliothèques VOD et historiques non collectés ne sont pas disponibles.</p>
              {userDetail.library?.personalChannels?.map((c:any)=><div key={c.id}>{c.name} · {c.group}</div>)}
              <h3>Appareils enregistrés</h3>{userDetail.devices?.length ? userDetail.devices.map((d:any)=><div key={d.deviceId || d.device_id} style={{padding:'7px 0',borderTop:'1px solid var(--line)'}}>{d.name || 'Appareil'} · dernier contact {new Date(d.lastSeen || d.last_seen).toLocaleString()}</div>) : <p className="muted">Aucun appareil signalé depuis l’activation du suivi.</p>}
              <h3>Activités média enregistrées</h3>{userDetail.mediaActivity?.length ? userDetail.mediaActivity.map((a:any,i:number)=><div key={a.id || i} style={{padding:'7px 0',borderTop:'1px solid var(--line)'}}>{a.kind} · {a.title || a.item_id} · {new Date(a.requestedAt || a.requested_at).toLocaleString()}</div>) : <p className="muted">Aucune activité média enregistrée.</p>}
              <h3>Transactions OMNIX+</h3>{userDetail.transactions?.length ? userDetail.transactions.map((p:any)=><div key={p.id} style={{padding:'7px 0',borderTop:'1px solid var(--line)'}}>{p.plan_id} · {p.status} · {p.currency ? `${(Number(p.amount_minor||0)/100).toLocaleString('fr-FR')} ${p.currency}` : 'montant non renseigné'}</div>) : <p className="muted">Aucune transaction.</p>}
              <p className="muted" style={{fontSize:11}}>Ce dossier ne donne pas accès aux messages privés, mots de passe, jetons ou au contenu des flux vidéo.</p>
            </>}
          </section>
        )}

        {tab === 'payments' && (
          <section className="card payments-shell" style={{ padding: 22 }}>
            <div className="payments-heading">
              <span className="payments-logo"><Icon n="credit" size={24} /></span>
              <div><span className="plans-eyebrow">FINANCE · OMNIX PLUS</span><h2 style={{ margin: '4px 0', fontSize: 21 }}>Encaissements</h2><p className="muted" style={{margin:0,fontSize:13}}>Transactions confirmées par les événements du prestataire, remboursements et litiges.</p></div>
              <span className="payments-live"><i/> Journal prestataire</span>
            </div>
            {!paymentOverview && <div className="payments-empty"><span className="payments-logo"><Icon n="activity" size={22} /></span><div><b>Historique indisponible</b><p className="muted">Aucune donnée de paiement n’a pu être chargée. Vérifie la configuration du prestataire et réessaie.</p></div></div>}
            {paymentOverview && <>
              <div className="acgrid payments-kpis">
                {[
                  ['Acceptés', paymentOverview.totals?.accepted ?? 0], ['Refusés / échoués', paymentOverview.totals?.failed ?? 0],
                  ['Remboursés', paymentOverview.totals?.refunded ?? 0], ['Litiges ouverts', paymentOverview.totals?.disputed ?? 0],
                  ['Brut accepté', paymentOverview.totals?.currency ? formatMinorMoney(paymentOverview.totals.grossMinor, paymentOverview.totals.currency) : 'Devise non renseignée'],
                ].map(([label,value]) => <div className="kpi" key={String(label)}><span className="muted">{label}</span><b style={{ display:'block',fontSize:24,marginTop:8 }}>{value}</b></div>)}
              </div>
              <div className="payments-table-head"><div><h3>Activité récente</h3><p className="muted">Jusqu’à 300 transactions · triées de la plus récente à la plus ancienne</p></div><span className="pill">{(paymentOverview.items || []).length} lignes</span></div>
              <p className="muted" style={{fontSize:12}}>Statuts et devises affichés selon les événements réellement reçus. Les moyens de paiement activés sont configurés dans le compte prestataire.</p>
              <div style={{overflowX:'auto'}}><table className="actable payments-table" style={{width:'100%',borderCollapse:'collapse',fontSize:13}}><thead><tr style={{textAlign:'left'}}>{['Date','Client','Offre','Montant','Statut','Litige / reçu'].map(x=><th key={x} style={th}>{x}</th>)}</tr></thead><tbody>
                {(paymentOverview.items || []).map((p:any)=><tr key={p.id} style={{borderTop:'1px solid var(--line)'}}><td style={td}>{p.created_at ? new Date(p.created_at).toLocaleString('fr-FR') : '—'}</td><td style={td}><b>{[p.first_name,p.last_name].filter(Boolean).join(' ') || p.username || shortId(p.user_id)}</b><small className="muted" style={{display:'block'}}>{shortId(p.user_id)}</small></td><td style={td}>{p.plan_id || '—'}</td><td style={td}><b>{formatMinorMoney(p.amount_minor,p.currency)}</b></td><td style={td}><span className={`payment-status status-${String(p.status||'unknown').toLowerCase().replace(/[^a-z0-9_-]/g,'-')}`}>{p.status || 'inconnu'}</span></td><td style={td}>{p.disputed ? <span className="payment-dispute">Litige ouvert</span> : p.receipt_url ? <a href={p.receipt_url} target="_blank" rel="noreferrer">Voir reçu ↗</a> : '—'}</td></tr>)}
                {!(paymentOverview.items || []).length && <tr><td style={td} colSpan={6}>Aucune transaction prestataire enregistrée.</td></tr>}
              </tbody></table></div>
            </>}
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
                      {r.requester_id && <small className="muted" style={{ fontSize: 11 }}>Demandeur : {shortId(r.requester_id)} · à l’approbation, la chaîne est envoyée dans son compte.</small>}
                      {r.status !== 'approved' && (
                        <input value={reqUrls[r.id] || r.requested_url || ''} onChange={(e) => setReqUrls((m) => ({ ...m, [r.id]: e.target.value }))}
                          placeholder="URL du flux à publier (requise pour accepter)" style={{ ...inp, marginTop: 6 }} />
                      )}
                      <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {r.status !== 'approved' && <button className="btn" onClick={() => setReqStatus(r.id, 'approved')}>Approuver et envoyer</button>}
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
              {channels.length === 0 && <p className="muted" style={{ fontSize: 13 }}>Aucune chaîne au catalogue.</p>}
              {channels.map((ch) => <ChannelRow key={ch.id} ch={ch} onSave={updCatalogChannel} onDelete={delCatalogChannel} />)}
            </section>
          </>
        )}

        {tab === 'tv' && (
          <>
          <section className="acgrid">
            <div className="kpi"><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--mut)', fontSize: 13, fontWeight: 600 }}><span className="dot" style={{ background: '#22c55e' }} /> Fonctionnent</div><b style={{ fontSize: 30, display: 'block', margin: '8px 0 2px' }}>{chs.filter((c) => hStatus(c) === 'working').length}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>chaînes en ligne</span></div>
            <div className="kpi"><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--mut)', fontSize: 13, fontWeight: 600 }}><span className="dot" style={{ background: '#ef2f4b' }} /> En erreur</div><b style={{ fontSize: 30, display: 'block', margin: '8px 0 2px' }}>{chs.filter((c) => hStatus(c) === 'broken').length}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>à corriger</span></div>
            <div className="kpi"><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--mut)', fontSize: 13, fontWeight: 600 }}><span className="dot" style={{ background: '#b45309' }} /> Non vérifiées</div><b style={{ fontSize: 30, display: 'block', margin: '8px 0 2px' }}>{chs.filter((c) => hStatus(c) === 'unknown').length}</b><span style={{ fontSize: 12, color: 'var(--mut)' }}>jamais testées</span></div>
          </section>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', margin: '14px 0 0' }}>
            <button className="btn" onClick={checkTvAll} disabled={checking || chs.length === 0}>{checking ? 'Vérification en cours…' : 'Vérifier la santé des chaînes TV'}</button>
            <span className="muted" style={{ fontSize: 12 }}>Sonde chaque flux et marque Fonctionne / En erreur.</span>
            <Link href="/status" target="_blank" className="btn ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>Voir la page publique « État du service » ↗</Link>
          </div>
          {brokenUnavailable.length > 0 && (
            <section className="card" style={{ padding: 18, marginTop: 16, border: '1px solid #f3c6cf', background: 'linear-gradient(180deg,#fff,#fff6f8)' }}>
              <h2 style={{ marginTop: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8, color: '#be123c' }}>⚠ Chaînes en erreur ({brokenUnavailable.length})</h2>
              <div style={{ display: 'grid', gap: 8 }}>
                {brokenUnavailable.map((ch) => (
                  <div key={ch.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', borderTop: '1px solid var(--line)', paddingTop: 8, flexWrap: 'wrap' }}>
                    <div style={{ minWidth: 0 }}>
                      <b style={{ fontSize: 14 }}>{ch.name || 'Sans nom'}</b> <HealthBadge s={hStatus(ch)} />
                      {ch.lastError && <div className="err" style={{ fontSize: 12, margin: '2px 0 0' }}>⚠ {ch.lastError}</div>}
                    </div>
                    <button className="btn ghost" onClick={() => checkTvOne(ch.id)} style={{ padding: '6px 10px' }}>Tester</button>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="card" style={{ padding: 18, marginTop: 16 }}>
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
                <thead><tr style={{ textAlign: 'left', color: 'var(--mut)' }}><th style={th}>Chaîne</th><th style={th}>Groupe</th><th style={th}>Flux</th><th style={th}>Santé</th><th style={th}>Active</th><th style={th}></th></tr></thead>
                <tbody>
                  {chs.map((c) => (
                    <tr key={c.id} style={{ borderTop: '1px solid var(--line)' }}>
                      <td style={td}><b>{c.name}</b></td>
                      <td style={td}>{c.group || 'Autres'}</td>
                      <td style={{ ...td, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><code style={{ fontSize: 11 }} title={c.playUrl}>{c.playUrl}</code></td>
                      <td style={td}><div style={{ display: 'grid', gap: 4 }}><HealthBadge s={hStatus(c)} />{c.lastError && <span className="err" style={{ fontSize: 11 }} title={c.lastError}>⚠</span>}</div></td>
                      <td style={td}><div style={{ width: 96 }}><Toggle label={c.active ? 'Oui' : 'Non'} on={!!c.active} onClick={() => toggleChannel(c)} /></div></td>
                      <td style={td}><button className="btn ghost" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => removeChannel(c)}>Supprimer</button></td>
                    </tr>
                  ))}
                  {chs.length === 0 && <tr><td style={td} colSpan={6} className="muted">Aucune chaîne pour l’instant.</td></tr>}
                </tbody>
              </table>
            </div>
            {chs.length > 0 && <div style={{ marginTop: 12 }}><button className="btn ghost" style={{ padding: '6px 10px', fontSize: 12 }} onClick={clearChannels}>Tout supprimer</button></div>}
          </section>
          </>
        )}

        {tab === 'vod' && (
          <>
            <section className="card" style={{ padding: 18 }}>
              <h2 style={{ marginTop: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}><Icon n="play" size={18} /> Catalogue VOD <span style={{ fontSize: 12, color: 'var(--mut)', fontWeight: 500 }}>({vods.length})</span></h2>
              {vErr && <p className="err" style={{ margin: '0 0 8px' }}>{vErr}</p>}
              {vOk && <p className="muted" style={{ margin: '0 0 8px' }}>{vOk}</p>}
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 16 }} className="admin-grid">
                <form onSubmit={addVod} style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
                  <b style={{ fontSize: 14 }}>Ajouter une œuvre (archive.org)</b>
                  <div className="row">
                    <input value={vArch} onChange={(e) => setVArch(e.target.value)} placeholder="Identifiant archive.org (ex. his_girl_friday)" style={inp} />
                    <button type="button" className="btn ghost" disabled={vBusy || !vArch.trim()} onClick={probeVod}>{vBusy ? '…' : 'Vérifier'}</button>
                  </div>
                  <input value={vTitle} onChange={(e) => setVTitle(e.target.value)} placeholder="Titre affiché" style={inp} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 90px', gap: 10 }}>
                    <select value={vCat} onChange={(e) => setVCat(e.target.value)} style={inp}>
                      {['Films', 'Séries', 'Animation', 'Anime', 'Classiques 18+'].map((c) => <option key={c}>{c}</option>)}
                    </select>
                    <select value={vKind} onChange={(e) => setVKind(e.target.value)} style={inp}>
                      <option value="movie">Film</option><option value="series">Série</option><option value="short">Court-métrage</option>
                    </select>
                    <input value={vYear} onChange={(e) => setVYear(e.target.value)} placeholder="Année" inputMode="numeric" style={inp} />
                  </div>
                  <input value={vDesc} onChange={(e) => setVDesc(e.target.value)} placeholder="Description (optionnel)" style={inp} />
                  <button className="btn" disabled={!vArch.trim() || !vTitle.trim()}>Ajouter à la VOD</button>
                  <small className="muted">Seules les œuvres du domaine public / sous licence libre sans DRM (archive.org) sont autorisées. Les catalogues payants (Crunchyroll, Canal+…) ne sont pas intégrables.</small>
                </form>
                <div style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
                  <b style={{ fontSize: 14 }}>Repères</b>
                  <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
                    La catégorie <b>Classiques 18+</b> est masquée côté utilisateur jusqu’à confirmation d’âge (stockée dans le navigateur).
                    Les séries exposent automatiquement la liste de leurs épisodes lisibles.
                  </p>
                </div>
              </div>
              <div style={{ overflowX: 'auto', marginTop: 16 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                  <thead><tr style={{ textAlign: 'left', color: 'var(--mut)' }}><th style={th}>Œuvre</th><th style={th}>Catégorie</th><th style={th}>Type</th><th style={th}>Année</th><th style={th}>Active</th><th style={th}></th></tr></thead>
                  <tbody>
                    {vods.map((v) => (
                      <tr key={v.id} style={{ borderTop: '1px solid var(--line)' }}>
                        <td style={td}><b>{v.title}</b><div><code style={{ fontSize: 11, color: 'var(--mut)' }}>{v.archiveId}</code></div></td>
                        <td style={td}>{v.category}</td>
                        <td style={td}>{v.kind === 'series' ? 'Série' : v.kind === 'short' ? 'Court' : 'Film'}</td>
                        <td style={td}>{v.year || '—'}</td>
                        <td style={td}><div style={{ width: 96 }}><Toggle label={v.active ? 'Oui' : 'Non'} on={!!v.active} onClick={() => toggleVod(v)} /></div></td>
                        <td style={td}><button className="btn ghost" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => removeVod(v)}>Supprimer</button></td>
                      </tr>
                    ))}
                    {vods.length === 0 && <tr><td style={td} colSpan={6} className="muted">Aucune œuvre VOD pour l’instant.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          </>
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

        {tab === 'plans' && (
          <section className="admin-plans">
            <div className="card admin-plan-note"><b>Configuration OMNIX+</b><p>Tu peux préparer les trois offres et afficher des tarifs uniquement après validation. Les souscriptions restent désactivées tant qu’un prestataire de paiement, les conditions légales et la vérification serveur des droits ne sont pas en place.</p></div>
            {plans.map((plan) => (
              <article className="card admin-plan-editor" key={plan.id}>
                <div className="admin-plan-top"><div><h2>{plan.name}</h2><small className="muted">{plan.duration} · {plan.billingMode}</small></div><label className="admin-plan-toggle"><input type="checkbox" checked={plan.active} onChange={(e) => patchPlan(plan.id, { active: e.target.checked })} /> Paiements activés</label></div>
                <label>Nom de la formule<input value={plan.name} maxLength={48} onChange={(e) => patchPlan(plan.id, { name: e.target.value })} /></label>
                <label>Présentation<input value={plan.description} maxLength={180} onChange={(e) => patchPlan(plan.id, { description: e.target.value })} /></label>
                <p className="muted" style={{ margin: 0, fontSize: 12 }}><b>Durée / facturation :</b> {plan.duration} · {plan.billingMode === 'one-time' ? 'paiement unique' : plan.billingMode === 'annual' ? 'renouvellement annuel' : 'renouvellement mensuel'}</p>
                <label>Prix affiché (à confirmer avant publication)<input value={plan.priceLabel} maxLength={64} placeholder="Prix et devise à confirmer" onChange={(e) => patchPlan(plan.id, { priceLabel: e.target.value })} /></label>
                <label>Renouvellement<input value={plan.renewal} maxLength={180} onChange={(e) => patchPlan(plan.id, { renewal: e.target.value })} /></label>
                <label>Résiliation / remboursement<input value={plan.cancellation} maxLength={180} onChange={(e) => patchPlan(plan.id, { cancellation: e.target.value })} /></label>
                <label>Avantages prévus, un par ligne<textarea rows={4} value={plan.benefits.join('\n')} onChange={(e) => patchPlan(plan.id, { benefits: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 20) })} /></label>
                <label className="admin-plan-toggle"><input type="checkbox" checked={plan.featured} onChange={(e) => patchPlan(plan.id, { featured: e.target.checked })} /> Mettre en avant</label>
              </article>
            ))}
            {plansSaved && <p className="ok muted" role="status">{plansSaved}</p>}
            <button className="btn" onClick={savePlans}>Enregistrer les formules</button>
          </section>
        )}
        {tab === 'iptv' && (
          <>
            <section className="card" style={{ padding: 18 }}>
              <h2 style={{ marginTop: 0, fontSize: 16 }}>Formules IPTV</h2>
              <p className="muted" style={{ fontSize: 13 }}>Aucun paiement branché : ces formules sont affichées sur /iptv/abonnement mais la souscription reste indisponible tant qu'un prestataire de paiement n'est pas intégré.</p>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                  <thead><tr style={{ textAlign: 'left', color: 'var(--mut)' }}><th style={th}>Formule</th><th style={th}>Appareils</th><th style={th}>Prix</th><th style={th}>Active</th></tr></thead>
                  <tbody>
                    {iptvPkgs.map((p) => (
                      <tr key={p.id} style={{ borderTop: '1px solid var(--line)' }}>
                        <td style={td}><input value={p.name} style={{ ...inp, width: 160 }} onChange={(e) => setIptvPkgs((cur) => cur.map((x) => x.id === p.id ? { ...x, name: e.target.value } : x))} onBlur={(e) => patchIptvPackage(p.id, { name: e.target.value })} /></td>
                        <td style={td}><input type="number" min={1} value={p.deviceLimit} style={{ ...inp, width: 70 }} onChange={(e) => setIptvPkgs((cur) => cur.map((x) => x.id === p.id ? { ...x, deviceLimit: Number(e.target.value) } : x))} onBlur={(e) => patchIptvPackage(p.id, { deviceLimit: Number(e.target.value) })} /></td>
                        <td style={td}><input type="number" min={0} value={p.priceMinor} style={{ ...inp, width: 100 }} onChange={(e) => setIptvPkgs((cur) => cur.map((x) => x.id === p.id ? { ...x, priceMinor: Number(e.target.value) } : x))} onBlur={(e) => patchIptvPackage(p.id, { priceMinor: Number(e.target.value) })} /> {p.currency}</td>
                        <td style={td}><Toggle label={p.active ? 'Oui' : 'Non'} on={!!p.active} onClick={() => patchIptvPackage(p.id, { active: !p.active })} /></td>
                      </tr>
                    ))}
                    {iptvPkgs.length === 0 && <tr><td style={td} colSpan={4} className="muted">Chargement…</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card" style={{ padding: 18, marginTop: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: 16 }}>Droits de diffusion par chaîne</h2>
              <p className="muted" style={{ fontSize: 13 }}>Consigne ici chaque accord obtenu (diffuseur, pays couverts, période). Tant qu'une chaîne n'a pas de ligne ici, considère ses droits comme non vérifiés.</p>
              <form onSubmit={addLicense} style={{ display: 'grid', gap: 8, gridTemplateColumns: '1fr 1fr', marginBottom: 16 }}>
                <select value={licChannel} onChange={(e) => setLicChannel(e.target.value)} style={inp}>
                  <option value="">Choisir une chaîne…</option>
                  {chs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input value={licHolder} onChange={(e) => setLicHolder(e.target.value)} placeholder="Ayant droit / diffuseur" style={inp} />
                <input value={licTerr} onChange={(e) => setLicTerr(e.target.value)} placeholder="Pays autorisés, séparés par des virgules (CM, SN…)" style={inp} />
                <div className="row" style={{ gap: 8 }}>
                  <input type="date" value={licFrom} onChange={(e) => setLicFrom(e.target.value)} style={inp} title="Début de validité" />
                  <input type="date" value={licUntil} onChange={(e) => setLicUntil(e.target.value)} style={inp} title="Fin de validité" />
                </div>
                <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={licLive} onChange={(e) => setLicLive(e.target.checked)} /> Direct autorisé</label>
                <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={licReplay} onChange={(e) => setLicReplay(e.target.checked)} /> Replay autorisé</label>
                {licErr && <p className="err" style={{ gridColumn: '1 / -1', margin: 0 }}>{licErr}</p>}
                <button className="btn" style={{ gridColumn: '1 / -1' }}>Enregistrer le droit</button>
              </form>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                  <thead><tr style={{ textAlign: 'left', color: 'var(--mut)' }}><th style={th}>Chaîne</th><th style={th}>Ayant droit</th><th style={th}>Pays</th><th style={th}>Validité</th><th style={th}>Direct / Replay</th><th style={th}></th></tr></thead>
                  <tbody>
                    {iptvLicenses.map((l) => (
                      <tr key={l.id} style={{ borderTop: '1px solid var(--line)' }}>
                        <td style={td}><b>{l.channelName || '—'}</b></td>
                        <td style={td}>{l.rightsHolder || '—'}</td>
                        <td style={td}>{(l.territories || []).join(', ') || '—'}</td>
                        <td style={td}>{l.validFrom || '?'} → {l.validUntil || '∞'}</td>
                        <td style={td}>{l.liveAllowed ? '✓ Direct' : ''} {l.replayAllowed ? '✓ Replay' : ''}{!l.liveAllowed && !l.replayAllowed && '—'}</td>
                        <td style={td}><button className="btn ghost" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => removeLicense(l.id)}>Supprimer</button></td>
                      </tr>
                    ))}
                    {iptvLicenses.length === 0 && <tr><td style={td} colSpan={6} className="muted">Aucun droit enregistré pour l'instant.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          </>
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

        {tab === 'terminal' && <CmdTerminal onChanged={load} />}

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
function hStatus(ch?: { health?: string; status?: string }): Health {
  const s = ch?.health || (ch as any)?.status;
  return (!s || s === 'active' || !HEALTH[s as Health]) ? 'unknown' : (s as Health);
}
function HealthBadge({ s }: { s?: string }) {
  const h = HEALTH[(s as Health)] || HEALTH.unknown;
  return <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 9px', borderRadius: 10, background: h.bg, color: h.color, whiteSpace: 'nowrap' }}>{h.label}</span>;
}

function ChannelRow({ ch, onSave, onDelete }: { ch: CH; onSave: (id: string, p: Record<string, unknown>) => void; onDelete: (id: string) => void }) {
  const [o, setO] = useState(ch.original_url || '');
  const [f, setF] = useState(ch.french_url || '');
  const same = o === (ch.original_url || '') && f === (ch.french_url || '');
  return (
    <div style={{ borderTop: '1px solid var(--line)', padding: '12px 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}><b>{ch.name || 'Sans nom'}</b> {ch.category && <span className="muted" style={{ fontSize: 12 }}>· {ch.category}</span>}</div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <Badge on={ch.has_original} label="Original" />
          <Badge on={ch.has_french} label="FR" />
          <button className="btn ghost" onClick={() => onDelete(ch.id)} aria-label="Supprimer" style={{ padding: '6px 10px' }}><Icon n="out" size={16} /></button>
        </div>
      </div>
      <div className="chrow-inputs">
        <input value={o} onChange={(e) => setO(e.target.value)} placeholder="URL version originale" style={inp} />
        <input value={f} onChange={(e) => setF(e.target.value)} placeholder="URL version française" style={inp} />
      </div>
      <button className="btn" style={{ marginTop: 8 }} disabled={same} onClick={() => onSave(ch.id, { originalUrl: o || null, frenchUrl: f || null })}>Enregistrer les versions</button>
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

// --- Terminal CMD super-admin : console interactive avec l'agent OMNIX --------
type CmdLine = { id: number; kind: 'in' | 'out' | 'err' | 'sys'; text: string; at: string };
const sortCh = (a: Ch, b: Ch) => String(a.name || '').localeCompare(String(b.name || ''), 'fr', { sensitivity: 'base', numeric: true });
const CMD_TIPS = [
  'Combien de chaînes sont actives ?', 'Montre les chaînes d’information', 'Trie les chaînes par ordre alphabétique',
  'Vérifie la disponibilité de France 24', 'Diagnostique le compte avec UID …', 'Suspends le compte UID … motif « … »',
  'Désactive les paiements de la formule annuelle', 'Annonce une maintenance demain à 22 h', 'Résume l’état de la plateforme', 'Que peux-tu faire ?'
];
function CmdTerminal({ onChanged }: { onChanged?: () => void }) {
  const [lines, setLines] = useState<CmdLine[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [hist, setHist] = useState<string[]>([]);
  const [hi, setHi] = useState(-1);
  const endRef = useRef<HTMLDivElement>(null);
  const inpRef = useRef<HTMLTextAreaElement>(null);
  const idRef = useRef(1);
  const push = useCallback((L: Omit<CmdLine, 'id' | 'at'>[]) => {
    setLines((prev) => [...prev, ...L.map((x) => ({ ...x, id: idRef.current++, at: new Date().toLocaleTimeString('fr-FR') }))].slice(-400));
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      push([{ kind: 'sys', text: 'Bonjour. Je suis l’assistant OMNIX : décrivez simplement ce que vous souhaitez faire ou consulter sur la plateforme.' }]);
      try {
        const h = await api<any>(E.adminCmdHistory, { query: { limit: 20 } });
        if (!alive) return;
        const arr = list<any>(h);
        if (arr.length) push(arr.map((x) => ({ kind: 'sys' as const, text: `Demande récente : ${String(x.cmd)}` })));
      } catch {}
    })();
    return () => { alive = false; };
  }, [push]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [lines, busy]);
  useEffect(() => { inpRef.current?.focus(); }, []);

  const run = async (raw?: string) => {
    const cmd = (raw ?? input).trim();
    if (!cmd || busy) return;
    setInput(''); setHi(-1);
    setHist((h) => [cmd, ...h.filter((x) => x !== cmd)].slice(0, 60));
    push([{ kind: 'in', text: cmd }]);
    setBusy(true);
    try {
      const r = await api<any>(E.adminCmd, { method: 'POST', body: { message: cmd } });
      push([{ kind: r?.ok === false ? 'err' : 'out', text: String(r?.output ?? '(aucune sortie)') }]);
      if (onChanged) onChanged();
    } catch (e: any) { push([{ kind: 'err', text: '✗ ' + (e?.message || 'Erreur') }]); }
    finally { setBusy(false); inpRef.current?.focus(); }
  };
  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); run(); }
  };
  const clear = () => setLines([{ id: idRef.current++, at: new Date().toLocaleTimeString('fr-FR'), kind: 'sys', text: 'Conversation effacée. Vous pouvez écrire une demande en français.' }]);

  return (
    <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px', borderBottom: '1px solid var(--line)', flexWrap: 'wrap' }}>
        <b style={{ fontSize: 14 }}>Assistant OMNIX</b>
        <span className="pill" style={{ height: 24, fontSize: 11 }}><span className="dot" style={{ background: busy ? '#b45309' : '#22c55e' }} /> {busy ? 'Réponse en cours…' : 'Connecté'}</span>
        <span style={{ marginLeft: 'auto' }} />
        <button className="btn ghost" onClick={clear} style={{ padding: '6px 10px', fontSize: 12 }}>Effacer</button>
      </div>
      <div style={{ padding: '8px 16px', fontSize: 12, color: 'var(--mut)', background: 'var(--field)', borderBottom: '1px solid var(--line)' }}>
        Écrivez comme dans une conversation : posez une question ou demandez une action autorisée. Aucune commande technique n’est nécessaire. Chaque action sensible est tracée dans le journal d’audit.
      </div>
      <div className="cmd-out" role="log" aria-live="polite" aria-label="Conversation avec l’assistant OMNIX">
        {lines.map((l) => (
          <div key={l.id} className={`cmd-line ${l.kind}`}>
            <div className="cmd-bubble">
              <small className="cmd-who">{l.kind === 'in' ? 'Vous' : l.kind === 'sys' ? 'OMNIX' : 'Assistant OMNIX'}</small>
              <div className="cmd-text">{l.text}</div>
            </div>
          </div>
        ))}
        {busy && <div className="cmd-line sys"><div className="cmd-bubble"><small className="cmd-who">Assistant OMNIX</small><div className="cmd-text">Je prépare ma réponse…</div></div></div>}
        <div ref={endRef} />
      </div>
      <div className="cmd-tips" aria-label="Suggestions de demandes">
        {CMD_TIPS.map((t) => <button key={t} className="cmd-tip" onClick={() => run(t)} disabled={busy}>{t}</button>)}
      </div>
      <form className="cmd-bar" onSubmit={(e) => { e.preventDefault(); void run(); }}>
        <textarea ref={inpRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey}
          placeholder="Écrivez votre demande… (Maj + Entrée pour un retour à la ligne)" aria-label="Votre demande à l’assistant"
          rows={2} disabled={busy} />
        <button className="btn" type="submit" disabled={busy || !input.trim()}>{busy ? '…' : 'Envoyer'}</button>
      </form>
    </section>
  );
}
