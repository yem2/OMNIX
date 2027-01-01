// Tests du réseau social (node --test server/social.test.mjs). Base : PGlite.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { createAccountsService, authRoute } from './accounts.mjs';
import { createSocialService, socialRoute } from './social.mjs';
import { ApiError } from './store.mjs';

const SECRET = 'social-test-secret-with-at-least-32-chars!!';
const db = new PGlite();
const accounts = createAccountsService({ query: (t, p) => db.query(t, p) }, { secret: () => SECRET });
const svc = createSocialService(accounts.db, accounts);

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 7)]);

function ctx({ uid, body, raw, contentType = 'application/json', query = {} } = {}) {
  return {
    uid, contentType, query,
    async text() { return body === undefined ? '' : JSON.stringify(body); },
    async raw() { return raw ?? Buffer.alloc(0); },
  };
}
function multipart(fields, file) {
  const b = 'SOCIALB';
  const parts = Object.entries(fields).map(([k, v]) => `--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`);
  if (file) parts.push(`--${b}\r\nContent-Disposition: form-data; name="${file.field}"; filename="f.png"\r\nContent-Type: ${file.mime}\r\n\r\n`);
  const buf = Buffer.concat([Buffer.from(parts.join('')), file ? file.buffer : Buffer.alloc(0), Buffer.from(file ? `\r\n--${b}--\r\n` : `--${b}--\r\n`)]);
  return { raw: buf, contentType: `multipart/form-data; boundary=${b}` };
}
async function rejects(promise, status) {
  await assert.rejects(promise, (e) => e instanceof ApiError && e.status === status, `attendu ${status}`);
}

let alice, bob, carol, post1, post2, post3, comment1;

before(async () => {
  alice = (await accounts.register({ email: 'alice@example.com', password: 'motdepasse-123', username: 'alice', firstName: 'Alice', lastName: 'Martin' })).user;
  bob = (await accounts.register({ email: 'bob@example.com', password: 'motdepasse-123', username: 'bob', firstName: 'Bob', lastName: 'Kamga' })).user;
  carol = (await accounts.register({ email: 'carol@example.com', password: 'motdepasse-123', username: 'carol', firstName: 'Carol', lastName: 'Ngono' })).user;
});

test('publier du texte et le voir dans le fil', async () => {
  post1 = await svc.createPost(alice.id, { fields: { content: 'Bonjour Douala', visibility: 'public' }, files: [] });
  assert.equal(post1.author.id, alice.id);
  assert.equal(post1.content, 'Bonjour Douala');
  assert.equal(post1.likeCount, 0);
  assert.equal(post1.likedByMe, false);
  const f = await svc.feed({ viewerId: bob.id, limit: 10 });
  assert.equal(f.items[0].id, post1.id);
  assert.equal(f.hasMore, false);
});

test('publication vide refusée, vidéo refusée explicitement', async () => {
  await rejects(svc.createPost(alice.id, { fields: { content: '   ' }, files: [] }), 400);
  await rejects(svc.createPost(alice.id, { fields: { content: 'x' }, files: [{ field: 'video', buffer: Buffer.from('v') }] }), 501);
});

test('image de publication : acceptée si valide, refusée si déguisée', async () => {
  const p = await svc.createPost(alice.id, { fields: { content: 'Photo' }, files: [{ field: 'image', buffer: PNG }] });
  assert.match(p.imageUrl, /^\/omnix\/media\/m_/);
  post2 = p;
  await rejects(svc.createPost(alice.id, { fields: { content: 'Triche' }, files: [{ field: 'image', buffer: Buffer.from('<html>') }] }), 400);
});

test('likes : idempotents, compteur et indicateur personnel', async () => {
  const once = await svc.setPostLike(bob.id, post1.id, true);
  assert.deepEqual(once, { likeCount: 1, likedByMe: true });
  const twice = await svc.setPostLike(bob.id, post1.id, true);
  assert.equal(twice.likeCount, 1, 'un second like ne double pas');
  const f = await svc.feed({ viewerId: bob.id, limit: 10 });
  assert.equal(f.items.find((x) => x.id === post1.id).likedByMe, true);
  const off = await svc.setPostLike(bob.id, post1.id, false);
  assert.equal(off.likeCount, 0);
});

test('commentaires : ajout, liste, like, suppression par l’auteur seulement', async () => {
  comment1 = await svc.addComment(bob.id, post1.id, { content: 'Salut Alice' });
  assert.equal(comment1.author.id, bob.id);
  const list = await svc.listComments(carol.id, post1.id, {});
  assert.equal(list.length, 1);
  assert.equal(list[0].content, 'Salut Alice');
  const liked = await svc.setCommentLike(carol.id, comment1.id, true);
  assert.equal(liked.likedByMe, true);
  await rejects(svc.deleteComment(carol.id, comment1.id), 403);
  // l’auteur de la publication peut aussi modérer
  await svc.deleteComment(alice.id, comment1.id);
  assert.equal((await svc.listComments(carol.id, post1.id, {})).length, 0);
});

