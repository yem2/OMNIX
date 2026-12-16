import dns from 'node:dns/promises';
import net from 'node:net';
import { fetch as undiciFetch, Agent, type Dispatcher } from 'undici';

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
 * fenêtre de type TOCTOU / DNS-rebinding (le fetch ne re-résout pas ensuite).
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
  // (ex. IPv4 public + IPv6 ULA, ou IPv6 public + IPv4 CGNAT) ne doit pas être
  // rejeté s'il expose au moins une adresse publique — on l'utilise, et le fetch
  // épingle dessus (pas de re-résolution ultérieure, donc pas de fuite vers une
  // IP privée). On refuse seulement si AUCUNE adresse n'est publique.
  const publicRecs = recs.filter((r) => !isPrivate(r.address));
  if (!publicRecs.length) throw new Error('adresse refusée');

  // Happy-eyeballs : on préfère l'IPv4 (réseaux IPTV majoritairement joignables en v4),
  // sinon la première adresse publique renvoyée par l'OS.
  const chosen = (publicRecs.find((r) => r.family === 4) ?? publicRecs[0]) as { address: string; family: Family };
  return { url: u, ip: chosen.address, family: chosen.family === 6 ? 6 : 4 };
}

// --- Épinglage d'IP (anti-SSRF / anti-DNS-rebinding) -------------------------
// On ouvre la socket sur l'IP validée tout en conservant le Host (HTTP) et le
// SNI (TLS) d'origine, afin que le certificat soit vérifié contre le nom réel.
const agents = new Map<string, Agent>();
const MAX_AGENTS = 256;

function getAgent(ip: string, port: number, family: Family, servername: string): Agent {
  const key = `${ip}:${port}:${servername}`;
  let a = agents.get(key);
  if (a) return a;
  a = new Agent({
    connect: {
      host: ip,
      port,
      servername,
      rejectUnauthorized: true, // le certificat doit correspondre au nom d'hôte d'origine
    },
  });
  if (agents.size >= MAX_AGENTS) {
    const oldest = agents.keys().next().value as string | undefined;
    if (oldest) { agents.get(oldest)?.close(); agents.delete(oldest); }
  }
  agents.set(key, a);
  return a;
}

/**
 * Récupère l'URL (validée + épinglée sur son IP publique). Utiliser à la place
 * de `fetch` direct pour éviter qu'une résolution DNS ultérieure ne désigne une
 * adresse interdite entre le contrôle et l'ouverture de la connexion.
 */
export async function pinnedFetch(target: string, init: { headers?: Record<string, string>; redirect?: RequestRedirect; signal?: AbortSignal } = {}): Promise<Response> {
  const { url, ip, family } = await assertPublic(target);
  const port = Number(url.port) || (url.protocol === 'https:' ? 443 : 80);
  const dispatcher: Dispatcher = getAgent(ip, port, family, url.hostname);
  // undici et le Response global du DOM divergent au type, mais l'instance
  // retournée est un Response WHATWG valide (on n'utilise que status/headers/body).
  return undiciFetch(url, { ...init, dispatcher } as Parameters<typeof undiciFetch>[1]) as unknown as Promise<Response>;
}
