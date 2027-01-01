// OMNIX — connexion Postgres partagée (Neon, Supabase, Docker…) pour les comptes locaux.
// Un seul pool par processus : sur Vercel, le module reste chargé entre les requêtes d'une
// même instance de fonction. DATABASE_URL doit être défini ; sslmode=require active TLS.
import { ApiError } from './store.mjs';

let pool = null;

export function databaseConfigured() {
  return !!process.env.DATABASE_URL;
}

export async function getDb() {
  if (pool) return pool;
  const url = process.env.DATABASE_URL;
  if (!url) throw new ApiError(500, 'DATABASE_URL requis pour OMNIX_AUTH=local');
  const { default: pg } = await import('pg');
  pool = new pg.Pool({
    connectionString: url,
    max: Number(process.env.PG_POOL_MAX || 5),
    ssl: url.includes('sslmode=require') || process.env.PGSSLMODE === 'require' ? { rejectUnauthorized: false } : undefined,
  });
  return pool;
}

/** Adaptateur minimal `{ query(text, params) -> { rows } }` : identique pour pg et PGlite (tests). */
export function pgAdapter(p) {
  return { query: (text, params) => p.query(text, params) };
}
