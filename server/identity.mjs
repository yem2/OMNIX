// L'identité des fonctions OMNIX est maintenant établie par les route handlers Next
// via les cookies de session HttpOnly OMNIX. Ce module autonome échoue fermé : aucun
// appel à un fournisseur d'identité tiers et aucun en-tête utilisateur navigateur fiable.
export async function resolveIdentity(req) {
  if (process.env.NODE_ENV !== 'development' || process.env.OMNIX_TRUST_USER_HEADER !== '1') return {};
  const uid = req.headers.get('x-user-id') || undefined;
  return uid ? { uid, name: req.headers.get('x-user-name') || undefined, avatar: req.headers.get('x-user-avatar') || undefined } : {};
}
export async function identityHealth() {
  return { ok: true, mode: 'omnix-local-session' };
}
