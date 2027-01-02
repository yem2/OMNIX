import { createHmac, timingSafeEqual } from 'node:crypto';

const secret = () => process.env.STREAM_SECRET || '';
const mac = (u: string, e: number, c: string) => createHmac('sha256', secret()).update(u + '|' + e + '|' + c).digest('hex');

/** cookie : la valeur `unie_tvplay` à joindre (voir playbackGrant.ts), vide si non applicable. Fait partie de la signature : un client ne peut ni l'ajouter ni le modifier lui-même. */
export function signedPath(u: string, cookie = '', ttl = 6 * 3600): string {
  const e = Math.floor(Date.now() / 1000) + ttl;
  const q = `u=${encodeURIComponent(u)}&e=${e}&s=${mac(u, e, cookie)}`;
  return cookie ? `/stream?${q}&c=${encodeURIComponent(cookie)}` : `/stream?${q}`;
}
export function verify(u: string, e: string, s: string, cookie = ''): boolean {
  const n = Number(e);
  if (!secret() || !n || n < Date.now() / 1000) return false;
  const a = Buffer.from(mac(u, n, cookie)); const b = Buffer.from(s);
  return a.length === b.length && timingSafeEqual(a, b);
}
