import { getLocale } from './i18n';

const BASE = '/api/';
// Les endpoints OMNIX (messagerie + super-admin) sont servis en natif par Next sous
// /omnix/* — ils ne doivent jamais être proxysés vers unie.space via /api/*.
const OMNIX_PREFIXES = ['messages/', 'admin/', 'support/', 'account/', 'plus/',  'plans', 'tv/', 'vod/', 'music/', 'news/', 'market/', 'communities/', 'files/', 'calls/', 'ai/'];
// Comptes propres (NEXT_PUBLIC_OMNIX_AUTH=local) : auth, profils et photos sont servis par
// /omnix/* (server/accounts.mjs) au lieu de l'API d'origine.
export const LOCAL_AUTH = process.env.NEXT_PUBLIC_OMNIX_AUTH === 'local';
const LOCAL_AUTH_PREFIXES = ['auth/', 'users/', 'media/', 'feed', 'posts', 'comments/', 'report/', 'search/'];
function baseFor(path: string) {
  if (LOCAL_AUTH && LOCAL_AUTH_PREFIXES.some((p) => path.startsWith(p))) return '/omnix/';
  return OMNIX_PREFIXES.some((p) => path.startsWith(p)) ? '/omnix/' : BASE;
}
const LEGACY = /unie\s?space/gi;
/** Remplace l'ancien nom de marque dans tous les textes affichables (les URL et domaines restent intacts). */
function clean<T>(v: T): T {
  if (typeof v === 'string') return (/^(https?:|\/|data:|blob:)|:\/\//i.test(v) ? v : v.replace(LEGACY, 'OMNIX')) as unknown as T;
  if (Array.isArray(v)) return v.map(clean) as unknown as T;
  if (v && typeof v === 'object') { const o: any = {}; for (const k in v as any) o[k] = clean((v as any)[k]); return o; }
  return v;
}
const A = 'ue.access', R = 'ue.refresh';
const ls = {
  get: (k: string) => (typeof window === 'undefined' ? null : localStorage.getItem(k)),
  set: (k: string, v: string) => localStorage.setItem(k, v),
  del: (k: string) => localStorage.removeItem(k),
};
export const session = {
  access: () => ls.get(A), refresh: () => ls.get(R),
  save: (a: string, r?: string) => { ls.set(A, a); if (r) ls.set(R, r); },
  clear: () => { ls.del(A); ls.del(R); },
};
export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

// Identité de l'utilisateur courant. Depuis le durcissement de /omnix/*, le serveur
// ne fait plus confiance à ces en-têtes : il vérifie le jeton `Authorization: Bearer`
// auprès de l'API d'origine (server/identity.mjs). Ils restent envoyés pour le serveur
// autonome server/api.mjs en mode développement (OMNIX_TRUST_USER_HEADER=1).
let CURRENT_UID: string | null = null;
let CURRENT_NAME: string | null = null;
let CURRENT_AVATAR: string | null = null;
export function setCurrentUser(u?: { id?: string; firstName?: string; lastName?: string; username?: string; avatarUrl?: string | null } | null) {
  const id = u?.id || null;
  const name = [u?.firstName, u?.lastName].filter(Boolean).join(' ') || u?.username || null;
  const avatar = u?.avatarUrl ?? null;
  if (id === CURRENT_UID && name === CURRENT_NAME && avatar === CURRENT_AVATAR) return;
  CURRENT_UID = id; CURRENT_NAME = name; CURRENT_AVATAR = avatar;
  try { if (CURRENT_UID) localStorage.setItem('omnix.uid', CURRENT_UID); else localStorage.removeItem('omnix.uid'); } catch {}
}
try { const s = localStorage.getItem('omnix.uid'); if (s) CURRENT_UID = s; } catch {}

let refreshing: Promise<boolean> | null = null;
function deviceHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  let id = '';
  try {
    id = localStorage.getItem('omnix.device.id') || '';
    if (!/^[a-f0-9-]{30,40}$/i.test(id)) {
      id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
      localStorage.setItem('omnix.device.id', id);
    }
  } catch { return {}; }
  const ua = navigator.userAgent || '';
  const platform = /android|iphone|ipad|mobile/i.test(ua) ? 'Mobile' : 'Ordinateur';
  const browser = /Firefox\//.test(ua) ? 'Firefox' : /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navigateur';
  return { 'X-Omnix-Device-Id': id, 'X-Omnix-Device-Name': `${platform} · ${browser}` };
}
async function doRefresh(): Promise<boolean> {
  const r = session.refresh(); if (!r) return false;
  try {
    const res = await fetch(baseFor('auth/refresh') + 'auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: r }) });
    if (!res.ok) return false;
    const j = await res.json(); session.save(j.accessToken, j.refreshToken); return true;
  } catch { return false; }
}

type Opts = { method?: string; body?: unknown; query?: Record<string, string | number | undefined | null> };
export async function api<T = any>(path: string, opts: Opts = {}, retry = true): Promise<T> {
  const q = Object.entries(opts.query ?? {}).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)]);
  const qs = q.length ? '?' + new URLSearchParams(q as string[][]) : '';
  const headers: Record<string, string> = { ...deviceHeaders(), 'X-Request-Lang': getLocale() };
  const t = session.access(); if (t) headers.Authorization = 'Bearer ' + t;
  if (CURRENT_UID) headers['X-User-Id'] = CURRENT_UID;
  if (CURRENT_NAME) headers['X-User-Name'] = CURRENT_NAME;
  if (CURRENT_AVATAR) headers['X-User-Avatar'] = CURRENT_AVATAR;
  const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData;
  if (opts.body !== undefined && !isForm) headers['Content-Type'] = 'application/json'; // FormData : le navigateur ajoute le boundary
  if (typeof navigator !== 'undefined' && !navigator.onLine) throw new ApiError(0, 'Connexion internet indisponible. Rétablis une connexion stable puis réessaie.');
  let res: Response;
  try {
    res = await fetch(baseFor(path) + path + qs, { method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'), headers, body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body) });
  } catch {
    throw new ApiError(0, 'La connexion internet est instable ou le serveur est momentanément inaccessible. Vérifie le réseau puis réessaie.');
  }
  if (res.status === 401 && retry && session.refresh()) {
    refreshing ??= doRefresh().finally(() => { refreshing = null; });
    if (await refreshing) return api<T>(path, opts, false);
    session.clear();
  }
  if (!res.ok) { let m = res.statusText; try { const j = await res.json(); m = j.message || j.error || m; } catch {} throw new ApiError(res.status, m); }
  if (res.status === 204) return undefined as T;
  return clean(await res.json());
}

/** Accepte un tableau brut ou un objet paginé { items | data | messages }. */
export function list<T>(r: any): T[] { return Array.isArray(r) ? r : (r?.items ?? r?.data ?? r?.messages ?? []); }
export const fullName = (u?: { firstName?: string; lastName?: string } | null) => {
  const name = [u?.firstName, u?.lastName].filter(Boolean).join(' ') || 'Utilisateur';
  return /^UIA$/i.test(name) ? 'OIA' : name;
};
const MEDIA = process.env.NEXT_PUBLIC_MEDIA_ORIGIN || 'https://unie.space';
export const media = (u?: string | null) => (!u ? '' : /^(https?:|data:|blob:|\/omnix\/)/.test(u) ? u : MEDIA + (u.startsWith('/') ? '' : '/') + u);
export const handle = (u?: { username?: string; firstName?: string } | null) => {
  const value = String(u?.username ?? u?.firstName ?? '').toLowerCase().replace(/\s+/g, '');
  return '@' + (value === 'uia' ? 'oia' : value);
};
export const ago = (iso?: string) => {
  if (!iso) return ''; const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'à l’instant'; if (s < 3600) return Math.floor(s / 60) + ' min';
  if (s < 86400) return Math.floor(s / 3600) + ' h'; if (s < 604800) return Math.floor(s / 86400) + ' j';
  return new Date(iso).toLocaleDateString('fr-FR');
};
