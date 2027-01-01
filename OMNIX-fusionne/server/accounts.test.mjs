// Tests des comptes propres (node --test server/accounts.test.mjs).
// Base : PGlite (Postgres en WebAssembly) — même dialecte SQL que Neon.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import {
  createAccountsService, authRoute, hashPassword, verifyPassword,
  signAccessToken, verifyAccessToken, sniffImage, MEDIA_MAX_BYTES,
} from './accounts.mjs';
import { ApiError } from './store.mjs';

const SECRET = 'test-secret-with-at-least-32-characters!!';
const db = new PGlite();
const adapter = { query: (text, params) => db.query(text, params) };
const svc = createAccountsService(adapter, { secret: () => SECRET });

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);

function ctx({ uid, body, raw, contentType = 'application/json', identityError } = {}) {
  return {
    uid, identityError, contentType,
    async text() { return body === undefined ? '' : JSON.stringify(body); },
    async raw() { return raw ?? Buffer.alloc(0); },
  };
}

function multipart(fileBuf, mime = 'image/png', field = 'photo') {
  const boundary = 'XBOUNDARY';
  const head = `--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="p.png"\r\nContent-Type: ${mime}\r\n\r\n`;
  const tail = `\r\n--${boundary}--\r\n`;
  return { buf: Buffer.concat([Buffer.from(head), fileBuf, Buffer.from(tail)]), contentType: `multipart/form-data; boundary=${boundary}` };
}

async function rejects(promise, status) {
  await assert.rejects(promise, (e) => e instanceof ApiError && e.status === status);
}

let tokens;
before(async () => { await svc.migrate(); });

test('mot de passe : hachage scrypt et vérification', async () => {
  const h = await hashPassword('motdepasse-123');
  assert.match(h, /^scrypt\$/);
  assert.equal(await verifyPassword('motdepasse-123', h), true);
  assert.equal(await verifyPassword('mauvais', h), false);
  assert.equal(await verifyPassword('x', 'n-importe-quoi'), false);
});

test('jeton d’accès : signature, falsification et expiration', () => {
  const now = 1_000_000;
  const t = signAccessToken('u_1', SECRET, now);
  assert.equal(verifyAccessToken(t, SECRET, now + 10).sub, 'u_1');
  assert.equal(verifyAccessToken(t, 'autre-secret-de-plus-de-32-caracteres', now + 10), null);
  const [h, , s] = t.split('.');
  const forged = Buffer.from(JSON.stringify({ sub: 'u_admin', typ: 'access', exp: now + 9999 })).toString('base64url');
  assert.equal(verifyAccessToken(`${h}.${forged}.${s}`, SECRET, now + 10), null);
  assert.equal(verifyAccessToken(t, SECRET, now + 16 * 60), null, 'expiré après 15 min');
});

test('inscription puis connexion, profil et jetons', async () => {
  const r = await svc.register({ email: 'Jores@Example.com', password: 'motdepasse-123', username: 'Jores', firstName: 'Jores', lastName: 'Yemte' });
  assert.ok(r.accessToken && r.refreshToken);
  assert.equal(r.user.email, 'jores@example.com');
  assert.equal(r.user.username, 'jores');
  const uid = r.user.id;
  assert.equal(verifyAccessToken(r.accessToken, SECRET).sub, uid);

  const login = await svc.login({ email: 'jores@example.com', password: 'motdepasse-123' });
  assert.equal(login.user.id, uid);
  await rejects(svc.login({ email: 'jores@example.com', password: 'faux-mot-de-passe' }), 401);
  await rejects(svc.login({ email: 'inconnu@example.com', password: 'motdepasse-123' }), 401);

  const me = await authRoute('GET', '/omnix/users/me', ctx({ uid }), svc);
  assert.equal(me.firstName, 'Jores');
  assert.equal(me.email, 'jores@example.com');

  const patched = await authRoute('PATCH', '/omnix/users/me', ctx({ uid, body: { bio: 'Bonjour', city: 'Douala', country: 'CM' } }), svc);
  assert.equal(patched.bio, 'Bonjour');
  assert.equal(patched.city, 'Douala');

  const pub = await authRoute('GET', `/omnix/users/${uid}`, ctx(), svc);
  assert.equal(pub.id, uid);
  assert.equal(pub.email, undefined, 'l’e-mail ne sort pas dans la vue publique');

  tokens = { uid, refresh: login.refreshToken };
});

test('doublons : e-mail et nom d’utilisateur', async () => {
  await rejects(svc.register({ email: 'jores@example.com', password: 'motdepasse-123' }), 409);
  await rejects(svc.register({ email: 'autre@example.com', password: 'motdepasse-123', username: 'jores' }), 409);
  const second = await svc.register({ email: 'marie@example.com', password: 'motdepasse-123', username: 'marie' });
  await rejects(svc.updateMe(second.user.id, { username: 'jores' }), 409);
});

test('validation des entrées', async () => {
  await rejects(svc.register({ email: 'pas-un-email', password: 'motdepasse-123' }), 400);
  await rejects(svc.register({ email: 'court@example.com', password: '123' }), 400);
  await rejects(svc.register({ email: 'u@example.com', password: 'motdepasse-123', username: 'a b' }), 400);
  await rejects(svc.updateMe(tokens.uid, { phone: 'abc' }), 400);
  await rejects(svc.updateMe(tokens.uid, { bio: 'x'.repeat(501) }), 400);
});

