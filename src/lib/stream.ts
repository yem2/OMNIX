import { session } from './api';

/**
 * Renvoie une URL lisible par le navigateur pour un flux donné.
 * - Si NEXT_PUBLIC_RELAY_URL est défini (relay toujours actif, hébergé par l'utilisateur) :
 *   on l'utilise directement — contrairement à la fonction serverless Vercel (coupée à ~10 s sur
 *   Hobby), ce relay tient un flux live 24/7. C'est la solution fiable pour les flux en http://.
 * - Sinon : on signe auprès de la route /stream/sign (relay serverless, dernier recours).
 */
export async function proxied(url: string): Promise<string> {
  const RELAY = process.env.NEXT_PUBLIC_RELAY_URL;
  if (RELAY) return RELAY.replace(/\/$/, '') + '/proxy?u=' + encodeURIComponent(url);
  const r = await fetch('/stream/sign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session.access() ?? '') },
    body: JSON.stringify({ url }),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(r.status === 503 ? 'relais non configuré' : 'refusé (' + r.status + (j.upstream !== undefined ? ', backend ' + j.upstream : j.error ? ', ' + j.error : '') + ')');
  }
  return (await r.json()).url as string;
}
