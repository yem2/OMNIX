// OMNIX — comptes propres (inscription, connexion, sessions, profil, photos) sur Postgres.
//
// Activé par OMNIX_AUTH=local. Dans ce mode, OMNIX ne dépend plus de l'API d'origine
// (unie.space) pour l'identité : les jetons sont émis et vérifiés ici.
//
// Variables : DATABASE_URL (Postgres, ex. Neon), AUTH_SECRET (≥ 32 caractères, HS256).
// Jeton d'accès : 15 min. Jeton de rafraîchissement : 30 jours, stocké haché, rotation à
// chaque usage ; un jeton déjà utilisé est refusé.
//
// Contrat côté client (inchangé) : POST auth/register|login|refresh|logout,
// GET|PATCH users/me, GET users/:id, POST users/me/avatar|cover (multipart, champ libre),
// GET media/:id (octets de l'image).
import { createHash, createHmac, randomBytes, randomUUID, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { ApiError } from './store.mjs';
import { parseMultipart } from './multipart.mjs';
import { ALL_SCHEMA } from './schema.mjs';
import { ACCOUNT_SELECT, toUser } from './user-shape.mjs';

const scrypt = promisify(scryptCb);
const ACCESS_TTL_S = 15 * 60;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_RE = /^[a-z0-9_.]{3,30}$/;
const PHONE_RE = /^\+?[0-9 ()-]{6,24}$/;
export const MEDIA_MAX_BYTES = 3.5 * 1024 * 1024;
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_RETENTION_MS = 24 * 60 * 60 * 1000;
const LOGIN_MAX_PER_EMAIL = 5;
const LOGIN_MAX_PER_IP = 30;

export function isLocalAuth() {
  return process.env.OMNIX_AUTH === 'local';
}

// --- Mots de passe (scrypt) ---
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(String(password), salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [alg, N, r, p, saltB64, keyB64] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, 'base64');
  const key = await scrypt(String(password), Buffer.from(saltB64, 'base64'), expected.length, { N: Number(N), r: Number(r), p: Number(p) });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

// --- Jetons d'accès (JWT HS256, implémenté avec node:crypto) ---
const b64u = (value) => Buffer.from(value).toString('base64url');

export function signAccessToken(sub, secret, nowS = Math.floor(Date.now() / 1000)) {
  const header = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64u(JSON.stringify({ sub, typ: 'access', iat: nowS, exp: nowS + ACCESS_TTL_S }));
  const sig = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

/** Renvoie le payload si la signature et l'expiration sont valides, sinon null. */
export function verifyAccessToken(token, secret, nowS = Math.floor(Date.now() / 1000)) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const [h, b, s] = parts;
  const expected = createHmac('sha256', secret).update(`${h}.${b}`).digest();
  const given = Buffer.from(s, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  let payload;
  try { payload = JSON.parse(Buffer.from(b, 'base64url').toString('utf8')); } catch { return null; }
  if (payload?.typ !== 'access' || typeof payload.sub !== 'string') return null;
  if (!(Number(payload.exp) > nowS)) return null;
  return payload;
}

function secretFromEnv() {
  const s = process.env.AUTH_SECRET || '';
  if (s.length < 32) throw new ApiError(500, 'AUTH_SECRET manquant ou trop court (32 caractères minimum)');
  return s;
}

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const newId = (prefix) => `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 24)}`;

function cleanText(value, max, label) {
  if (value === undefined || value === null) return undefined;
  const s = String(value).trim();
  if (!s) return null;
  if (s.length > max) throw new ApiError(400, `${label} : ${max} caractères maximum`);
  return s;
}

function normEmail(value) {
  const s = String(value || '').trim().toLowerCase();
  if (!EMAIL_RE.test(s)) throw new ApiError(400, 'Adresse e-mail invalide');
  return s;
}

function normUsername(value) {
  const s = String(value || '').trim().toLowerCase();
  if (!USERNAME_RE.test(s)) throw new ApiError(400, 'Nom d’utilisateur : 3 à 30 caractères (lettres, chiffres, . et _)');
  return s;
}

/** Vérifie que les octets correspondent bien au type annoncé (pas de HTML déguisé en image). */
export function sniffImage(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

const COLUMN_FOR = { firstName: 'first_name', lastName: 'last_name', bio: 'bio', city: 'city', country: 'country', phone: 'phone', username: 'username' };


/**
 * Service de comptes. `db` : objet `{ query(text, params) -> { rows } }` (pg ou PGlite).
 * `secret` : fonction renvoyant AUTH_SECRET (injectable pour les tests).
 */
export function createAccountsService(db, { secret = secretFromEnv, now = () => Date.now() } = {}) {
  let migrating = null;
  const migrate = () => (migrating ??= (async () => {
    for (const statement of ALL_SCHEMA) await db.query(statement);
    return true;
  })().catch((e) => { migrating = null; throw e; }));

  const q = async (text, params) => { await migrate(); return db.query(text, params); };

  async function loadAccount(id) {
    const { rows } = await q(`${ACCOUNT_SELECT} WHERE a.id = $1`, [id]);
    return rows[0] || null;
  }

  async function issueSession(accountId) {
    const refreshToken = randomBytes(32).toString('base64url');
    await q('INSERT INTO omnix_sessions (id, account_id, refresh_hash, expires_at) VALUES ($1, $2, $3, $4)',
      [newId('s'), accountId, sha256(refreshToken), new Date(now() + REFRESH_TTL_MS)]);
    const row = await loadAccount(accountId);
    return {
      accessToken: signAccessToken(accountId, secret(), Math.floor(now() / 1000)),
      refreshToken,
      user: toUser(row, { privateView: true }),
    };
  }

  async function register(body = {}) {
    const email = normEmail(body.email);
    const password = String(body.password ?? '');
    if (password.length < 8) throw new ApiError(400, 'Mot de passe : 8 caractères minimum');
    if (password.length > 256) throw new ApiError(400, 'Mot de passe trop long');
    const username = body.username ? normUsername(body.username) : null;
    const firstName = cleanText(body.firstName, 60, 'Prénom') ?? null;
    const lastName = cleanText(body.lastName, 60, 'Nom') ?? null;
    const id = newId('u');
    const hash = await hashPassword(password);
    try {
      await q('INSERT INTO omnix_accounts (id, email, password_hash, username, first_name, last_name) VALUES ($1, $2, $3, $4, $5, $6)',
        [id, email, hash, username, firstName, lastName]);
    } catch (e) {
      if (e?.code === '23505') {
        throw new ApiError(409, String(e.constraint || '').includes('username') ? 'Ce nom d’utilisateur est déjà pris' : 'Un compte existe déjà avec cette adresse e-mail');
      }
      throw e;
    }
    return issueSession(id);
  }

  /** Anti-force brute : 5 échecs par adresse e-mail et 30 par IP sur 15 minutes. */
  async function assertNotThrottled(keys) {
    const since = new Date(now() - LOGIN_WINDOW_MS);
    for (const [key, max] of keys) {
      const { rows } = await q('SELECT count(*)::int AS n FROM omnix_login_failures WHERE key = $1 AND failed_at > $2', [key, since]);
      if (rows[0].n >= max) throw new ApiError(429, 'Trop de tentatives de connexion. Réessaie dans quelques minutes.');
    }
  }

  async function recordFailure(keys) {
    for (const [key] of keys) await q('INSERT INTO omnix_login_failures (key, failed_at) VALUES ($1, $2)', [key, new Date(now())]);
    await q('DELETE FROM omnix_login_failures WHERE failed_at < $1', [new Date(now() - LOGIN_RETENTION_MS)]);
  }

  async function login(body = {}, meta = {}) {
    const email = String(body.email || '').trim().toLowerCase();
    const keys = [[`email:${email}`, LOGIN_MAX_PER_EMAIL]];
    if (meta.ip) keys.push([`ip:${meta.ip}`, LOGIN_MAX_PER_IP]);
    await assertNotThrottled(keys);
    const { rows } = await q('SELECT * FROM omnix_accounts WHERE email = $1', [email]);
    const row = rows[0];
    const ok = row && await verifyPassword(String(body.password ?? ''), row.password_hash);
    if (!ok) {
      await recordFailure(keys);
      throw new ApiError(401, 'E-mail ou mot de passe incorrect');
    }
    await q('DELETE FROM omnix_login_failures WHERE key = $1', [`email:${email}`]);
    return issueSession(row.id);
  }

  async function refresh(body = {}) {
    const token = String(body.refreshToken || '');
    if (!token) throw new ApiError(401, 'Session expirée, reconnecte-toi');
    const { rows } = await q('SELECT id, account_id, expires_at, revoked_at FROM omnix_sessions WHERE refresh_hash = $1', [sha256(token)]);
    const s = rows[0];
    if (!s || s.revoked_at || new Date(s.expires_at).getTime() <= now()) throw new ApiError(401, 'Session expirée, reconnecte-toi');
    const revoked = await q('UPDATE omnix_sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL RETURNING id', [s.id]);
    if (!revoked.rows.length) throw new ApiError(401, 'Session expirée, reconnecte-toi');
    return issueSession(s.account_id);
  }

  async function logout(body = {}) {
    const token = String(body.refreshToken || '');
    if (token) await q('UPDATE omnix_sessions SET revoked_at = now() WHERE refresh_hash = $1 AND revoked_at IS NULL', [sha256(token)]);
    return { ok: true };
  }

  /** Identité d'une requête à partir du jeton Bearer. null si jeton absent/invalide/compte supprimé. */
  async function authenticate(token) {
    const payload = verifyAccessToken(token, secret(), Math.floor(now() / 1000));
    if (!payload) return null;
    const row = await loadAccount(payload.sub);
    if (!row) return null;
    return {
      uid: row.id,
      name: [row.first_name, row.last_name].filter(Boolean).join(' ') || row.username || undefined,
      username: row.username ?? undefined,
      firstName: row.first_name ?? undefined,
      lastName: row.last_name ?? undefined,
      avatar: row.avatar_media_id ? `/omnix/media/${row.avatar_media_id}` : undefined,
    };
  }

  async function me(uid) {
    const row = await loadAccount(uid);
    if (!row) throw new ApiError(401, 'Compte introuvable');
    return toUser(row, { privateView: true });
  }

  async function publicUser(id, viewerId = null) {
    const row = await loadAccount(id);
    if (!row) throw new ApiError(404, 'Utilisateur introuvable');
    const user = toUser(row);
    if (viewerId && viewerId !== id) {
      const { rows } = await q('SELECT 1 FROM omnix_follows WHERE follower_id = $1 AND followee_id = $2', [viewerId, id]);
      user.followedByMe = rows.length > 0;
    }
    return user;
  }

  async function updateMe(uid, body = {}) {
    const updates = {};
    if ('firstName' in body) updates.firstName = cleanText(body.firstName, 60, 'Prénom') ?? null;
    if ('lastName' in body) updates.lastName = cleanText(body.lastName, 60, 'Nom') ?? null;
    if ('bio' in body) updates.bio = cleanText(body.bio, 500, 'Bio') ?? null;
    if ('city' in body) updates.city = cleanText(body.city, 80, 'Ville') ?? null;
    if ('country' in body) updates.country = cleanText(body.country, 80, 'Pays') ?? null;
    if ('phone' in body) {
      const phone = cleanText(body.phone, 24, 'Téléphone');
      if (phone && !PHONE_RE.test(phone)) throw new ApiError(400, 'Numéro de téléphone invalide');
      updates.phone = phone ?? null;
    }
    if ('username' in body) updates.username = body.username ? normUsername(body.username) : null;
    const keys = Object.keys(updates);
    if (keys.length) {
      const sets = keys.map((k, i) => `${COLUMN_FOR[k]} = $${i + 2}`);
      try {
        await q(`UPDATE omnix_accounts SET ${sets.join(', ')}, updated_at = now() WHERE id = $1`, [uid, ...keys.map((k) => updates[k])]);
      } catch (e) {
        if (e?.code === '23505') throw new ApiError(409, 'Ce nom d’utilisateur est déjà pris');
        throw e;
      }
    }
    return me(uid);
  }

  /** Valide une image (taille, signature) et la stocke ; renvoie l'identifiant du média. */
  async function saveImage(uid, file) {
    if (!file || !file.buffer?.length) throw new ApiError(400, 'Fichier image requis');
    if (file.buffer.length > MEDIA_MAX_BYTES) throw new ApiError(413, 'Image trop volumineuse (3,5 Mo maximum)');
    const mime = sniffImage(file.buffer);
    if (!mime) throw new ApiError(400, 'Format non pris en charge : JPG, PNG ou WebP');
    const id = newId('m');
    await q('INSERT INTO omnix_media (id, owner_id, mime, data) VALUES ($1, $2, $3, $4)', [id, uid, mime, file.buffer]);
    return id;
  }

  async function setMedia(uid, kind, file) {
    const id = await saveImage(uid, file);
    const column = kind === 'avatar' ? 'avatar_media_id' : 'cover_media_id';
    const previous = await loadAccount(uid);
    await q(`UPDATE omnix_accounts SET ${column} = $2, updated_at = now() WHERE id = $1`, [uid, id]);
    const old = kind === 'avatar' ? previous?.avatar_media_id : previous?.cover_media_id;
    if (old) await q('DELETE FROM omnix_media WHERE id = $1 AND owner_id = $2', [old, uid]);
    return me(uid);
  }

  async function getMedia(id) {
    const { rows } = await q('SELECT mime, data FROM omnix_media WHERE id = $1', [id]);
    const row = rows[0];
    if (!row) throw new ApiError(404, 'Image introuvable');
    return { __raw: true, contentType: row.mime, body: Buffer.from(row.data), cacheControl: 'public, max-age=31536000, immutable' };
  }

  async function countAccounts() {
    const { rows } = await q('SELECT count(*)::int AS n FROM omnix_accounts');
    return rows[0]?.n ?? 0;
  }

  return { db, migrate, q, register, login, refresh, logout, authenticate, me, publicUser, updateMe, saveImage, setMedia, getMedia, countAccounts };
}

// --- Routeur HTTP (appelé par server/router.mjs quand OMNIX_AUTH=local) ---
let defaultService = null;
export async function getAccountsService() {
  if (!defaultService) {
    const { getDb, pgAdapter } = await import('./db.mjs');
    defaultService = createAccountsService(pgAdapter(await getDb()));
  }
  return defaultService;
}

export const ACCOUNT_PATH = /^\/(omnix|api)\/(auth|users|media)(\/|$)/;

function requireUid(ctx) {
  if (ctx.uid) return;
  if (ctx.identityError) throw new ApiError(503, 'Service de comptes momentanément indisponible');
  throw new ApiError(401, 'Authentification requise');
}

async function jsonBody(ctx) {
  if (!String(ctx.contentType || '').includes('application/json')) return {};
  try { return JSON.parse(await ctx.text()); } catch { throw new ApiError(400, 'JSON invalide'); }
}

/**
 * @param {string} method
 * @param {string} path  ex. /omnix/auth/login
 * @param {object} ctx   { uid, identityError, contentType, text(), raw() }
 * @param {object} [service] injectable (tests)
 */
export async function authRoute(method, path, ctx, service) {
  const svc = service ?? await getAccountsService();
  const sub = path.replace(/^\/(omnix|api)/, '').replace(/\/+$/, '');

  if (sub === '/auth/register' && method === 'POST') return svc.register(await jsonBody(ctx));
  if (sub === '/auth/login' && method === 'POST') return svc.login(await jsonBody(ctx), { ip: ctx.ip || '' });
  if (sub === '/auth/refresh' && method === 'POST') return svc.refresh(await jsonBody(ctx));
  if (sub === '/auth/logout' && method === 'POST') return svc.logout(await jsonBody(ctx));

  if (sub === '/users/me' && method === 'GET') { requireUid(ctx); return svc.me(ctx.uid); }
  if (sub === '/users/me' && method === 'PATCH') { requireUid(ctx); return svc.updateMe(ctx.uid, await jsonBody(ctx)); }
  if ((sub === '/users/me/avatar' || sub === '/users/me/cover') && method === 'POST') {
    requireUid(ctx);
    const { file } = parseMultipart(await ctx.raw(), ctx.contentType);
    return svc.setMedia(ctx.uid, sub.endsWith('avatar') ? 'avatar' : 'cover', file);
  }

  const user = sub.match(/^\/users\/([A-Za-z0-9_-]{1,80})$/);
  if (user && method === 'GET' && user[1] !== 'me') return svc.publicUser(user[1], ctx.uid ?? null);

  const media = sub.match(/^\/media\/([A-Za-z0-9_-]{1,80})$/);
  if (media && method === 'GET') return svc.getMedia(media[1]);

  throw new ApiError(404, 'Route introuvable');
}
