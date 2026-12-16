'use client';
import { useEffect, useRef, useState } from 'react';

type Props = { src: string; poster?: string; live?: boolean; proxy?: (url: string) => Promise<string>; onRetry?: () => void };

/** HLS (hls.js) ou lecture directe. En direct : suit le bord du live, surveille les blocages, propose « Réessayer ». */
export default function Player({ src, poster, live, proxy, onRetry }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<any>(null);
  const px = useRef(proxy); px.current = proxy;
  const via = useRef(false); const forced = useRef(false); const retries = useRef(0); const stuck = useRef(0);
  const [cur, setCur] = useState(''); const [force, setForce] = useState(false); const [nonce, setNonce] = useState(0);
  const [err, setErr] = useState(''); const [behind, setBehind] = useState(false); const [loading, setLoading] = useState(true);

  useEffect(() => {
    via.current = false; forced.current = false; retries.current = 0; stuck.current = 0;
    setForce(false); setErr(''); setBehind(false); setLoading(true);
    if (px.current && /^http:\/\//i.test(src)) {
      via.current = true;
      px.current(src).then(setCur).catch((e) => setErr('Relais indisponible : ' + (e.message || 'erreur')));
    } else setCur(src);
  }, [src, nonce]);

  const fail = (why: string) => {
    if (px.current && !via.current) {
      via.current = true; retries.current = 0;
      px.current(src).then(setCur).catch((e) => setErr(why + ' (relais : ' + (e.message || 'erreur') + ')'));
    } else if (via.current && !forced.current) { forced.current = true; setForce(true); }
    else { setErr(why); setLoading(false); }
  };

  useEffect(() => {
    const v = ref.current; if (!v || !cur) return;
    let dead = false;
    const m3u8 = force || /m3u8/i.test(cur) || /m3u8/i.test(src);
    if (m3u8 && (force || !v.canPlayType('application/vnd.apple.mpegurl'))) {
      import('hls.js').then(({ default: Hls }) => {
        if (dead) return;
        if (!Hls.isSupported()) { fail('Lecture HLS non supportée sur cet appareil.'); return; }
        const hls = new Hls({ enableWorker: true, lowLatencyMode: false, liveSyncDurationCount: 3, liveMaxLatencyDurationCount: 8, backBufferLength: 30, maxBufferLength: 20 });
        hlsRef.current = hls; hls.loadSource(cur); hls.attachMedia(v);
        hls.on(Hls.Events.ERROR, (_: unknown, d: any) => {
          if (!d.fatal) return;
          if (d.type === Hls.ErrorTypes.NETWORK_ERROR && retries.current < 3) { retries.current++; hls.startLoad(); }
          else if (d.type === Hls.ErrorTypes.MEDIA_ERROR && retries.current < 3) { retries.current++; hls.recoverMediaError(); }
          else fail('Flux indisponible (' + d.details + ').');
        });
        v.play().catch(() => {});
      });
    } else { v.src = cur; v.play().catch(() => {}); }
    return () => { dead = true; hlsRef.current?.destroy(); hlsRef.current = null; v.removeAttribute('src'); v.load(); };
  }, [cur, force, nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  // Garde-fou : si rien ne démarre en 15 s, on passe à la solution suivante (relais, puis hls.js)
  useEffect(() => {
    if (!cur || err) return;
    const t = setTimeout(() => { const v = ref.current; if (v && v.readyState < 3) fail('Délai dépassé : la chaîne ne répond pas.'); }, 15000);
    return () => clearTimeout(t);
  }, [cur, force, nonce, err]); // eslint-disable-line react-hooks/exhaustive-deps

  const edge = () => {
    const v = ref.current; if (!v) return 0;
    const h = hlsRef.current;
    if (h && typeof h.liveSyncPosition === 'number' && h.liveSyncPosition > 0) return h.liveSyncPosition as number;
    return v.seekable && v.seekable.length ? v.seekable.end(v.seekable.length - 1) : 0;
  };
  useEffect(() => {
    if (!live || !cur) return;
    const t = setInterval(() => {
      const v = ref.current; if (!v) return;
      const e = edge(); setBehind(e > 0 && e - v.currentTime > 20);
      if (!v.paused && v.readyState < 3) {
        stuck.current++;
        if (stuck.current === 7) { hlsRef.current?.startLoad(); if (e > 0) v.currentTime = e; }
        if (stuck.current >= 20) { stuck.current = 0; fail('Flux interrompu.'); }
      } else stuck.current = 0;
    }, 1500);
    return () => clearInterval(t);
  }, [live, cur]); // eslint-disable-line react-hooks/exhaustive-deps
  const goLive = () => { const v = ref.current; const e = edge(); if (v && e > 0) { v.currentTime = e; v.play().catch(() => {}); setBehind(false); } };
  const retry = () => { if (onRetry) onRetry(); else setNonce((n) => n + 1); };

  return (
    <>
      <div className="vwrap">
        <video ref={ref} poster={poster} controls playsInline className="player"
          onPlaying={() => { setLoading(false); retries.current = 0; stuck.current = 0; }} onCanPlay={() => setLoading(false)} onWaiting={() => setLoading(true)}
          onError={() => fail('Lecture impossible : format non pris en charge ou flux indisponible.')} />
        {loading && !err && <span className="spin" />}
        {live && !err && !loading && <span className="live"><i />EN DIRECT</span>}
        {live && behind && <button className="btn golive" onClick={goLive}>Revenir au direct</button>}
      </div>
      {err && <div className="perr"><p className="err">{err}</p><button className="btn" onClick={retry}>Réessayer</button></div>}
    </>
  );
}
