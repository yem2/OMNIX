import { createHmac, timingSafeEqual } from 'node:crypto';

const secret = () => process.env.STREAM_SECRET || '';
const mac = (u: string, e: number) => createHmac('sha256', secret()).update(u + '|' + e).digest('hex');

export function signedPath(u: string, ttl = 6 * 3600): string {
  const e = Math.floor(Date.now() / 1000) + ttl;
  return `/stream?u=${encodeURIComponent(u)}&e=${e}&s=${mac(u, e)}`;
}
export function verify(u: string, e: string, s: string): boolean {
  const n = Number(e);
  if (!secret() || !n || n < Date.now() / 1000) return false;
  const a = Buffer.from(mac(u, n)); const b = Buffer.from(s);
  return a.length === b.length && timingSafeEqual(a, b);
}
