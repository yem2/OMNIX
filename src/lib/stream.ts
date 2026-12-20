/** Demande une URL signée au serveur via session-cookie HttpOnly same-origin. */
export async function proxied(url: string): Promise<string> {
  const r = await fetch('/stream/sign', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-OMNIX-CSRF': 'same-origin' },
    body: JSON.stringify({ url }),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(r.status === 503 ? 'relais non configuré' : 'refusé (' + r.status + (j.upstream !== undefined ? ', backend ' + j.upstream : j.error ? ', ' + j.error : '') + ')');
  }
  return (await r.json()).url as string;
}
