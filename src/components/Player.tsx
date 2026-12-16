'use client';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

type Props = {
  src: string; poster?: string; live?: boolean; chanKey?: string;
  /** Repli relayé signé (/stream?u&e&s) fourni par le backend : essayé avant `proxy`. */
  relay?: string;
  proxy?: (url: string) => Promise<string>;
  /** Re-résout la chaîne (nouvelle URL, qualité plus basse). Peut échouer : le lecteur retentera. */
  onReconnect?: (attempt: number) => void | Promise<void>;
};
export interface PlayerHandle { /** Échange la source en cours sans recharger le lecteur (URL fraîche / token renouvelé). */ update: (url: string) => void; }
const MAX = 6;

/**
 * Lecteur HLS en direct : ne montre jamais d'erreur de délai. En cas de blocage, de coupure ou de fin de flux,
 * il bascule (relais, hls.js) puis se reconnecte automatiquement avec une nouvelle URL, qualité réduite si besoin.
 */
const Player = forwardRef<PlayerHandle, Props>(function Player({ src, poster, live, chanKey, relay, proxy, onReconnect }, ref) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<any>(null);
  const px = useRef(proxy); px.current = proxy;
  const rl = useRef(relay); rl.current = relay;
  const rc = useRef(onReconnect); rc.current = onReconnect;
  const via = useRef(false); const forced = useRef(false); const retries = useRef(0); const stuck = useRef(0); const healthy = useRef(0);
  const started = useRef(false); const attempt = useRef(0); const prefer = useRef(false); const timer = useRef<any>(null);
  const [cur, setCur] = useState(''); const [force, setForce] = useState(false); const [nonce, setNonce] = useState(0);
  const [behind, setBehind] = useState(false); const [loading, setLoading] = useState(true); const [status, setStatus] = useState<'ok' | 'reconnect' | 'down'>('ok');

  function reconnect() {
    if (attempt.current >= MAX) { setStatus('down'); setLoading(false); return; }
    attempt.current++; setStatus('reconnect'); setLoading(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (rc.current) Promise.resolve(rc.current(attempt.current)).catch(() => reconnect());
      else setNonce((n) => n + 1);
    }, Math.min(1500 * attempt.current, 8000));
  }
  function fail() {
    // 1) Repli relayé signé fourni par le backend (même origine, contourne CORS et
    //    mixed-content sans repasser par un second appel d'authentification).
    if (rl.current && !via.current) {
      via.current = true; retries.current = 0; setCur(rl.current);
    }
    // 2) Sinon proxy historique (/stream/sign) si disponible.
    else if (px.current && !via.current) { via.current = true; retries.current = 0; px.current(src).then(setCur).catch(() => reconnect()); }
    else if (via.current && !forced.current) { forced.current = true; setForce(true); }
    else reconnect();
  }

  useImperativeHandle(ref, () => ({
    update(s: string) {
      const v = videoRef.current; if (!v) return;
      via.current = false; forced.current = false;
      setStatus('ok'); setLoading(false);
      const isHls = /m3u8/i.test(s) || s.startsWith('/stream') || s.includes('/proxy?u=');
      if (isHls && hlsRef.current) hlsRef.current.loadSource(s);           // échange fluide, sans couper la lecture
      else if (hlsRef.current) hlsRef.current.loadSource(s);
      else { v.src = s; v.play().catch(() => {}); }
    },
  }), []);

  useEffect(() => { attempt.current = 0; prefer.current = false; setStatus('ok'); }, [chanKey]);
  useEffect(() => {
    via.current = false; forced.current = false; retries.current = 0; stuck.current = 0; healthy.current = 0; started.current = false;
    setForce(false); setBehind(false); setLoading(true);
    // Lecture DIRECTE en priorité (côté client, sans relay Vercel) : seul un flux en
    // http:// (injouable directement) passe par le relay. Sinon on tente le direct, et
    // le relay n'intervient qu'en dernier recours via fail(). Évite les coupures du
    // relay serverless Vercel sur les flux live.
    if (/^http:\/\//i.test(src) && rl.current) {
      via.current = true; setCur(rl.current);
    } else if (px.current && /^http:\/\//i.test(src)) {
      via.current = true;
      px.current(src).then(setCur).catch(() => reconnect());
    } else setCur(src);
    return () => clearTimeout(timer.current);
  }, [src, nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const v = videoRef.current; if (!v || !cur) return;
    let dead = false;
    const m3u8 = force || /m3u8/i.test(cur) || /m3u8/i.test(src) || cur.startsWith('/stream') || cur.includes('/proxy?u=');
    if (m3u8 && (force || !v.canPlayType('application/vnd.apple.mpegurl'))) {
      import('hls.js').then(({ default: Hls }) => {
        if (dead) return;
        if (!Hls.isSupported()) { fail(); return; }
        // Réglages de lecture robustes sur connexion moyenne (mobile / Afrique) :
        // préchargement du premier fragment, buffer tolérant, reprise auto après trou.
        const hls = new Hls({
          enableWorker: true, lowLatencyMode: false,
          liveSyncDurationCount: 3, liveMaxLatencyDurationCount: 10,
          backBufferLength: 45, maxBufferLength: live ? 24 : 40, maxMaxBufferLength: live ? 60 : 90,
          startFragPrefetch: true, fragLoadingMaxRetry: 6, manifestLoadingMaxRetry: 4, levelLoadingMaxRetry: 4,
          fragLoadingRetryDelay: 800, manifestLoadingRetryDelay: 800,
        });
        hlsRef.current = hls; hls.loadSource(cur); hls.attachMedia(v);
        hls.on(Hls.Events.ERROR, (_: unknown, d: any) => {
          if (!d.fatal) return;
          if (d.type === Hls.ErrorTypes.NETWORK_ERROR && retries.current < 3) { retries.current++; hls.startLoad(); }
          else if (d.type === Hls.ErrorTypes.MEDIA_ERROR && retries.current < 3) { retries.current++; hls.recoverMediaError(); }
          else fail();
        });
        v.play().catch(() => {});
      });
    } else { v.src = cur; v.play().catch(() => {}); }
    return () => { dead = true; hlsRef.current?.destroy(); hlsRef.current = null; v.removeAttribute('src'); v.load(); };
  }, [cur, force, nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ne coupe PAS un flux live qui bufferise : on ne passe à la solution suivante
  // (reconnect) que si, après 25 s, aucune donnée n'est arrivée (readyState 0 = mort).
  // Évite les boucles de spinner sur les chaînes lentes / en direct.
  useEffect(() => {
    if (!cur) return;
    const t = setTimeout(() => {
      const v = videoRef.current;
      if (!started.current && (!v || v.readyState === 0)) reconnect();
    }, 25000);
    return () => clearTimeout(t);
  }, [cur, force, nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  const edge = () => {
    const v = videoRef.current; if (!v) return 0;
    const h = hlsRef.current;
    if (h && typeof h.liveSyncPosition === 'number' && h.liveSyncPosition > 0) return h.liveSyncPosition as number;
    return v.seekable && v.seekable.length ? v.seekable.end(v.seekable.length - 1) : 0;
  };
  useEffect(() => {
    if (!live || !cur) return;
    const t = setInterval(() => {
      const v = videoRef.current; if (!v) return;
      const e = edge(); setBehind(e > 0 && e - v.currentTime > 20);
      if (!v.paused && v.readyState < 3) {
        healthy.current = 0; stuck.current++;
        if (stuck.current === 7) { hlsRef.current?.startLoad(); if (e > 0) v.currentTime = e; }
        if (stuck.current >= 20) { stuck.current = 0; fail(); }
      } else { stuck.current = 0; if (!v.paused && ++healthy.current >= 7) attempt.current = 0; }
    }, 1500);
    return () => clearInterval(t);
  }, [live, cur]); // eslint-disable-line react-hooks/exhaustive-deps
  const goLive = () => { const v = videoRef.current; const e = edge(); if (v && e > 0) { v.currentTime = e; v.play().catch(() => {}); setBehind(false); } };
  const again = () => { attempt.current = 0; setStatus('reconnect'); setLoading(true); if (rc.current) Promise.resolve(rc.current(0)).catch(() => reconnect()); else setNonce((n) => n + 1); };

  return (
    <>
      <div className="vwrap">
        <video ref={videoRef} poster={poster} controls playsInline className="player"
          onPlaying={() => { started.current = true; if (via.current) prefer.current = true; setLoading(false); setStatus('ok'); stuck.current = 0; }}
          onCanPlay={() => setLoading(false)} onWaiting={() => setLoading(true)}
          onEnded={() => { if (live) reconnect(); }} onError={() => fail()} />
        {loading && status !== 'down' && <span className="spin" />}
        {status === 'reconnect' && <span className="reco">Reconnexion…</span>}
        {live && status === 'ok' && !loading && <span className="live"><i />EN DIRECT</span>}
        {live && behind && <button className="btn golive" onClick={goLive}>Revenir au direct</button>}
      </div>
      {status === 'down' && <div className="perr"><p className="muted" style={{ padding: 0, textAlign: 'left' }}>Ce contenu est momentanément indisponible. Une connexion internet stable est nécessaire pour la lecture (films, anime, TV en direct). Vérifiez votre réseau puis réessayez.</p><button className="btn" onClick={again}>Réessayer</button></div>}
    </>
  );
});
export default Player;
