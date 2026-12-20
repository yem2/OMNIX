import dns from 'node:dns/promises';
import net from 'node:net';

function privateV4(a: number[]) {
  const [x, y] = a;
  return x === 0 || x === 10 || x === 127 || x >= 224 || (x === 169 && y === 254) || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168) || (x === 100 && y >= 64 && y <= 127);
}
function isPrivate(ip: string): boolean {
  if (net.isIPv4(ip)) return privateV4(ip.split('.').map(Number));
  const l = ip.toLowerCase();
  if (l.startsWith('::ffff:')) return isPrivate(l.slice(7));
  return l === '::1' || l === '::' || /^f[cd]/.test(l) || /^fe[89ab]/.test(l);
}

/** Refuse tout ce qui n'est pas une adresse publique http(s) (anti-SSRF). */
export async function assertPublic(raw: string): Promise<URL> {
  const u = new URL(raw);
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('protocole refusé');
  const h = u.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (h === 'unie.space' || h.endsWith('.unie.space') || /^localhost$|\.local$|\.internal$/i.test(h)) throw new Error('hôte refusé');
  const ips = net.isIP(h) ? [h] : (await dns.lookup(h, { all: true })).map((a) => a.address);
  if (!ips.length || ips.some(isPrivate)) throw new Error('adresse refusée');
  return u;
}
