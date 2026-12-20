const BASE = '/api/';
/** Refuse les médias pointant vers l'ancien service tiers. */
export function isDisallowedRemoteUrl(value?: string | null): boolean {
  if (!value) return false;
  try {
    const host = new URL(value, typeof window === 'undefined' ? 'https://local.invalid' : window.location.origin).hostname.toLowerCase();
    return host === 'unie.space' || host.endsWith('.unie.space');
  } catch { return true; }
}
function clean<T>(v: T): T {
  if (typeof v === 'string') return v as unknown as T;
  if (Array.isArray(v)) return v.map(clean) as unknown as T;
  if (v && typeof v === 'object') { const o: any = {}; for (const k in v as any) o[k] = clean((v as any)[k]); return o; }
  return v;
}
const A = 'ue.access', R = 'ue.refresh';
export const session = {
  // Les jetons de session résident uniquement dans des cookies HttpOnly émis par le serveur.
  access: () => null as string | null,
  refresh: () => null as string | null,
  save: (_access: string, _refresh?: string) => {},
  clear: () => { if (typeof window !== 'undefined') { localStorage.removeItem(A); localStorage.removeItem(R); } },
};
export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

let refreshing: Promise<boolean> | null = null;
async function doRefresh(): Promise<boolean> {
  try {
    const res = await fetch(BASE + 'auth/refresh', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    if (res.ok) return true;
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('omnix:auth-expired'));
    return false;
  } catch { return false; }
}

type Opts = { method?: string; body?: unknown; query?: Record<string, string | number | undefined | null> };
export async function api<T = any>(path: string, opts: Opts = {}, retry = true): Promise<T> {
  const q = Object.entries(opts.query ?? {}).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)]);
  const qs = q.length ? '?' + new URLSearchParams(q as string[][]) : '';
  const headers: Record<string, string> = {};
  const t = session.access(); if (t) headers.Authorization = 'Bearer ' + t;
  if (typeof window !== 'undefined') headers['X-OMNIX-CSRF'] = 'same-origin';
  const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData;
  if (opts.body !== undefined && !isForm) headers['Content-Type'] = 'application/json'; // FormData : le navigateur ajoute le boundary
  const res = await fetch(BASE + path + qs, { method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'), credentials: 'same-origin', headers, body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body) });
  if (res.status === 401 && retry && path !== 'auth/login' && path !== 'auth/register' && path !== 'auth/refresh') {
    refreshing ??= doRefresh().finally(() => { refreshing = null; });
    if (await refreshing) return api<T>(path, opts, false);
    session.clear();
  }
  if (!res.ok) { let m = res.statusText; try { const j = await res.json(); m = j.message || j.error || m; } catch {} throw new ApiError(res.status, m); }
  if (res.status === 204) return undefined as T;
  const result = await res.json();
  if (path === 'auth/login' || path === 'auth/register') {
    if (result?.user) return clean(result.user) as T;
  }
  return clean(result);
}

/** Accepte un tableau brut ou un objet paginé { items | data | messages }. */
export function list<T>(r: any): T[] { return Array.isArray(r) ? r : (r?.items ?? r?.data ?? r?.messages ?? []); }
export const fullName = (u?: { firstName?: string; lastName?: string } | null) => [u?.firstName, u?.lastName].filter(Boolean).join(' ') || 'Utilisateur';
export const handle = (u?: { username?: string; handle?: string } | null) => '@' + (u?.username || u?.handle || 'utilisateur');
const configuredMedia = process.env.NEXT_PUBLIC_MEDIA_ORIGIN || '';
const MEDIA = isDisallowedRemoteUrl(configuredMedia) ? '' : configuredMedia;
export const media = (u?: string | null) => (!u || isDisallowedRemoteUrl(u) ? '' : /^(https?:|data:|blob:)/.test(u) ? u : MEDIA + (u.startsWith('/') ? '' : '/') + u);
export const ago = (iso?: string) => {
  if (!iso) return ''; const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'à l’instant'; if (s < 3600) return Math.floor(s / 60) + ' min';
  if (s < 86400) return Math.floor(s / 3600) + ' h'; if (s < 604800) return Math.floor(s / 86400) + ' j';
  return new Date(iso).toLocaleDateString('fr-FR');
};
