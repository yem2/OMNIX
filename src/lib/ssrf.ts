import dns from 'node:dns/promises';
import net from 'node:net';
import http from 'node:http';
import https from 'node:https';
import { Readable } from 'node:stream';

export type Family = 4 | 6;
export interface Resolved {
  url: URL;
  /** Adresse IP publique validée, sur laquelle la connexion sera ouverte. */
  ip: string;
  family: Family;
}

function privateV4(a: number[]) {
  const [x, y] = a;
  return x === 0 || x === 10 || x === 127 || x >= 224 || (x === 169 && y === 254) || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168) || (x === 100 && y >= 64 && y <= 127);
}
function isPrivate(ip: string): boolean {
  if (net.isIP(ip) === 4) return privateV4(ip.split('.').map(Number));
  const l = ip.toLowerCase();
  if (l.startsWith('::ffff:')) return isPrivate(l.slice(7));
  return l === '::1' || l === '::' || /^f[cd]/.test(l) || /^fe[89ab]/.test(l);
}

/**
 * Résout le DNS UNE SEULE FOIS, refuse toute adresse non publique, et renvoie
 * l'IP validée afin que l'appelant ouvre la connexion dessus. Cela ferme la
 * fenêtre de type TOCTOU / DNS-rebinding (la connexion n'utilise pas le DNS).
 */
export async function assertPublic(raw: string): Promise<Resolved> {
  const u = new URL(raw);
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('protocole refusé');
  const h = u.hostname.replace(/^\[|\]$/g, '');
  if (/^localhost$|\.local$|internal$/i.test(h)) throw new Error('hôte refusé');

  const recs = net.isIP(h)
    ? [{ address: h, family: net.isIP(h) as Family }]
    : await dns.lookup(h, { all: true });
  if (!recs.length) throw new Error('adresse refusée');

  // Anti-SSRF : on ne se connecte QU'à une adresse publique. Un hôte dual-stack
  // (IPv4 public + IPv6 ULA, etc.) n'est pas rejeté s'il expose au moins une
  // adresse publique — on l'utilise, et la socket est ouverte sur cette IP.
  const publicRecs = recs.filter((r) => !isPrivate(r.address));
  if (!publicRecs.length) throw new Error('adresse refusée');

  // Happy-eyeballs : on préfère l'IPv4 (réseaux IPTV majoritairement joignables en v4),
  // sinon la première adresse publique renvoyée par l'OS.
  const chosen = (publicRecs.find((r) => r.family === 4) ?? publicRecs[0]) as { address: string; family: Family };
  return { url: u, ip: chosen.address, family: chosen.family === 6 ? 6 : 4 };
}

export interface PinnedResponse {
  status: number;
  statusText: string;
  headers: Headers;
  /** Corps en flux — compatible avec `new Response(body)`. */
  body: ReadableStream<Uint8Array> | null;
}

/**
 * Ouvre une requête HTTP(S) épinglée sur l'IP publique validée (sans repasser
 * par le DNS : anti-SSRF / anti-DNS-rebinding). Le Host (HTTP) et le SNI (TLS)
 * d'origine sont conservés afin que le certificat soit vérifié contre le nom
 * réel. Les 3xx sont renvoyés à l'appelant (pas de suivi automatique).
 *
 * Implémenté avec node:http(s) (aucune dépendance externe) : fiable dans les
 * fonctions serverless où `undici` n'est pas forcément empaqueté.
 */
export async function pinnedFetch(
  target: string,
  init: { headers?: Record<string, string>; redirect?: RequestRedirect; signal?: AbortSignal } = {},
): Promise<PinnedResponse> {
  const { url, ip } = await assertPublic(target);
  const port = Number(url.port) || (url.protocol === 'https:' ? 443 : 80);
  const lib = url.protocol === 'https:' ? https : http;

  return await new Promise<PinnedResponse>((resolve, reject) => {
    const onAbort = () => { req.destroy(new Error('aborted')); };
    const req = lib.request(
      {
        host: ip,
        port,
        path: url.pathname + url.search,
        method: 'GET',
        // Nom d'hôte d'origine : Host (HTTP) et SNI + vérification du certificat (TLS)
        headers: { Host: url.host, ...(init.headers || {}) },
        servername: url.hostname,
        timeout: 20000,
      },
      (res) => {
        const h = new Headers();
        for (const [k, v] of Object.entries(res.headers)) {
          if (v === undefined) continue;
          if (Array.isArray(v)) { for (const x of v) h.append(k, String(x)); }
          else h.set(k, String(v));
        }
        const status = res.statusCode || 0;
        if (init.signal) {
          if (init.signal.aborted) { res.destroy(); req.destroy(); reject(new Error('aborted')); return; }
          init.signal.addEventListener('abort', () => res.destroy(), { once: true });
        }
        const webBody = status === 204 || status === 304 ? null : (Readable.toWeb(res) as unknown as ReadableStream<Uint8Array>);
        resolve({ status, statusText: res.statusMessage || '', headers: h, body: webBody });
      },
    );
    req.on('timeout', () => req.destroy(new Error('délai de connexion dépassé')));
    req.on('error', (e: any) => reject(e));
    if (init.signal) {
      if (init.signal.aborted) onAbort();
      else init.signal.addEventListener('abort', onAbort, { once: true });
    }
    req.end();
  });
}
