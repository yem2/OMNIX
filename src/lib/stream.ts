import { session } from './api';

/** Demande au serveur une URL signée /stream?… qui relaie le flux en https (contourne http et CORS). */
export async function proxied(url: string): Promise<string> {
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
