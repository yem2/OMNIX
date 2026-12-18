'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icons';
import Player, { type PlayerHandle } from '@/components/Player';
import { proxied } from '@/lib/stream';
import { api, list, media } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import { parseM3U, type Channel } from '@/lib/m3u';

const HUES = ['#e5484d', '#f76b15', '#ffb224', '#30a46c', '#12a594', '#0091ff', '#3e63dd', '#8e4ec6', '#d6409f', '#e93d82'];
function initialsOf(name?: string) {
  const p = String(name || '').trim().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  if (!p.length) return '?';
  return ((p[0]?.[0] || '') + (p[1]?.[0] || p[0]?.[1] || '')).toUpperCase();
}
function hueOf(name?: string) {
  let h = 0; const s = String(name || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return HUES[h % HUES.length];
}
function Logo({ src, name }: { src?: string | null; name?: string }) {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [src]);
  if (src && !bad) return <img src={media(src)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} />;
  // Repli quand le logo manque ou ne charge pas : pastille colorée avec les initiales de la chaîne.
  return <span className="ph" style={{ background: hueOf(name), color: '#fff', fontWeight: 800, fontSize: 20, letterSpacing: '.02em' }}>{initialsOf(name)}</span>;
}
const LS = 'omnix.iptv';
const QUALITIES: [string, string][] = [['auto', 'Auto'], ['1080', '1080p'], ['780', '720p'], ['480', '480p'], ['360', '360p'], ['240', '240p'], ['144', '144p']];
const LADDER = QUALITIES.map((x) => x[0]);
const PAGE = 120;

function youtubeEmbedUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (!['www.youtube.com', 'youtube.com', 'm.youtube.com'].includes(u.hostname) && u.hostname !== 'youtu.be') return null;
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1` : null;
    }
    const parts = u.pathname.split('/').filter(Boolean);
    const id = u.searchParams.get('v') || (['live', 'embed', 'shorts'].includes(parts[0]) ? parts[1] : null);
    if (id) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1`;
    const channelIndex = parts.indexOf('channel');
    if (channelIndex >= 0 && parts[channelIndex + 1] && parts[channelIndex + 2] === 'live') {
      return `https://www.youtube-nocookie.com/embed/live_stream?channel=${encodeURIComponent(parts[channelIndex + 1])}&autoplay=1`;
    }
  } catch {}
  return null;
}

