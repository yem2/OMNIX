// OMNIX — Relay de flux IPTV toujours actif (alternative au relay serverless Vercel).
//
// Pourquoi : sur Vercel Hobby, une fonction serverless est coupée au bout de ~10 s,
// donc un flux live relayé par /stream s'arrête après ~10 s (« ça marchait puis ça bug »).
// Ce petit serveur Node (sans dépendance) tourne en continu et relaye les flux HLS 24/7.
//
// Usage :
//   node server/relay.mjs            # écoute sur :3001
//   PORT=8080 node server/relay.mjs
// Puis, côté OMNIX (variables d'env de build) :
//   NEXT_PUBLIC_RELAY_URL=https://votre-relay.example.com   # doit être en HTTPS
//   (et RELAY_PUBLIC_URL=https://votre-relay.example.com si l'hôte vu par le relay diffère)
//
// Sécurité : un seul endpoint /proxy?u=<url>. Toute URL est résolue UNE fois, l'IP doit
// être publique (anti-SSRF / anti-DNS-rebinding), les redirections sont suivies (max 4),
// et le corps est streamé tel quel.
//   - CORS : liste blanche d'origines (RELAY_ALLOWED_ORIGINS, séparée par des virgules).
//     Défaut : https://omnix-web-chi.vercel.app. Les requêtes sans en-tête Origin
//     (lecteurs natifs, <video>, curl) restent servies sans en-tête CORS.
//   - Limite de débit par IP (RELAY_RATE_PER_MIN, défaut 300 req/min) -> 429.
//   - Les playlists M3U8 relues en mémoire sont plafonnées (RELAY_MAX_PLAYLIST_BYTES,
//     défaut 2 Mo) pour éviter qu'un amont malveillant épuise la RAM.

import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import dns from 'node:dns/promises';
import { URL } from 'node:url';

const PORT = Number(process.env.PORT || 3001);
const CONNECT_TIMEOUT = 20000;
const MAX_REDIRECTS = 4;
const MAX_PLAYLIST_BYTES = Number(process.env.RELAY_MAX_PLAYLIST_BYTES || 2 * 1024 * 1024);
const RATE_PER_MIN = Number(process.env.RELAY_RATE_PER_MIN || 300);
const ALLOWED_ORIGINS = (process.env.RELAY_ALLOWED_ORIGINS || 'https://omnix-web-chi.vercel.app')
  .split(',').map((x) => x.trim()).filter(Boolean);

// --- Anti-SSRF (identique à src/lib/ssrf.ts) ---------------------------------
function privateV4(a) {
  const [x, y] = a;
  return x === 0 || x === 10 || x === 127 || x >= 224 ||
    (x === 169 && y === 254) || (x === 172 && y >= 16 && y <= 31) ||
    (x === 192 && y === 168) || (x === 100 && y >= 64 && y <= 127);
}
function isPrivate(ip) {
  if (net.isIP(ip) === 4) return privateV4(ip.split('.').map(Number));
  const l = ip.toLowerCase();
  if (l.startsWith('::ffff:')) return isPrivate(l.slice(7));
  return l === '::1' || l === '::' || /^f[cd]/.test(l) || /^fe[89ab]/.test(l);
}
async function assertPublic(raw) {
  const u = new URL(raw);
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('protocole refusé');
  const h = u.hostname.replace(/^\[|\]$/g, '');
  if (/^localhost$|\.local$|internal$/i.test(h)) throw new Error('hôte refusé');
  const recs = net.isIP(h)
    ? [{ address: h, family: net.isIP(h) }]
    : await dns.lookup(h, { all: true });
  if (!recs.length) throw new Error('adresse refusée');
  const pub = recs.filter((r) => !isPrivate(r.address));
  if (!pub.length) throw new Error('adresse refusée (privée)');
  const chosen = pub.find((r) => r.family === 4) ?? pub[0];
  return { url: u, ip: chosen.address, family: chosen.family === 6 ? 6 : 4 };
}

// Connexion épinglée sur l'IP validée, en gardant le Host (HTTP) et le SNI (TLS)
// du nom d'hôte d'origine pour que le certificat soit vérifié.
function requestOnce(resolved, headers, signal) {
  return new Promise((resolve, reject) => {
    const u = resolved.url;
    const port = Number(u.port) || (u.protocol === 'https:' ? 443 : 80);
    const lib = u.protocol === 'https:' ? https : http;
    const reqHeaders = { ...headers, Host: u.host };
    const req = lib.request(
      { host: resolved.ip, port, servername: u.hostname, method: 'GET', path: u.pathname + u.search, headers: reqHeaders, timeout: CONNECT_TIMEOUT },
      (res) => resolve({ res, url: u })
    );
    req.on('timeout', () => req.destroy(new Error('délai de connexion dépassé')));
    req.on('error', reject);
    if (signal) signal.addEventListener('abort', () => req.destroy());
    req.end();
  });
}
async function open(start, headers, signal) {
  let u = start;
  for (let i = 0; i < MAX_REDIRECTS; i++) {
    const { res, url } = await requestOnce(await assertPublic(u), headers, signal);
    const loc = res.headers.location;
    if (res.statusCode >= 300 && res.statusCode < 400 && loc) { res.resume(); u = new URL(loc, url).toString(); continue; }
    return { res, url };
  }
  throw new Error('trop de redirections');
}

