// OMNIX — serveur autonome (optionnel) pour la messagerie + le super-admin.
//
// Déploiement recommandé sur Vercel : les route handlers Next
// (src/app/api/messages, src/app/api/admin) servent ces mêmes endpoints
// nativement — aucun serveur séparé n'est alors nécessaire.
//
// Ce fichier reste utile pour le dev local ou l'auto-hébergage :
//   npm run omnix-api            # écoute sur :4000
//   PORT=4000 DATABASE_URL=postgres://... ADMIN_USER_IDS=u1,u2 node server/api.mjs
// Puis pointe OMNIX_API_URL dessus dans next.config.mjs.

import http from 'node:http';
import { routeApi, ApiError } from './router.mjs';
import { resolveIdentity } from './identity.mjs';

const PORT = Number(process.env.PORT || 4000);

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body ?? null));
}

// CORS : liste blanche (ALLOWED_ORIGINS, séparée par des virgules). Par défaut, aucune
// origine tierce n'est autorisée : seul le même hôte / les appels sans Origin passent.
const ALLOWED = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
function corsOrigin(origin) {
  if (!origin) return null;
  if (ALLOWED.length === 0) return null;
  return ALLOWED.includes(origin) || ALLOWED.includes('*') ? origin : null;
}

// Mode « en-têtes de confiance » (X-User-Id) : uniquement si explicitement activé pour
// le développement local. En production, l'identité doit venir du jeton Bearer vérifié.
const TRUST_HEADER = process.env.OMNIX_TRUST_USER_HEADER === '1';
function readRaw(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const origin = corsOrigin(req.headers.origin);
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Request-Lang');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname.replace(/\/+$/, '');
  const method = req.method.toUpperCase();
  const query = Object.fromEntries(url.searchParams.entries());
  // Identité : vérifiée auprès de l'API d'origine avec le jeton Bearer. Les en-têtes
  // X-User-Id ne sont acceptés qu'en mode développement explicite (OMNIX_TRUST_USER_HEADER=1).
  const fakeReq = { headers: { get: (k) => req.headers[k.toLowerCase()] ?? null } };
  const who = TRUST_HEADER
    ? { uid: req.headers['x-user-id'], name: req.headers['x-user-name'], avatar: req.headers['x-user-avatar'] }
    : await resolveIdentity(fakeReq);
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '';
  const ctx = {
    query,
    ip,
    uid: who.uid,
    name: who.name,
    avatar: who.avatar,
    username: who.username,
    firstName: who.firstName,
    lastName: who.lastName,
    contentType: req.headers['content-type'] || '',
    async text() { return (await readRaw(req)).toString('utf8'); },
    async raw() { return readRaw(req); },
  };
  try {
    const data = await routeApi(method, path, ctx);
    if (data && data.__raw) {
      res.writeHead(200, { 'Content-Type': data.contentType, 'Cache-Control': data.cacheControl || 'no-store', 'X-Content-Type-Options': 'nosniff' });
      return res.end(data.body);
    }
    send(res, 200, data);
  } catch (e) {
    if (!(e instanceof ApiError)) { console.error(e); e = new ApiError(500, 'Erreur serveur'); }
    send(res, e.status, { error: e.message });
  }
});

server.listen(PORT, () => console.log(`[omnix-api] OMNIX API autonome en écoute sur :${PORT} (admin: ${(process.env.ADMIN_USER_IDS || 'mode démo')})`));
