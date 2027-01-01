// OMNIX — résolution de l'identité de l'appelant pour les routes /omnix/*.
//
// Les en-têtes `X-User-Id`, `X-User-Name` et `X-User-Avatar` viennent du navigateur :
// ils ne sont PAS fiables (n'importe qui peut poser `X-User-Id: <uid d'un autre>` et
// lire ses messages ou passer super-admin). L'identité est donc établie en vérifiant
// le jeton `Authorization: Bearer <jwt>` auprès de l'API d'origine (API_ORIGIN), comme
// le fait déjà /stream/sign. Le résultat est mis en cache quelques minutes pour ne pas
// refaire un appel réseau à chaque requête.
//
// Politique :
//   - jeton Bearer présent  -> vérifié auprès de `${API_ORIGIN}/api/users/me` ; si l'API
//     rejette le jeton (401/403) -> identité nulle (401 sur les routes privées).
//     Si l'API d'origine est injoignable -> identité nulle MAIS `upstreamError: true` :
//     les routes privées répondent 503 (et non 401) pour que le client ne purge pas sa
//     session sur une panne réseau transitoire ; les routes publiques restent servies.
//     (fail closed : jamais d'autorisation accordée sans vérification aboutie).
//   - pas de jeton          -> identité nulle, SAUF si OMNIX_TRUST_USER_HEADER=1
//     (mode développement local / tests uniquement) ou si ADMIN_USER_IDS est vide ET
//     OMNIX_ALLOW_ANONYMOUS_UID=1 (démo auto-hébergée explicite).
import { createHash } from 'node:crypto';

const TTL_MS = 5 * 60 * 1000;
const NEG_TTL_MS = 30 * 1000;
const ERR_TTL_MS = 10 * 1000;
const TIMEOUT_MS = 4000;

/** @type {Map<string, { at: number, who: { id: string, name?: string, avatar?: string } | null }>} */
const cache = new Map();

function apiOrigin() {
  return (process.env.API_ORIGIN || 'https://unie.space').replace(/\/+$/, '');
}

function trustHeader() {
  return process.env.OMNIX_TRUST_USER_HEADER === '1' || process.env.OMNIX_ALLOW_ANONYMOUS_UID === '1';
}

function keyOf(token) {
  return createHash('sha256').update(token).digest('hex');
}

function fullName(u) {
  const n = [u?.firstName, u?.lastName].filter(Boolean).join(' ').trim();
  return n || u?.username || undefined;
}

/**
 * Identité vérifiée de l'appelant.
 * @param {{ headers: { get(name: string): string | null } }} req
 * @returns {Promise<{ uid?: string, name?: string, avatar?: string, upstreamError?: boolean }>}
 */
export async function resolveIdentity(req) {
  const h = req.headers;
  const auth = h.get('authorization') || '';
  const token = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';

  if (token && process.env.OMNIX_AUTH === 'local') {
    // Comptes propres : jeton vérifié localement (signature + expiration), identité lue en base.
    // Une panne de base renvoie upstreamError (503) et non 401, pour ne pas déconnecter l'utilisateur.
    try {
      const { getAccountsService } = await import('./accounts.mjs');
      const who = await (await getAccountsService()).authenticate(token);
      return who ?? {};
    } catch (e) {
      console.error('[omnix] vérification du jeton impossible :', e?.message || e);
      return { upstreamError: true };
    }
  }

  if (token) {
    const k = keyOf(token);
    const hit = cache.get(k);
    if (hit) {
      const ttl = hit.err ? ERR_TTL_MS : hit.who ? TTL_MS : NEG_TTL_MS;
      if (Date.now() - hit.at < ttl) {
        if (hit.who) {
          const w = hit.who;
          return { uid: w.id, name: w.name, username: w.username, firstName: w.firstName, lastName: w.lastName, avatar: w.avatar };
        }
        return hit.err ? { upstreamError: true } : {};
      }
    }
    try {
      const r = await fetch(apiOrigin() + '/api/users/me', {
        headers: {
          Authorization: 'Bearer ' + token,
          Accept: 'application/json',
          // Mêmes en-têtes que /stream/sign (implémentation déjà éprouvée vers API_ORIGIN).
          ...(h.get('user-agent') ? { 'User-Agent': h.get('user-agent') } : {}),
          ...(h.get('accept-language') ? { 'Accept-Language': h.get('accept-language') } : {}),
          ...(h.get('origin') ? { Origin: h.get('origin') } : {}),
          ...(h.get('referer') ? { Referer: h.get('referer') } : {}),
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (r.ok) {
        const u = await r.json().catch(() => null);
        const id = u && (u.id ?? u.userId ?? u.user?.id ?? u.data?.id);
        if (id) {
          const prof = u.user ?? u.data ?? u;
          const who = {
            id: String(id),
            name: fullName(prof),
            username: prof.username || undefined,
            firstName: prof.firstName ?? prof.first_name ?? undefined,
            lastName: prof.lastName ?? prof.last_name ?? undefined,
            avatar: (prof.avatarUrl ?? prof.avatar_url ?? u.avatarUrl) || undefined,
          };
          if (cache.size > 500) cache.clear();
          cache.set(k, { at: Date.now(), who });
          return {
            uid: who.id, name: who.name, username: who.username,
            firstName: who.firstName, lastName: who.lastName, avatar: who.avatar,
          };
        }
      }
      // 5xx / réponse inattendue sans identifiant : panne côté API d'origine.
      const upstream = !r.ok ? r.status >= 500 : false;
      if (cache.size > 500) cache.clear();
      cache.set(k, { at: Date.now(), who: null, err: upstream });
      return upstream ? { upstreamError: true } : {};
    } catch {
      // API d'origine injoignable : on ne fait pas confiance aux en-têtes pour autant,
      // mais on signale la panne (503) plutôt qu'un 401 qui déconnecterait l'utilisateur.
      if (cache.size > 500) cache.clear();
      cache.set(k, { at: Date.now(), who: null, err: true });
      return { upstreamError: true };
    }
  }

  // Aucun jeton : les en-têtes ne sont acceptés qu'en mode développement explicite.
  if (trustHeader()) {
    const uid = h.get('x-user-id') || undefined;
    return { uid, name: h.get('x-user-name') || undefined, avatar: h.get('x-user-avatar') || undefined };
  }
  return {};
}

/** Diagnostic public (aucun secret) : l'API d'origine répond-elle ? */
export async function identityHealth() {
  const origin = apiOrigin();
  const t0 = Date.now();
  try {
    const r = await fetch(origin + '/api/users/me', {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return { ok: r.status < 500, status: r.status, ms: Date.now() - t0, host: new URL(origin).host };
  } catch (e) {
    return { ok: false, status: 0, ms: Date.now() - t0, host: (() => { try { return new URL(origin).host; } catch { return origin; } })(), error: String(e?.name || 'unreachable') };
  }
}