export default function Iptv() {
  const { user } = useRequireAuth();
  const [tab, setTab] = useState<'omnix' | 'mes' | 'mine'>('omnix');
  const [omnix, setOmnix] = useState<Channel[] | null>(null);
  const [myCh, setMyCh] = useState<Channel[] | null>(null);
  const [reqs, setReqs] = useState<{ id: string; channel_name?: string | null; requested_url?: string | null; status?: string; created_at?: string }[]>([]);
  const [mine, setMine] = useState<Channel[]>([]); const [url, setUrl] = useState('');
  const [group, setGroup] = useState(''); const [q, setQ] = useState(''); const [max, setMax] = useState(PAGE);
  const [now, setNow] = useState<{ name: string; src: string; relay?: string; ch: Channel } | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [qual, setQual] = useState('auto');
  const [chk, setChk] = useState<{ busy: boolean; total: number; done: number } | null>(null);
  const playerRef = useRef<PlayerHandle>(null);
  const [showReq, setShowReq] = useState(false); const [reqName, setReqName] = useState(''); const [reqUrl, setReqUrl] = useState(''); const [reqNote, setReqNote] = useState(''); const [reqLang, setReqLang] = useState('original'); const [reqSent, setReqSent] = useState(false); const [reqErr, setReqErr] = useState(''); const [reqMsg, setReqMsg] = useState('');

  useEffect(() => { try { const s = JSON.parse(localStorage.getItem(LS) || 'null'); if (s) { setMine(s.channels ?? []); setUrl(s.url ?? ''); } setQual(localStorage.getItem('omnix.tvq') || 'auto'); } catch {} }, []);
  const loadChannels = () => {
    if (!user) return;
    api<any>(E.tvChannels)
      .then((r) => setOmnix(list<any>(r).map((c) => ({ name: c.name, url: c.playUrl, logo: c.logo, group: c.group || 'Autres', owner: !!c.ownerId }))))
      .catch((e: any) => { setOmnix([]); setErr('Chaînes indisponibles : ' + (e?.message || 'erreur')); });
    api<any>(E.tvRequests).then((r) => setReqs(list<any>(r))).catch(() => {});
  };
  const loadMy = () => {
    if (!user) return;
    api<any>(E.tvMyChannels)
      .then((r) => setMyCh(list<any>(r).map((c) => ({ id: c.id, name: c.name, url: c.playUrl, logo: c.logo, group: c.group || 'Autres', owner: !!c.ownerId, ownerId: c.ownerId ?? null }))))
      .catch(() => setMyCh([]));
  };
  // Vérifie la disponibilité des chaînes du compte, par lots (le serveur borne chaque
  // appel dans le temps pour rester sous la limite serverless). Les chaînes du
  // catalogue global sont sondées par le super-admin (150+ flux).
  const checkMine = async () => {
    if (chk?.busy) return;
    setChk({ busy: true, total: myCh?.length || 0, done: 0 });
    try {
      let offset = 0;
      for (let round = 0; round < 10; round++) {
        const r = await api<any>(E.tvMyChannelsCheck, { method: 'POST', body: { offset } });
        const total = Number(r?.total) || 0;
        const done = Number(r?.checked) || 0;
        offset = Number(r?.nextOffset ?? (offset + done));
        setChk({ busy: true, total, done: offset });
        if (!r?.remaining || !done) break;
        if (total && offset >= total) break;
      }
    } catch (e: any) { setErr('Vérification impossible : ' + (e?.message || 'erreur')); }
    setChk(null);
    loadMy();
  };
  useEffect(() => { loadChannels(); loadMy(); }, [user]);

  const channels = tab === 'omnix' ? omnix ?? [] : tab === 'mes' ? myCh ?? [] : mine;
  const groups = useMemo(() => Array.from(new Set(channels.map((c) => c.group || 'Autres'))).sort(), [channels]);
  const shown = useMemo(() => channels
    .filter((c) => (!group || c.group === group) && (!q || c.name.toLowerCase().includes(q.toLowerCase())))
    // Liste toujours classée par ordre alphabétique (chaînes OMNIX, mes chaînes, playlist).
    .slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'fr', { sensitivity: 'base', numeric: true })), [channels, group, q]);
  useEffect(() => { setGroup(''); setMax(PAGE); }, [tab]);
  // Renouvelle le jeton/URL du flux en continu (les fournisseurs IPTV signent l'URL
  // avec une courte durée de vie) : on ré-appelle tv/live/resolve et on échange la
  // source HLS à la volée, sans couper la lecture. Évite le « ça marchait puis ça bug ».
  useEffect(() => {
    if ((tab !== 'omnix' && tab !== 'mes') || !now) return;
    const id = setInterval(async () => {
      try {
        const r = await api<any>(E.tvResolve, { body: { playUrl: now.ch.url, quality: qualityFor(0) } });
        const u = r?.url; if (u) { const pick = /^http:\/\//i.test(u) && r?.relay ? r.relay : u; playerRef.current?.update(pick); }
      } catch {}
    }, 100000);
    return () => clearInterval(id);
  }, [now, tab, qual]);

  const save = (channels: Channel[], u: string) => { setMine(channels); try { localStorage.setItem(LS, JSON.stringify({ url: u, channels })); } catch { setErr('Playlist trop volumineuse pour être mémorisée (lecture possible pour cette session).'); } };
  const load = async () => {
    setBusy(true); setErr('');
    try {
      const r = await fetch(url.trim()); if (!r.ok) throw new Error('HTTP ' + r.status);
      const ch = parseM3U(await r.text()); if (!ch.length) throw new Error('Aucune chaîne trouvée.'); save(ch, url.trim());
    } catch (e: any) { setErr((e.message || 'Erreur') + ' — si le serveur refuse (CORS), téléchargez le fichier .m3u puis importez-le.'); }
    setBusy(false);
  };
  const importFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setErr('');
    const ch = parseM3U(await f.text()); if (!ch.length) return setErr('Aucune chaîne trouvée.'); save(ch, '');
  };
  // Qualité : celle choisie, puis de plus en plus basse à chaque reconnexion (connexion faible)
  const qualityFor = (attempt: number) => LADDER[Math.min(LADDER.length - 1, Math.max(0, LADDER.indexOf(qual)) + Math.floor(attempt / 2))];
  const play = async (c: Channel, attempt = 0) => {
    setErr('');
    // Fragment de cache-busting : il est ignoré par le réseau (jamais envoyé) mais
    // change la valeur de `src` à chaque reconnexion, forçant le Player à détruire
    // l'ancienne instance HLS et à rejouer réellement (sinon « Reconnexion… » en boucle).
    const bust = attempt > 0 ? '#r' + attempt : '';
    if (tab === 'omnix' || tab === 'mes') {
      try {
        const r = await api<any>(E.tvResolve, { body: { playUrl: c.url, quality: qualityFor(attempt) } });
        const src = r?.url || c.url;
        // Relais signé fourni par le backend (/stream?u&e&s) : utilisé directement pour
        // les flux http:// (injouables sur un site https) et comme repli sinon.
        const relay = r?.relay ? r.relay + bust : undefined;
        setNow({ name: c.name, src: src + bust, relay, ch: c });
      } catch (e: any) { if (attempt > 0) throw e; setErr(e.message); }
    } else setNow({ name: c.name, src: c.url + bust, ch: c });
    if (attempt === 0) window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  if (!user) return null;
  const sendReq = async () => {
    setReqErr(''); setReqMsg('');
    try {
      const r = await api<any>(E.tvRequests, { method: 'POST', body: { channelName: reqName, requestedUrl: reqUrl || null, note: reqNote || null, language: reqLang } });
      setReqSent(true); setReqName(''); setReqUrl(''); setReqNote('');
      if (r?.accepted) { setReqMsg('Chaîne déjà disponible : elle a été ajoutée à votre compte (onglet « Mes chaînes »).'); loadChannels(); loadMy(); }
      else setReqMsg('Demande reçue. OMNIX la traite : dès que la chaîne est disponible, elle est acceptée et envoyée dans votre compte (onglet « Mes chaînes »).');
      api<any>(E.tvRequests).then((x) => setReqs(list<any>(x))).catch(() => {});
    } catch (e: any) { setReqErr(e.message); }
  };
  return (
    <>
      <h1>TV en direct</h1>
      <button className="btn ghost" style={{ marginBottom: 12 }} onClick={() => { setShowReq((v) => !v); setReqSent(false); }}><Icon n="plus" size={18} /> Demander une chaîne</button>
      {showReq && (
        <div className="card" style={{ marginBottom: 12 }}>
          <h2>Demander l’ajout d’une chaîne</h2>
          <input placeholder="Nom de la chaîne" value={reqName} onChange={(e) => setReqName(e.target.value)} />
          <input placeholder="URL du flux (optionnel)" value={reqUrl} onChange={(e) => setReqUrl(e.target.value)} />
          <select value={reqLang} onChange={(e) => setReqLang(e.target.value)}>
            <option value="original">Version originale</option>
            <option value="french">Version française</option>
            <option value="both">Les deux</option>
          </select>
          <input placeholder="Précisions (optionnel)" value={reqNote} onChange={(e) => setReqNote(e.target.value)} />
          <button className="btn" disabled={!reqName.trim() && !reqUrl.trim()} onClick={sendReq}>{reqSent ? 'Demande envoyée ✓' : 'Envoyer la demande'}</button>
          {reqErr && <p className="err">{reqErr}</p>}
          {reqSent && <p className="muted">{reqMsg || 'Merci, votre demande a été transmise à OMNIX.'}</p>}
        </div>
      )}
      {now && <div className="card"><b>{now.name}</b>{youtubeEmbedUrl(now.src) ? <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', marginTop: 8 }}><iframe title={now.name} src={youtubeEmbedUrl(now.src)!} allow="autoplay; encrypted-media; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, borderRadius: 10 }} /></div> : <Player ref={playerRef} src={now.src} relay={now.relay} chanKey={now.ch.url} proxy={proxied} live onReconnect={(n) => play(now.ch, n)} />}</div>}
      <div className="row" style={{ marginBottom: 8 }}><small style={{ flex: 1 }}>Qualité de lecture</small><select style={{ maxWidth: 130 }} value={qual} onChange={(e) => { setQual(e.target.value); try { localStorage.setItem('omnix.tvq', e.target.value); } catch {} }}>{QUALITIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div className="tabs" style={{ marginBottom: 12 }}>
        <button className={tab === 'omnix' ? 'on' : ''} onClick={() => setTab('omnix')}>Chaînes OMNIX</button>
        <button className={tab === 'mes' ? 'on' : ''} onClick={() => { setTab('mes'); loadMy(); loadChannels(); }}>Mes chaînes{myCh && myCh.some((c) => c.owner) ? ' •' : ''}</button>
        <button className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>Ma playlist</button>
      </div>
      {tab === 'mes' && (
        <div className="row" style={{ marginBottom: 10, gap: 8 }}>
          <button className="btn ghost" disabled={!!chk?.busy || !myCh} onClick={checkMine}>
            {chk?.busy ? `Vérification… ${chk.done}/${chk.total || '?'}` : 'Vérifier la disponibilité'}
          </button>
          {myCh && myCh.some((c) => c.owner) && <small className="muted" style={{ margin: 0 }}>Les chaînes ajoutées depuis une demande sont testées ici.</small>}
        </div>
      )}
      {tab === 'mes' && reqs.length > 0 && (
        <div className="card" style={{ marginBottom: 12 }}>
          <b style={{ fontSize: 13 }}>Mes demandes de chaînes</b>
          <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
            {reqs.slice(0, 8).map((r) => (
              <div key={r.id} className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 13 }}>{r.channel_name || r.requested_url || 'Chaîne'}</span>
                <small className="muted" style={{ margin: 0 }}>{r.status === 'approved' ? 'Acceptée — envoyée dans votre compte ✓' : r.status === 'rejected' ? 'Refusée' : 'En cours de traitement par OMNIX'}</small>
              </div>
            ))}
          </div>
        </div>
      )}
      {tab === 'mine' && (
        <div className="card">
          <input placeholder="URL d’une playlist M3U / M3U8" value={url} onChange={(e) => setUrl(e.target.value)} />
          <div className="row"><button className="btn" disabled={busy || !url.trim()} onClick={load}>{busy ? '…' : 'Charger'}</button>
            <label className="btn ghost">Importer un fichier<input hidden type="file" accept=".m3u,.m3u8,text/plain,audio/x-mpegurl" onChange={importFile} /></label></div>
          <small>Utilisez uniquement des playlists et flux dont vous avez le droit de diffusion. Les flux en http ne passent pas sur un site https.</small>
        </div>
      )}
      {err && <div className="card" role="alert"><p className="err">{err}</p><button className="btn ghost" onClick={() => { setErr(''); loadChannels(); loadMy(); }}>Réessayer le chargement des chaînes</button></div>}
      <div className="row" style={{ marginBottom: 10 }}>
        <input placeholder="Rechercher une chaîne" value={q} onChange={(e) => { setQ(e.target.value); setMax(PAGE); }} />
        <select value={group} onChange={(e) => { setGroup(e.target.value); setMax(PAGE); }} style={{ maxWidth: 160 }}><option value="">Tous</option>{groups.map((g) => <option key={g}>{g}</option>)}</select>
      </div>
      {tab === 'omnix' && omnix === null && <p className="muted">Chargement…</p>}
      {tab === 'mes' && myCh === null && <p className="muted">Chargement…</p>}
      {channels.length === 0 && !(tab === 'omnix' && omnix === null) && !(tab === 'mes' && myCh === null) && <p className="muted">{tab === 'mine' ? 'Aucune playlist chargée.' : tab === 'mes' ? 'Aucune chaîne personnelle pour l’instant. Demandez une chaîne : dès qu’elle est disponible, elle arrive ici.' : 'Aucune chaîne disponible.'}</p>}
      <div className="grid">
        {shown.slice(0, max).map((c, i) => (
          <button key={c.url + i} className="chan" onClick={() => play(c)}>
            <Logo src={c.logo} name={c.name} />
            <small>{c.name}</small>
          </button>
        ))}
      </div>
      {shown.length > max && <p style={{ textAlign: 'center' }}><button className="btn ghost" onClick={() => setMax(max + PAGE)}>Voir plus ({shown.length - max})</button></p>}
    </>
  );
}
