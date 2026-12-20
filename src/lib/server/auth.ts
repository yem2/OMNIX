import 'server-only';
import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Pool, type PoolClient } from 'pg';
import type { NextRequest } from 'next/server';

const scrypt = promisify(scryptCallback) as (password: string | Buffer, salt: Buffer, keylen: number, options: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;
const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60;
const MAX_BODY_BYTES = 16 * 1024;
const ACCESS_COOKIE = 'omnix_access';
const REFRESH_COOKIE = 'omnix_refresh';

type DbUser = { id: string; email: string; first_name: string; last_name: string; username: string | null; avatar_url: string | null };
export type PublicUser = { id: string; email: string; firstName: string; lastName: string; username?: string; avatarUrl?: string | null };
export type SessionTokens = { accessToken: string; refreshToken: string; accessMaxAge: number; refreshMaxAge: number };
export class AuthError extends Error {
  constructor(public status: number, message: string) { super(message); this.name = 'AuthError'; }
}

const globalPool = globalThis as typeof globalThis & { __omnixAuthPool?: Pool; __omnixAuthSchema?: Promise<void> };

function getPool(): Pool {
  if (globalPool.__omnixAuthPool) return globalPool.__omnixAuthPool;
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new AuthError(503, 'Base de données OMNIX non configurée.');
  let url: URL;
  try { url = new URL(raw); } catch { throw new AuthError(503, 'Configuration de base de données invalide.'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || url.username === '' || url.password === '') {
    throw new AuthError(503, 'Configuration PostgreSQL invalide.');
  }
  // Force le mode de vérification du nom d'hôte et du certificat, au lieu du mode
  // `require` permissif et de rejectUnauthorized:false.
  url.searchParams.set('sslmode', 'verify-full');
  const pool = new Pool({
    connectionString: url.toString(),
    ssl: { rejectUnauthorized: true },
    max: 3,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 10_000,
    application_name: 'omnix-web-auth',
  });
  pool.on('error', (error: Error) => console.error('[auth-db] idle connection error', error.name));
  globalPool.__omnixAuthPool = pool;
  return pool;
}

async function ensureSchema(): Promise<void> {
  if (!globalPool.__omnixAuthSchema) {
    globalPool.__omnixAuthSchema = (async () => {
      const pool = getPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS omnix_accounts (
          id UUID PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          first_name TEXT NOT NULL,
          last_name TEXT NOT NULL,
          username TEXT UNIQUE,
          avatar_url TEXT,
          password_hash TEXT NOT NULL,
          terms_accepted_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        ALTER TABLE omnix_accounts ADD COLUMN IF NOT EXISTS username TEXT UNIQUE;
        ALTER TABLE omnix_accounts ADD COLUMN IF NOT EXISTS avatar_url TEXT;
        CREATE TABLE IF NOT EXISTS omnix_auth_sessions (
          id UUID PRIMARY KEY,
          account_id UUID NOT NULL REFERENCES omnix_accounts(id) ON DELETE CASCADE,
          access_hash CHAR(64) NOT NULL UNIQUE,
          refresh_hash CHAR(64) NOT NULL UNIQUE,
          access_expires_at TIMESTAMPTZ NOT NULL,
          refresh_expires_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          last_used_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          revoked_at TIMESTAMPTZ
        );
        CREATE INDEX IF NOT EXISTS omnix_auth_sessions_account_idx ON omnix_auth_sessions(account_id);
        CREATE INDEX IF NOT EXISTS omnix_auth_sessions_refresh_idx ON omnix_auth_sessions(refresh_hash) WHERE revoked_at IS NULL;
        CREATE TABLE IF NOT EXISTS omnix_auth_rate_limits (
          key_hash CHAR(64) PRIMARY KEY,
          window_started_at TIMESTAMPTZ NOT NULL,
          hit_count INTEGER NOT NULL CHECK (hit_count > 0)
        );
      `);
    })().catch((error) => {
      globalPool.__omnixAuthSchema = undefined;
      // Ne pas transmettre le texte brut du pilote (il peut contenir des détails de connexion).
      console.error('[auth-db] schema setup failed', error?.name || 'DatabaseError');
      throw new AuthError(503, 'Base de données temporairement indisponible.');
    });
  }
  return globalPool.__omnixAuthSchema;
}

function hashToken(value: string): string { return createHash('sha256').update(value).digest('hex'); }
function normalizeEmail(value: unknown): string {
  if (typeof value !== 'string') throw new AuthError(400, 'Adresse e-mail invalide.');
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AuthError(400, 'Adresse e-mail invalide.');
  return email;
}
function nonEmpty(value: unknown, label: string, max = 80): string {
  if (typeof value !== 'string') throw new AuthError(400, `${label} invalide.`);
  const result = value.trim();
  if (!result || result.length > max) throw new AuthError(400, `${label} invalide.`);
  return result;
}
function validateAge(value: unknown): void {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new AuthError(400, 'Date de naissance invalide.');
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new AuthError(400, 'Date de naissance invalide.');
  const today = new Date();
  const minimum = new Date(Date.UTC(today.getUTCFullYear() - 13, today.getUTCMonth(), today.getUTCDate()));
  if (date > minimum) throw new AuthError(400, 'Tu dois avoir au moins 13 ans pour créer un compte.');
}
async function passwordDigest(password: string, salt: Buffer): Promise<Buffer> {
  return await scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }) as Buffer;
}
async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const digest = await passwordDigest(password, salt);
  return `scrypt$32768$8$1$${salt.toString('base64url')}$${digest.toString('base64url')}`;
}
async function makePasswordHash(password: unknown): Promise<string> {
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new AuthError(400, 'Le mot de passe doit contenir entre 12 et 128 caractères.');
  }
  return hashPassword(password);
}
let dummyPasswordHash: Promise<string> | null = null;
async function getDummyPasswordHash() {
  dummyPasswordHash ??= hashPassword('fixed-dummy-password-for-timing-only');
  return dummyPasswordHash;
}
async function verifyPassword(password: unknown, encoded: string): Promise<boolean> {
  if (typeof password !== 'string' || password.length > 128) return false;
  const parts = encoded.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt' || parts[1] !== '32768' || parts[2] !== '8' || parts[3] !== '1') return false;
  try {
    const salt = Buffer.from(parts[4], 'base64url');
    const expected = Buffer.from(parts[5], 'base64url');
    if (salt.length !== 16 || expected.length !== 64) return false;
    const actual = await passwordDigest(password, salt);
    return timingSafeEqual(actual, expected);
  } catch { return false; }
}
function publicUser(row: DbUser): PublicUser {
  return { id: row.id, email: row.email, firstName: row.first_name, lastName: row.last_name, username: row.username || undefined, avatarUrl: row.avatar_url };
}
function freshToken(): string { return randomBytes(32).toString('base64url'); }

async function applyRateLimit(key: string, maxHits: number, windowSeconds: number): Promise<void> {
  await ensureSchema();
  const keyHash = hashToken(key);
  const { rows } = await getPool().query<{ hit_count: number }>(`
    INSERT INTO omnix_auth_rate_limits (key_hash, window_started_at, hit_count)
    VALUES ($1, now(), 1)
    ON CONFLICT (key_hash) DO UPDATE SET
      hit_count = CASE WHEN omnix_auth_rate_limits.window_started_at + ($2::int * interval '1 second') <= now() THEN 1 ELSE omnix_auth_rate_limits.hit_count + 1 END,
      window_started_at = CASE WHEN omnix_auth_rate_limits.window_started_at + ($2::int * interval '1 second') <= now() THEN now() ELSE omnix_auth_rate_limits.window_started_at END
    RETURNING hit_count
  `, [keyHash, windowSeconds]);
  if (Number(rows[0]?.hit_count) > maxHits) throw new AuthError(429, 'Trop de tentatives. Réessaie plus tard.');
}
function requestAddress(req: NextRequest): string {
  // Vercel définit x-real-ip en bordure. On ne consigne jamais l'adresse.
  return req.headers.get('x-real-ip') || 'unknown';
}
async function beginSession(client: PoolClient, accountId: string): Promise<SessionTokens> {
  const accessToken = freshToken();
  const refreshToken = freshToken();
  await client.query(`INSERT INTO omnix_auth_sessions
    (id, account_id, access_hash, refresh_hash, access_expires_at, refresh_expires_at)
    VALUES (gen_random_uuid(), $1, $2, $3, now() + ($4::int * interval '1 second'), now() + ($5::int * interval '1 second'))`,
  [accountId, hashToken(accessToken), hashToken(refreshToken), ACCESS_TTL_SECONDS, REFRESH_TTL_SECONDS]);
  return { accessToken, refreshToken, accessMaxAge: ACCESS_TTL_SECONDS, refreshMaxAge: REFRESH_TTL_SECONDS };
}

export async function registerAccount(body: any, req: NextRequest): Promise<{ user: PublicUser; tokens: SessionTokens }> {
  if (process.env.OMNIX_ALLOW_SIGNUP !== 'true') throw new AuthError(503, 'Les inscriptions sont momentanément fermées.');
  const email = normalizeEmail(body?.email);
  const firstName = nonEmpty(body?.firstName, 'Prénom');
  const lastName = nonEmpty(body?.lastName, 'Nom');
  validateAge(body?.birthDate);
  if (body?.termsAccepted !== true) throw new AuthError(400, 'Accepte les conditions d’utilisation.');
  await applyRateLimit(`register:${requestAddress(req)}`, 5, 3600);
  await applyRateLimit(`register-email:${email}`, 3, 3600);
  const passwordHash = await makePasswordHash(body?.password);
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query<DbUser>(`INSERT INTO omnix_accounts (id,email,first_name,last_name,password_hash,terms_accepted_at)
      VALUES (gen_random_uuid(),$1,$2,$3,$4,now()) RETURNING id,email,first_name,last_name,NULL::text AS username,NULL::text AS avatar_url`,
    [email, firstName, lastName, passwordHash]);
    const tokens = await beginSession(client, rows[0].id);
    await client.query('COMMIT');
    return { user: publicUser(rows[0]), tokens };
  } catch (error: any) {
    try { await client.query('ROLLBACK'); } catch {}
    if (error?.code === '23505') throw new AuthError(409, 'Un compte existe déjà avec cette adresse e-mail.');
    throw error;
  } finally { client.release(); }
}

export async function loginAccount(body: any, req: NextRequest): Promise<{ user: PublicUser; tokens: SessionTokens }> {
  const email = normalizeEmail(body?.email);
  await applyRateLimit(`login:${requestAddress(req)}:${email}`, 8, 900);
  await ensureSchema();
  const { rows } = await getPool().query<DbUser & { password_hash: string }>(`SELECT id,email,first_name,last_name,username,avatar_url,password_hash
    FROM omnix_accounts WHERE email=$1 LIMIT 1`, [email]);
  const found = rows[0];
  // Même coût cryptographique pour les comptes inexistants et les mauvais mots de passe.
  const valid = await verifyPassword(body?.password, found ? found.password_hash : await getDummyPasswordHash());
  if (!found || !valid) throw new AuthError(401, 'Adresse e-mail ou mot de passe incorrect.');
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const tokens = await beginSession(client, found.id);
    await client.query('COMMIT');
    return { user: publicUser(found), tokens };
  } catch (error) { try { await client.query('ROLLBACK'); } catch {} throw error; }
  finally { client.release(); }
}

export async function refreshAccount(refreshToken: string | undefined): Promise<{ user: PublicUser; tokens: SessionTokens }> {
  if (!refreshToken || refreshToken.length < 32 || refreshToken.length > 128) throw new AuthError(401, 'Session expirée.');
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query<DbUser & { session_id: string }>(`SELECT a.id,a.email,a.first_name,a.last_name,a.username,a.avatar_url,s.id AS session_id
      FROM omnix_auth_sessions s JOIN omnix_accounts a ON a.id=s.account_id
      WHERE s.refresh_hash=$1 AND s.revoked_at IS NULL AND s.refresh_expires_at > now() FOR UPDATE OF s`, [hashToken(refreshToken)]);
    const row = rows[0];
    if (!row) throw new AuthError(401, 'Session expirée.');
    const tokens = { accessToken: freshToken(), refreshToken: freshToken(), accessMaxAge: ACCESS_TTL_SECONDS, refreshMaxAge: REFRESH_TTL_SECONDS };
    const changed = await client.query(`UPDATE omnix_auth_sessions SET access_hash=$2,refresh_hash=$3,
      access_expires_at=now()+($4::int * interval '1 second'),refresh_expires_at=now()+($5::int * interval '1 second'),last_used_at=now()
      WHERE id=$1 AND revoked_at IS NULL`, [row.session_id, hashToken(tokens.accessToken), hashToken(tokens.refreshToken), ACCESS_TTL_SECONDS, REFRESH_TTL_SECONDS]);
    if (changed.rowCount !== 1) throw new AuthError(401, 'Session expirée.');
    await client.query('COMMIT');
    return { user: publicUser(row), tokens };
  } catch (error) { try { await client.query('ROLLBACK'); } catch {} throw error; }
  finally { client.release(); }
}

export async function currentAccount(accessToken: string | undefined): Promise<PublicUser> {
  if (!accessToken || accessToken.length < 32 || accessToken.length > 128) throw new AuthError(401, 'Authentification requise.');
  await ensureSchema();
  const { rows } = await getPool().query<DbUser>(`SELECT a.id,a.email,a.first_name,a.last_name,NULL::text AS username,NULL::text AS avatar_url
    FROM omnix_auth_sessions s JOIN omnix_accounts a ON a.id=s.account_id
    WHERE s.access_hash=$1 AND s.revoked_at IS NULL AND s.access_expires_at > now() LIMIT 1`, [hashToken(accessToken)]);
  if (!rows[0]) throw new AuthError(401, 'Session expirée.');
  return publicUser(rows[0]);
}

export async function revokeAccountSession(accessToken?: string, refreshToken?: string): Promise<void> {
  if (!accessToken && !refreshToken) return;
  await ensureSchema();
  await getPool().query(`UPDATE omnix_auth_sessions SET revoked_at=COALESCE(revoked_at,now())
    WHERE revoked_at IS NULL AND (($1::text IS NOT NULL AND access_hash=$1) OR ($2::text IS NOT NULL AND refresh_hash=$2))`,
  [accessToken ? hashToken(accessToken) : null, refreshToken ? hashToken(refreshToken) : null]);
}

export async function readJsonBody(req: NextRequest): Promise<any> {
  const declared = Number(req.headers.get('content-length') || 0);
  if (declared > MAX_BODY_BYTES) throw new AuthError(413, 'Requête trop volumineuse.');
  if (!req.body) throw new AuthError(400, 'Corps de requête manquant.');
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) { await reader.cancel(); throw new AuthError(413, 'Requête trop volumineuse.'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new AuthError(400, 'JSON invalide.'); }
}

export function cookieTokens(req: NextRequest) {
  return { accessToken: req.cookies.get(ACCESS_COOKIE)?.value, refreshToken: req.cookies.get(REFRESH_COOKIE)?.value };
}
export function cookieNames() { return { access: ACCESS_COOKIE, refresh: REFRESH_COOKIE }; }
