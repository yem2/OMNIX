/**
 * Détail trouvé en décompilant base.apk (classe Z6.C1036s7, le repository TV
 * natif) : avant de lire un flux dont l'hôte est exactement "unie.space",
 * l'app appelle `POST tv/playback-grant`, qui répond avec un
 * `Set-Cookie: unie_tvplay=...`. Ce cookie doit être renvoyé sur chaque
 * requête vers ce flux (manifeste ET segments), sinon le serveur la rejette.
 * L'app native met ce cookie en cache 30 minutes (1 800 000 ms) avant de le
 * redemander ; on reproduit exactement ce comportement ici.
 *
 * Sans ce cookie, toute chaîne hébergée directement sur unie.space (plutôt
 * qu'un CDN tiers) ne se lit pas, quel que soit le reste de la configuration.
 */

const TTL_MS = 30 * 60 * 1000;
const cache = new Map<string, { cookie: string; exp: number }>();

function parseSetCookie(headers: Headers): string | null {
  const all: string[] =
    (headers as any).getSetCookie?.() ?? (headers.get('set-cookie') ? [headers.get('set-cookie') as string] : []);
  for (const line of all) {
    const m = /(?:^|;\s*)unie_tvplay=([^;]+)/.exec(line);
    if (m) return m[1];
  }
  return null;
}

/** Renvoie le cookie `unie_tvplay` courant pour ce Bearer token, en le rafraîchissant si besoin (cache 30 min). */
export async function getPlaybackCookie(authHeader: string): Promise<string | null> {
  const hit = cache.get(authHeader);
  if (hit && hit.exp > Date.now()) return hit.cookie;

  const origin = process.env.API_ORIGIN || 'https://unie.space';
  try {
    const r = await fetch(origin + '/api/tv/playback-grant', { method: 'POST', headers: { Authorization: authHeader }, cache: 'no-store' });
    if (!r.ok) return hit?.cookie ?? null; // en cas d'échec ponctuel, retente l'ancien cookie plutôt que de bloquer la lecture
    const cookie = parseSetCookie(r.headers);
    if (!cookie) return hit?.cookie ?? null;
    cache.set(authHeader, { cookie, exp: Date.now() + TTL_MS });
    return cookie;
  } catch {
    return hit?.cookie ?? null;
  }
}
