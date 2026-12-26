import { NextRequest } from 'next/server';
import { pinnedFetch } from '@/lib/ssrf';
import { signedPath, verify } from '@/lib/sign';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Pas de maxDuration figé ici : sur Vercel Hobby la limite est de 10 s et toute valeur
// supérieure fait ÉCHOUER le déploiement ; sur Pro la valeur par défaut (60 s) s'applique.
// Un relay de flux live 24/7 ne peut pas vivre dans une fonction serverless (elle est
// coupée à la limite de durée) : on privilégie donc la lecture directe côté client, le
// relay n'étant qu'un dernier recours. Pour un live continu, héberger le relay sur un
// serveur toujours actif plutôt que sur une fonction Vercel.

type Upstream = Awaited<ReturnType<typeof pinnedFetch>>;

async function open(start: string, headers: Record<string, string>, signal: AbortSignal): Promise<{ r: Upstream; url: string }> {
  let u = start;
  for (let i = 0; i < 4; i++) {
    // Résout + valide + épingle l'IP à chaque saut (anti-DNS-rebinding).
    const r = await pinnedFetch(u, { headers, redirect: 'manual', signal });
    const loc = r.headers.get('location');
    if (r.status >= 300 && r.status < 400 && loc) {
      r.body?.cancel().catch(() => {});
      u = new URL(loc, u).toString();
      continue;
    }
    return { r, url: u };
  }
  throw new Error('trop de redirections');
}

// cookie : propagée à chaque sous-URL réécrite (segments, sous-playlists) pour
// que la session unie_tvplay reste valide sur tout le flux, pas seulement le
// manifeste initial (voir playbackGrant.ts).
function rewrite(text: string, base: string, cookie: string) {
  const abs = (x: string) => signedPath(new URL(x, base).toString(), cookie);
  return text.split('\n').map((line) => {
    const t = line.trim();
    if (!t) return line;
    if (t.startsWith('#')) return line.replace(/URI="([^"]+)"/g, (_, x) => `URI="${abs(x)}"`);
    return abs(t);
  }).join('\n');
}

/** Relais de flux : récupère l'URL signée côté serveur et, pour les playlists HLS, réécrit les liens. */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const u = p.get('u') || '';
  const cookie = p.get('c') || '';
  if (!verify(u, p.get('e') || '', p.get('s') || '', cookie)) return new Response('forbidden', { status: 403 });

  const ctrl = new AbortController();
  req.signal.addEventListener('abort', () => ctrl.abort());
  // Timeout de CONNEXION uniquement : une fois les en-têtes reçus, on laisse le
  // corps streamer librement (lecture en direct). Le timeout ne doit pas tronquer
  // un segment lent ou long. Le flux reste borné par la déconnexion client
  // (req.signal) et par maxDuration.
  const CONNECT_TIMEOUT_MS = 20000;
  let connectTimer: ReturnType<typeof setTimeout> | null = null;
  const armConnect = () => {
    if (connectTimer) clearTimeout(connectTimer);
    connectTimer = setTimeout(() => ctrl.abort(), CONNECT_TIMEOUT_MS);
  };
  const disarmConnect = () => { if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; } };

  const h: Record<string, string> = { 'User-Agent': 'Mozilla/5.0 (compatible; OMNIX)' };
  const range = req.headers.get('range'); if (range) h.Range = range;
  // Détail de session (tv/playback-grant) sans lequel unie.space rejette la
  // lecture des flux qu'il héberge lui-même ; voir playbackGrant.ts.
  if (cookie) h.Cookie = 'unie_tvplay=' + cookie;

  let res: { r: Upstream; url: string };
  try {
    armConnect();
    res = await open(u, h, ctrl.signal);
    disarmConnect(); // en-têtes reçus -> streaming sans limite de durée (direct)
    // Beaucoup de serveurs IPTV refusent (401/403) les agents inconnus et acceptent un lecteur classique : une seule nouvelle tentative.
    if (res.r.status === 401 || res.r.status === 403) {
      res.r.body?.cancel().catch(() => {});
      armConnect();
      res = await open(u, { ...h, 'User-Agent': 'VLC/3.0.20 LibVLC/3.0.20' }, ctrl.signal);
      disarmConnect();
    }
  }
  catch (e: any) { disarmConnect(); return new Response('upstream: ' + (e.message || 'erreur'), { status: 502 }); }

  const { r, url } = res;
  const ok = r.status >= 200 && r.status < 300;
  // Le serveur du flux a refusé (401/403/404…) : on le dit clairement en 502 plutôt que de renvoyer un 401 qu'on confondrait avec l'authentification OMNIX.
  if (!ok) { r.body?.cancel().catch(() => {}); return new Response('upstream ' + r.status, { status: 502, headers: { 'x-upstream-status': String(r.status) } }); }
  const ct = r.headers.get('content-type') || '';
  if (/mpegurl/i.test(ct) || /\.m3u8?(\?|$)/i.test(url)) {
    const text = await new Response(r.body).text();
    if (text.trimStart().startsWith('#EXTM3U'))
      return new Response(rewrite(text, url, cookie), { headers: { 'Content-Type': 'application/vnd.apple.mpegurl', 'Cache-Control': 'no-store' } });
    return new Response(text, { status: r.status, headers: { 'Content-Type': ct || 'text/plain' } });
  }
  const out = new Headers({ 'Cache-Control': 'no-store' });
  for (const k of ['content-type', 'content-range', 'accept-ranges']) { const v = r.headers.get(k); if (v) out.set(k, v); }
  if (!r.headers.get('content-encoding')) { const len = r.headers.get('content-length'); if (len) out.set('content-length', len); }
  return new Response(r.body, { status: r.status, headers: out });
}