test('commentaires désactivés : refus', async () => {
  const closed = await svc.createPost(alice.id, { fields: { content: 'Fermé', commentsEnabled: 'false' }, files: [] });
  await rejects(svc.addComment(bob.id, closed.id, { content: 'Hop' }), 403);
});

test('pagination du fil par curseur, sans doublons', async () => {
  post3 = await svc.createPost(alice.id, { fields: { content: 'Troisième' }, files: [] });
  const seen = [];
  let cursor; let pages = 0;
  do {
    const page = await svc.feed({ viewerId: carol.id, cursor, limit: 2 });
    seen.push(...page.items.map((x) => x.id));
    cursor = page.nextCursor; pages++;
    if (!page.hasMore) break;
  } while (pages < 10);
  assert.equal(new Set(seen).size, seen.length, 'aucun doublon');
  assert.ok(seen.includes(post1.id) && seen.includes(post2.id) && seen.includes(post3.id));
});

test('suivre : compteurs, indicateur, suggestions et auto-abonnement interdit', async () => {
  await rejects(svc.setFollow(alice.id, alice.id, true), 400);
  await svc.setFollow(bob.id, alice.id, true);
  const a = await accounts.publicUser(alice.id, bob.id);
  assert.equal(a.followersCount, 1);
  assert.equal(a.followedByMe, true);
  const sug = await svc.suggestions(carol.id);
  assert.ok(sug.some((u) => u.id === bob.id));
  assert.ok(!sug.some((u) => u.id === carol.id), 'soi-même exclu des suggestions');
  await svc.setFollow(bob.id, alice.id, false);
  assert.equal((await accounts.publicUser(alice.id, bob.id)).followersCount, 0);
});

test('publications d’un utilisateur : le brouillon privé n’est visible que par son auteur', async () => {
  await svc.createPost(alice.id, { fields: { content: 'Secret', visibility: 'private' }, files: [] });
  const asBob = await svc.userPosts(bob.id, alice.id, {});
  assert.ok(!asBob.some((p) => p.content === 'Secret'));
  const asAlice = await svc.userPosts(alice.id, alice.id, {});
  assert.ok(asAlice.some((p) => p.content === 'Secret'));
});

test('enregistrés et aimés', async () => {
  await svc.setPostSave(carol.id, post1.id, true);
  await svc.setPostLike(carol.id, post3.id, true);
  assert.deepEqual((await svc.likedOrSaved(carol.id, 'omnix_post_saves', {})).map((p) => p.id), [post1.id]);
  assert.deepEqual((await svc.likedOrSaved(carol.id, 'omnix_post_likes', {})).map((p) => p.id), [post3.id]);
});

test('blocage : masque les publications dans les deux sens et retire les abonnements', async () => {
  await svc.setFollow(bob.id, alice.id, true);
  await svc.setBlock(alice.id, bob.id, true);
  const feedBob = await svc.feed({ viewerId: bob.id, limit: 50 });
  assert.ok(!feedBob.items.some((p) => p.author.id === alice.id), 'bob ne voit plus alice');
  const feedAlice = await svc.feed({ viewerId: alice.id, limit: 50 });
  assert.ok(!feedAlice.items.some((p) => p.author.id === bob.id));
  await rejects(svc.setFollow(bob.id, alice.id, true), 403);
  assert.ok((await svc.blockedUsers(alice.id)).some((u) => u.id === bob.id));
  await svc.setBlock(alice.id, bob.id, false);
  assert.ok((await svc.feed({ viewerId: bob.id, limit: 50 })).items.some((p) => p.author.id === alice.id));
});

test('recherche : insensible à la casse, exclut soi-même, échappe % et _', async () => {
  const r = await svc.searchUsers(carol.id, 'ALI');
  assert.deepEqual(r.users.map((u) => u.id), [alice.id]);
  assert.deepEqual((await svc.searchUsers(carol.id, 'carol')).users, [], 'soi-même exclu');
  assert.deepEqual((await svc.searchUsers(carol.id, '%')).users, [], '% n’est pas un joker');
  assert.deepEqual((await svc.searchUsers(carol.id, 'kamga')).users.map((u) => u.id), [bob.id], 'recherche par nom de famille');
});

test('signalements : motif requis, type inconnu refusé', async () => {
  await rejects(svc.report(bob.id, 'post', post1.id, { reason: 'x' }), 400);
  await rejects(svc.report(bob.id, 'inconnu', post1.id, { reason: 'spam' }), 404);
  assert.deepEqual(await svc.report(bob.id, 'post', post1.id, { reason: 'Spam répété' }), { ok: true });
});

test('suppression de publication : auteur seulement, disparaît du fil', async () => {
  await rejects(svc.deletePost(bob.id, post1.id), 403);
  await svc.deletePost(alice.id, post1.id);
  const f = await svc.feed({ viewerId: carol.id, limit: 50 });
  assert.ok(!f.items.some((p) => p.id === post1.id));
  await rejects(svc.getPost(carol.id, post1.id), 404);
});

