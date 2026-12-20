'use client';
import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icons';
import Player from '@/components/Player';
import { proxied } from '@/lib/stream';
import { api, isDisallowedRemoteUrl, list, media } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import { parseM3U, type Channel } from '@/lib/m3u';

function Logo({ src }: { src?: string }) {
  const [bad, setBad] = useState(false);
  return src && !bad ? <img src={media(src)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} /> : <span className="ph"><Icon n="tv" size={32} /></span>;
}
const LS = 'omnix.iptv';
const PAGE = 120;

export default function Iptv() {
  const { user } = useRequireAuth();
  const [tab, setTab] = useState<'omnix' | 'mine'>('omnix');
  const [omnix, setOmnix] = useState<Channel[] | null>(null);
  const [mine, setMine] = useState<Channel[]>([]); const [url, setUrl] = useState('');
  const [group, setGroup] = useState(''); const [q, setQ] = useState(''); const [max, setMax] = useState(PAGE);
  const [now, setNow] = useState<{ name: string; src: string; ch: Channel } | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);

  useEffect(() => { try { const s = JSON.parse(localStorage.getItem(LS) || 'null'); if (s) { setMine(s.channels ?? []); setUrl(s.url ?? ''); } } catch {} }, []);
  useEffect(() => {
    if (!user) return;
    api<any>(E.tvChannels).then((r) => setOmnix(list<any>(r).map((c) => ({ name: c.name, url: c.playUrl, logo: c.logo, group: c.group || 'Autres' })))).catch(() => setOmnix([]));
  }, [user]);

  const channels = tab === 'omnix' ? omnix ?? [] : mine;
  const groups = useMemo(() => Array.from(new Set(channels.map((c) => c.group || 'Autres'))).sort(), [channels]);
  const shown = useMemo(() => channels.filter((c) => (!group || c.group === group) && (!q || c.name.toLowerCase().includes(q.toLowerCase()))), [channels, group, q]);
  useEffect(() => { setGroup(''); setMax(PAGE); }, [tab]);

  const save = (channels: Channel[], u: string) => { setMine(channels); try { localStorage.setItem(LS, JSON.stringify({ url: u, channels })); } catch { setErr('Playlist trop volumineuse pour être mémorisée (lecture possible pour cette session).'); } };
  const load = async () => {
    setBusy(true); setErr('');
    try {
      if (isDisallowedRemoteUrl(url.trim())) throw new Error('Cette source de flux est bloquée.');
      const r = await fetch(url.trim()); if (!r.ok) throw new Error('HTTP ' + r.status);
      const ch = parseM3U(await r.text()); if (!ch.length) throw new Error('Aucune chaîne trouvée.'); save(ch, url.trim());
    } catch (e: any) { setErr((e.message || 'Erreur') + ' — si le serveur refuse (CORS), téléchargez le fichier .m3u puis importez-le.'); }
    setBusy(false);
  };
  const importFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setErr('');
    const ch = parseM3U(await f.text()); if (!ch.length) return setErr('Aucune chaîne trouvée.'); save(ch, '');
  };
  const play = async (c: Channel) => {
    setErr('');
    if (isDisallowedRemoteUrl(c.url)) { setErr('Cette source de flux est bloquée.'); return; }
    if (tab === 'omnix') {
      try { const r = await api<any>(E.tvResolve, { body: { playUrl: c.url } }); setNow({ name: c.name, src: r?.url || c.url, ch: c }); } catch (e: any) { setErr(e.message); }
    } else setNow({ name: c.name, src: c.url, ch: c });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!user) return null;
  return (
    <>
      <h1>TV en direct</h1>
      {now && <div className="card"><b>{now.name}</b><Player src={now.src} proxy={proxied} live onRetry={() => play(now.ch)} /></div>}
      <div className="tabs" style={{ marginBottom: 12 }}>
        <button className={tab === 'omnix' ? 'on' : ''} onClick={() => setTab('omnix')}>Chaînes OMNIX</button>
        <button className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>Ma playlist</button>
      </div>
      {tab === 'mine' && (
        <div className="card">
          <input placeholder="URL d’une playlist M3U / M3U8" value={url} onChange={(e) => setUrl(e.target.value)} />
          <div className="row"><button className="btn" disabled={busy || !url.trim()} onClick={load}>{busy ? '…' : 'Charger'}</button>
            <label className="btn ghost">Importer un fichier<input hidden type="file" accept=".m3u,.m3u8,text/plain,audio/x-mpegurl" onChange={importFile} /></label></div>
          <small>Utilisez uniquement des playlists et flux dont vous avez le droit de diffusion. Les flux en http ne passent pas sur un site https.</small>
        </div>
      )}
      {err && <p className="err">{err}</p>}
      <div className="row" style={{ marginBottom: 10 }}>
        <input placeholder="Rechercher une chaîne" value={q} onChange={(e) => { setQ(e.target.value); setMax(PAGE); }} />
        <select value={group} onChange={(e) => { setGroup(e.target.value); setMax(PAGE); }} style={{ maxWidth: 160 }}><option value="">Tous</option>{groups.map((g) => <option key={g}>{g}</option>)}</select>
      </div>
      {tab === 'omnix' && omnix === null && <p className="muted">Chargement…</p>}
      {channels.length === 0 && !(tab === 'omnix' && omnix === null) && <p className="muted">{tab === 'mine' ? 'Aucune playlist chargée.' : 'Aucune chaîne disponible.'}</p>}
      <div className="grid">
        {shown.slice(0, max).map((c, i) => (
          <button key={c.url + i} className="chan" onClick={() => play(c)}>
            <Logo src={c.logo} />
            <small>{c.name}</small>
          </button>
        ))}
      </div>
      {shown.length > max && <p style={{ textAlign: 'center' }}><button className="btn ghost" onClick={() => setMax(max + PAGE)}>Voir plus ({shown.length - max})</button></p>}
    </>
  );
}