// Réécrit les chemins relatifs d'une playlist en URLs absolues pointant vers ce relay,
// exactement comme src/app/stream/route.ts.
function rewrite(text, base) {
  const abs = (x) => '/proxy?u=' + encodeURIComponent(new URL(x, base).toString());
  return text.split('\n').map((line) => {
    const t = line.trim();
    if (!t) return line;
    if (t.startsWith('#')) return line.replace(/URI="([^"]+)"/g, (_, x) => `URI="${abs(x)}"`);
    return abs(t);
  }).join('\n');
}

/** En-têtes CORS pour cette requête : seulement si l'origine est dans la liste blanche. */
function corsFor(req) {
  const origin = req.headers.origin;
  const ok = !!origin && ALLOWED_ORIGINS.includes(origin);
  const h = { 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'Range, Authorization' };
  if (ok) { h['Access-Control-Allow-Origin'] = origin; h['Vary'] = 'Origin'; }
  else if (!origin) h['Access-Control-Allow-Origin'] = '*'; // lecteurs natifs sans Origin
  return h;
}

// Limiteur simple par IP (fenêtre glissante d'une minute).
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  let e = hits.get(ip);
  if (!e || now - e.t > 60000) { e = { t: now, n: 0 }; hits.set(ip, e); }
  e.n++;
  if (hits.size > 5000) hits.clear();
  return e.n > RATE_PER_MIN;
}

const server = http.createServer(async (req, res) => {
  const ACAO = corsFor(req);
  const ip = (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
  if (req.method !== 'OPTIONS' && rateLimited(ip)) {
    res.writeHead(429, { ...ACAO, 'Retry-After': '60' }).end('too many requests');
    return;
  }
  if (req.method === 'OPTIONS') { res.writeHead(204, ACAO); return res.end(); }
  try {
    const u = new URL(req.url, 'http://localhost');
    if (u.pathname !== '/proxy') { res.writeHead(200, { 'Content-Type': 'text/plain' }).end('OMNIX relay'); return; }
    const target = u.searchParams.get('u');
    if (!target) { res.writeHead(400, ACAO).end('missing u'); return; }
    const t = new URL(target);
    if (t.protocol !== 'http:' && t.protocol !== 'https:') { res.writeHead(400, ACAO).end('bad proto'); return; }

    const ctrl = new AbortController();
    req.on('close', () => ctrl.abort());
    const origin = (process.env.RELAY_PUBLIC_URL || ((req.socket.encrypted ? 'https' : 'http') + '://' + (req.headers.host || 'localhost'))) + '/proxy';
    const headers = { 'User-Agent': 'Mozilla/5.0 (compatible; OMNIX-Relay)' };
    const range = req.headers.range; if (range) headers.Range = range;

    let out, finalUrl;
    try {
      ({ res: out, url: finalUrl } = await open(target, headers, ctrl.signal));
      if (out.statusCode === 401 || out.statusCode === 403) {
        out.resume();
        ({ res: out } = await open(target, { ...headers, 'User-Agent': 'VLC/3.0.20 LibVLC/3.0.20' }, ctrl.signal));
      }
    } catch (e) {
      res.writeHead(502, ACAO).end('upstream: ' + e.message);
      return;
    }

    const status = out.statusCode || 0;
    if (status >= 400) { res.writeHead(502, { ...ACAO, 'x-upstream-status': String(status) }).end('upstream ' + status); return; }

    const ct = (out.headers['content-type'] || '').toLowerCase();
    const isM3u8 = /mpegurl/.test(ct) || /\.m3u8?(\?|$)/i.test(finalUrl.pathname + finalUrl.search);
    if (isM3u8) {
      let text = ''; let bytes = 0;
      for await (const c of out) {
        bytes += c.length;
        if (bytes > MAX_PLAYLIST_BYTES) { try { out.destroy(); } catch {} res.writeHead(502, ACAO).end('playlist too large'); return; }
        text += c;
      }
      const body = text.trimStart().startsWith('#EXTM3U') ? rewrite(text, finalUrl.toString()) : text;
      res.writeHead(200, { ...ACAO, 'Content-Type': 'application/vnd.apple.mpegurl', 'Cache-Control': 'no-store' });
      return res.end(body);
    }

    const rh = { ...ACAO, 'Cache-Control': 'no-store' };
    for (const k of ['content-type', 'content-range', 'accept-ranges']) if (out.headers[k]) rh[k] = out.headers[k];
    res.writeHead(status, rh);
    out.pipe(res);
  } catch (e) {
    if (!res.headersSent) res.writeHead(500, ACAO).end('relay error');
  }
});

server.listen(PORT, () => console.log('[omnix-relay] écoute sur http://localhost:' + PORT + ' (proxy=/proxy)'));