test('routes HTTP : feed anonyme, auth requise pour publier, JSON accepté', async () => {
  const anon = await socialRoute('GET', '/omnix/feed', ctx({ query: { limit: '5' } }), svc);
  assert.ok(Array.isArray(anon.items));
  await rejects(socialRoute('POST', '/omnix/posts', ctx({ body: { content: 'x' } }), svc), 401);
  const created = await socialRoute('POST', '/omnix/posts', ctx({ uid: carol.id, body: { content: 'Via JSON' } }), svc);
  assert.equal(created.content, 'Via JSON');
  const mp = multipart({ content: 'Via multipart', visibility: 'public' }, { field: 'image', mime: 'image/png', buffer: PNG });
  const created2 = await socialRoute('POST', '/api/posts', ctx({ uid: carol.id, raw: mp.raw, contentType: mp.contentType }), svc);
  assert.match(created2.imageUrl, /^\/omnix\/media\/m_/);
  const liked = await socialRoute('POST', `/omnix/posts/${created.id}/likes`, ctx({ uid: bob.id }), svc);
  assert.equal(liked.likeCount, 1);
  const saved = await socialRoute('POST', `/omnix/posts/${created.id}/save`, ctx({ uid: bob.id }), svc);
  assert.equal(saved.savedByMe, true);
  const byUser = await socialRoute('GET', `/omnix/posts/user/${carol.id}`, ctx(), svc);
  assert.ok(byUser.length >= 2);
  const found = await socialRoute('GET', '/omnix/search/users', ctx({ uid: bob.id, query: { q: 'car' } }), svc);
  assert.deepEqual(found.users.map((u) => u.id), [carol.id]);
  await rejects(socialRoute('GET', '/omnix/report/x/y', ctx({ uid: bob.id }), svc), 404);
});

test('routes HTTP : suivre / bloquer via les chemins du front', async () => {
  const f = await socialRoute('POST', `/omnix/users/${alice.id}/follow`, ctx({ uid: carol.id }), svc);
  assert.equal(f.followedByMe, true);
  const u = await authRoute('GET', `/omnix/users/${alice.id}`, ctx({ uid: carol.id }), accounts);
  assert.equal(u.followedByMe, true);
  const unf = await socialRoute('DELETE', `/omnix/users/${alice.id}/follow`, ctx({ uid: carol.id }), svc);
  assert.equal(unf.followedByMe, false);
  const blk = await socialRoute('POST', `/omnix/users/${bob.id}/block`, ctx({ uid: carol.id }), svc);
  assert.equal(blk.blocked, true);
  const list = await socialRoute('GET', '/omnix/users/me/blocked', ctx({ uid: carol.id }), svc);
  assert.deepEqual(list.map((x) => x.id), [bob.id]);
});

test('fil : les comptes suivis passent en premier, pagination mixte sans doublon', async () => {
  const dan = (await accounts.register({ email: 'dan@example.com', password: 'motdepasse-123', username: 'dan' })).user;
  const eve = (await accounts.register({ email: 'eve@example.com', password: 'motdepasse-123', username: 'eve' })).user;
  const ids = {};
  ids.eve1 = (await svc.createPost(eve.id, { fields: { content: 'eve 1' }, files: [] })).id;
  ids.dan1 = (await svc.createPost(dan.id, { fields: { content: 'dan 1' }, files: [] })).id;
  ids.eve2 = (await svc.createPost(eve.id, { fields: { content: 'eve 2' }, files: [] })).id;
  ids.dan2 = (await svc.createPost(dan.id, { fields: { content: 'dan 2' }, files: [] })).id;
  await svc.setFollow(carol.id, dan.id, true);   // carol suit dan seulement
  const first = await svc.feed({ viewerId: carol.id, limit: 2 });
  assert.equal(first.items[0].author.id, dan.id, 'publication suivie en tête');
  assert.equal(first.items[1].author.id, dan.id, 'toutes les publications suivies avant les autres');
  const seen = [...first.items.map((p) => p.id)];
  let cursor = first.nextCursor;
  while (cursor) {
    const page = await svc.feed({ viewerId: carol.id, cursor, limit: 2 });
    seen.push(...page.items.map((p) => p.id));
    cursor = page.nextCursor;
  }
  assert.equal(new Set(seen).size, seen.length, 'aucun doublon entre pages');
  assert.ok(seen.includes(ids.eve1) && seen.includes(ids.eve2) && seen.includes(ids.dan1) && seen.includes(ids.dan2));
  assert.ok(seen.indexOf(ids.dan1) < seen.indexOf(ids.eve1), 'les suivis restent devant');
});

test('suppression d’une publication : son image disparaît aussi', async () => {
  const PNG2 = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 9)]);
  const p = await svc.createPost(bob.id, { fields: { content: 'avec image' }, files: [{ field: 'image', buffer: PNG2 }] });
  const mediaId = p.imageUrl.split('/').pop();
  assert.ok((await accounts.getMedia(mediaId)).body.equals(PNG2));
  await svc.deletePost(bob.id, p.id);
  await rejects(accounts.getMedia(mediaId), 404);
});