test('rafraîchissement : rotation, jeton réutilisé refusé, déconnexion', async () => {
  const first = await svc.login({ email: 'jores@example.com', password: 'motdepasse-123' });
  const second = await svc.refresh({ refreshToken: first.refreshToken });
  assert.notEqual(second.refreshToken, first.refreshToken);
  await rejects(svc.refresh({ refreshToken: first.refreshToken }), 401);
  await svc.logout({ refreshToken: second.refreshToken });
  await rejects(svc.refresh({ refreshToken: second.refreshToken }), 401);
  await rejects(svc.refresh({}), 401);
});

test('identité : jeton valide, jeton absent, compte supprimé', async () => {
  const r = await svc.login({ email: 'jores@example.com', password: 'motdepasse-123' });
  const who = await svc.authenticate(r.accessToken);
  assert.equal(who.uid, tokens.uid);
  assert.equal(who.firstName, 'Jores');
  assert.equal(await svc.authenticate('pas.un.jeton'), null);
  assert.equal(await svc.authenticate(signAccessToken('u_inexistant', SECRET)), null);
});

test('routes protégées : 401 sans identité, 503 si la base d’identité est en panne', async () => {
  await rejects(authRoute('GET', '/omnix/users/me', ctx(), svc), 401);
  await rejects(authRoute('GET', '/omnix/users/me', ctx({ identityError: true }), svc), 503);
  await rejects(authRoute('GET', '/omnix/users/inconnu-xyz', ctx(), svc), 404);
  await rejects(authRoute('GET', '/omnix/route/inexistante', ctx(), svc), 404);
});

test('photos : PNG accepté, octets déguisés refusés, taille limitée', async () => {
  assert.equal(sniffImage(PNG), 'image/png');
  assert.equal(sniffImage(JPEG), 'image/jpeg');
  assert.equal(sniffImage(Buffer.from('<html>pas une image</html>')), null);

  const ok = multipart(PNG, 'image/png');
  const user = await authRoute('POST', '/omnix/users/me/avatar', ctx({ uid: tokens.uid, raw: ok.buf, contentType: ok.contentType }), svc);
  assert.match(user.avatarUrl, /^\/omnix\/media\/m_/);

  const media = await authRoute('GET', user.avatarUrl, ctx(), svc);
  assert.equal(media.__raw, true);
  assert.equal(media.contentType, 'image/png');
  assert.deepEqual(media.body, PNG);

  const fake = multipart(Buffer.from('<script>alert(1)</script>'), 'image/png');
  await rejects(authRoute('POST', '/omnix/users/me/avatar', ctx({ uid: tokens.uid, raw: fake.buf, contentType: fake.contentType }), svc), 400);

  const big = multipart(Buffer.concat([PNG, Buffer.alloc(MEDIA_MAX_BYTES)]), 'image/png');
  await rejects(authRoute('POST', '/omnix/users/me/cover', ctx({ uid: tokens.uid, raw: big.buf, contentType: big.contentType }), svc), 413);
});

test('remplacer la photo supprime l’ancienne image', async () => {
  const before = await svc.me(tokens.uid);
  const oldId = before.avatarUrl.split('/').pop();
  const next = multipart(JPEG, 'image/jpeg');
  const after = await authRoute('POST', '/omnix/users/me/avatar', ctx({ uid: tokens.uid, raw: next.buf, contentType: next.contentType }), svc);
  assert.notEqual(after.avatarUrl, before.avatarUrl);
  await rejects(svc.getMedia(oldId), 404);
});

test('champ de fichier : le nom du champ n’a pas d’importance', async () => {
  const any = multipart(PNG, 'image/png', 'file');
  const u = await authRoute('POST', '/omnix/users/me/cover', ctx({ uid: tokens.uid, raw: any.buf, contentType: any.contentType }), svc);
  assert.match(u.coverUrl, /^\/omnix\/media\/m_/);
});

test('anti-force brute : 5 échecs par e-mail bloquent, même avec le bon mot de passe', async () => {
  await svc.register({ email: 'lock@example.com', password: 'motdepasse-123', username: 'lockuser' });
  for (let i = 0; i < 5; i++) await rejects(svc.login({ email: 'lock@example.com', password: 'faux-mot-de-passe' }, { ip: '10.0.0.1' }), 401);
  await rejects(svc.login({ email: 'lock@example.com', password: 'motdepasse-123' }, { ip: '10.0.0.1' }), 429);
  // un autre compte n'est pas touché (le plafond par IP n'est pas atteint)
  await svc.login({ email: 'jores@example.com', password: 'motdepasse-123' }, { ip: '10.0.0.1' });
});

test('anti-force brute : plafond par IP sur plusieurs comptes', async () => {
  for (let i = 0; i < 30; i++) await rejects(svc.login({ email: `nobody${i}@example.com`, password: 'x'.repeat(8) }, { ip: '10.9.9.9' }), 401);
  await rejects(svc.login({ email: 'jores@example.com', password: 'motdepasse-123' }, { ip: '10.9.9.9' }), 429);
});
