import dns from 'node:dns/promises';
import net from 'node:net';

function ipv4Number(ip: string): number {
  return ip.split('.').reduce((n, part) => ((n << 8) | Number(part)) >>> 0, 0);
}
function inV4(ip: string, network: string, bits: number): boolean {
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (ipv4Number(ip) & mask) === (ipv4Number(network) & mask);
}
function privateV4(ip: string): boolean {
  // IANA special-purpose, private, loopback, link-local, multicast and reserved ranges.
  return [
    ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
    ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
    ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
    ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
  ].some(([network, bits]) => inV4(ip, network as string, bits as number));
}
function ipv6Number(ip: string): bigint | null {
  let value = ip.toLowerCase().split('%')[0];
  // Normalize IPv4-mapped IPv6 addresses before range checking.
  const mapped = value.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) {
    if (net.isIPv4(mapped[2])) {
      const n = BigInt(ipv4Number(mapped[2]));
      value = `${mapped[1]}${((n >> 16n) & 0xffffn).toString(16)}:${(n & 0xffffn).toString(16)}`;
    }
  }
  const halves = value.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const groups = halves.length === 2 ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right] : left;
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.reduce((n, g) => (n << 16n) | BigInt(`0x${g}`), 0n);
}
function privateV6(ip: string): boolean {
  const n = ipv6Number(ip);
  if (n === null) return true; // Fail closed on an address we cannot safely classify.
  // Fail closed: only IPv6 global-unicast space (2000::/3) is eligible.
  // This also rejects unspecified/loopback, mapped, ULA, link-local, multicast,
  // documentation and special-purpose translation ranges.
  return (n >> 125n) !== 1n || (n >> 96n) === 0x20010db8n;
}
function isPrivate(ip: string): boolean {
  if (net.isIPv4(ip)) return privateV4(ip);
  if (!net.isIPv6(ip)) return true;
  return privateV6(ip);
}

/** Refuse non-public HTTP(S) destinations, including unsafe DNS answers (anti-SSRF). */
export async function assertPublic(raw: string): Promise<URL> {
  if (typeof raw !== 'string' || raw.length > 4096) throw new Error('URL invalide');
  const u = new URL(raw);
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('protocole refusé');
  if (u.username || u.password) throw new Error('identifiants URL refusés');
  const h = u.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
  if (!h || /^(localhost|metadata\.google\.internal)$/.test(h) || /\.(local|internal|localhost|test|invalid|example)$/.test(h)) {
    throw new Error('hôte refusé');
  }
  const ips = net.isIP(h) ? [h] : (await dns.lookup(h, { all: true, verbatim: true })).map((a) => a.address);
  if (!ips.length || ips.some(isPrivate)) throw new Error('adresse refusée');
  return u;
}
