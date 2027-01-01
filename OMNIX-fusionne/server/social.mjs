// OMNIX — réseau social sur Postgres : publications, fil, likes, sauvegardes, commentaires,
// abonnements, blocages, recherche, signalements.
//
// Routes (chemins du front, cf. src/lib/endpoints.ts) :
//   GET  feed?cursor&limit          POST posts (multipart : content, visibility, image)
//   GET  posts/saved|liked          GET  posts/user/:id          GET|DELETE posts/:id
//   POST|DELETE posts/:id/likes     POST|DELETE posts/:id/save
//   GET|POST posts/:id/comments     DELETE comments/:id          POST|DELETE comments/:id/like
//   POST comments/:id/report        POST report/:kind/:id
//   GET  search/users?q             GET  users/suggestions       GET users/me/blocked
//   POST|DELETE users/:id/follow    POST|DELETE users/:id/block
//
// Vidéos : non prises en charge ici (pas de stockage objet) — répond 501 explicitement.
import { randomUUID } from 'node:crypto';
import { ApiError } from './store.mjs';
import { ACCOUNT_SELECT, toUser } from './user-shape.mjs';
import { parseMultipart } from './multipart.mjs';

const MAX_POST = 5000;
const MAX_COMMENT = 1000;
const MAX_REASON = 500;
const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
const VISIBILITIES = ['public', 'followers', 'private'];
const REPORT_KINDS = ['user', 'post', 'comment', 'reel'];

const newId = (prefix) => `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 24)}`;
const pageOf = (v) => Math.max(1, Number.parseInt(v, 10) || 1);
const limitOf = (v, d = 20, max = 50) => Math.min(max, Math.max(1, Number.parseInt(v, 10) || d));
const cursorEncode = (bucket, ts, id) => Buffer.from(`${bucket}|${new Date(ts).toISOString()}|${id}`).toString('base64url');
function cursorDecode(c) {
  const [bucket, ts, id] = Buffer.from(String(c), 'base64url').toString('utf8').split('|');
  if (!['0', '1'].includes(bucket) || !ts || !id || Number.isNaN(Date.parse(ts)) || !ID_RE.test(id)) throw new ApiError(400, 'Curseur invalide');
  return { bucket: Number(bucket), ts, id };
}
function textOf(value, max, label, { required = false } = {}) {
  const s = String(value ?? '').trim();
  if (!s) { if (required) throw new ApiError(400, `${label} requis`); return null; }
  if (s.length > max) throw new ApiError(400, `${label} : ${max} caractères maximum`);
  return s;
}
function checkId(id, label = 'Identifiant') {
  if (!ID_RE.test(String(id || ''))) throw new ApiError(400, `${label} invalide`);
  return String(id);
}

// Filtre « pas de blocage dans un sens ou dans l'autre » entre le spectateur ($1) et l'auteur (colonne).
const notBlocked = (viewer, author) =>
  `NOT EXISTS (SELECT 1 FROM omnix_blocks b WHERE (b.blocker_id = ${viewer} AND b.blocked_id = ${author}) OR (b.blocker_id = ${author} AND b.blocked_id = ${viewer}))`;

const POST_SELECT = `SELECT p.*,
  (SELECT count(*) FROM omnix_post_likes l WHERE l.post_id = p.id)::int AS like_count,
  (SELECT count(*) FROM omnix_comments c WHERE c.target_kind = 'post' AND c.target_id = p.id AND c.deleted_at IS NULL)::int AS comment_count,
  EXISTS (SELECT 1 FROM omnix_post_likes l WHERE l.post_id = p.id AND l.account_id = $1) AS liked_by_me,
  EXISTS (SELECT 1 FROM omnix_post_saves s WHERE s.post_id = p.id AND s.account_id = $1) AS saved_by_me
  FROM omnix_posts p`;

export function createSocialService(db, accounts) {
  const q = async (text, params) => { await accounts.migrate(); return db.query(text, params); };

  /** Utilisateurs publics par identifiant (avec followedByMe pour le spectateur). */
  async function publicUsers(ids, viewerId) {
    const unique = [...new Set(ids.filter(Boolean))];
    const map = new Map();
    if (!unique.length) return map;
    const { rows } = await q(`${ACCOUNT_SELECT} WHERE a.id = ANY($1::text[])`, [unique]);
    let followed = new Set();
    if (viewerId) {
      const f = await q('SELECT followee_id FROM omnix_follows WHERE follower_id = $1 AND followee_id = ANY($2::text[])', [viewerId, unique]);
      followed = new Set(f.rows.map((r) => r.followee_id));
    }
    for (const r of rows) map.set(r.id, { ...toUser(r), followedByMe: followed.has(r.id) });
    return map;
  }

  async function shapePosts(rows, viewerId) {
    const authors = await publicUsers(rows.map((r) => r.author_id), viewerId);
    return rows.map((r) => ({
      id: r.id,
      author: authors.get(r.author_id) ?? null,
      content: r.content ?? undefined,
      imageUrl: r.image_media_id ? `/omnix/media/${r.image_media_id}` : null,
      videoUrl: null,
      thumbnailUrl: null,
      createdAt: r.created_at,
      visibility: r.visibility,
      likeCount: Number(r.like_count) || 0,
      likedByMe: !!r.liked_by_me,
      commentCount: Number(r.comment_count) || 0,
      repostCount: 0,
      savedByMe: !!r.saved_by_me,
      commentsEnabled: r.comments_enabled !== false,
      sharesEnabled: r.shares_enabled !== false,
    }));
  }

  /** Publications : `where` peut utiliser $1 (spectateur) et à partir de $2 les `params`. */
  async function queryPosts(viewerId, where, params = [], tail = '') {
    const { rows } = await q(`${POST_SELECT} WHERE ${where} ${tail}`, [viewerId ?? null, ...params]);
    return rows;
  }

  async function visiblePost(viewerId, id) {
    const rows = await queryPosts(viewerId, `p.id = $2 AND p.deleted_at IS NULL AND ${notBlocked('$1', 'p.author_id')}`, [id]);
    const post = rows[0];
    if (!post) throw new ApiError(404, 'Publication introuvable');
    if (post.visibility !== 'public' && post.author_id !== viewerId) throw new ApiError(404, 'Publication introuvable');
    return post;
  }

  /** Fil : publications des comptes suivis d'abord (priorité 1), puis les autres publiques (0). */
  async function feed({ viewerId, cursor, limit }) {
    const lim = limitOf(limit, 15, 50);
    const bucket = `(CASE WHEN EXISTS (SELECT 1 FROM omnix_follows f WHERE f.follower_id = $1 AND f.followee_id = p.author_id) THEN 1 ELSE 0 END)`;
    const params = [];
    let where = `p.deleted_at IS NULL AND p.visibility = 'public' AND ${notBlocked('$1', 'p.author_id')}`;
    if (cursor) {
      const c = cursorDecode(cursor);
      params.push(c.bucket, c.ts, c.id);
      where += ` AND (${bucket}, p.created_at, p.id) < ($2::int, $3::timestamptz, $4)`;
    }
    params.push(lim + 1);
    const select = POST_SELECT.replace('SELECT p.*,', `SELECT p.*, ${bucket} AS feed_bucket,`);
    const { rows } = await q(`${select} WHERE ${where} ORDER BY feed_bucket DESC, p.created_at DESC, p.id DESC LIMIT $${params.length + 1}`,
      [viewerId ?? null, ...params]);
    const page = rows.slice(0, lim);
    const hasMore = rows.length > lim;
    const last = page[page.length - 1];
    return {
      items: await shapePosts(page, viewerId),
      hasMore,
      nextCursor: hasMore && last ? cursorEncode(last.feed_bucket, last.created_at, last.id) : null,
    };
  }

  async function createPost(uid, { fields, files }) {
    if (files.some((f) => f.field === 'video')) throw new ApiError(501, 'La publication de vidéos n’est pas encore disponible sur le backend propre');
    const content = textOf(fields.content, MAX_POST, 'Texte');
    const image = files.find((f) => f.field === 'image') || files[0] || null;
    if (!content && !image) throw new ApiError(400, 'Écris quelque chose ou ajoute un média');
    const visibility = VISIBILITIES.includes(fields.visibility) ? fields.visibility : 'public';
    const commentsEnabled = fields.commentsEnabled !== 'false';
    const sharesEnabled = fields.sharesEnabled !== 'false';
    const mediaId = image ? await accounts.saveImage(uid, image) : null;
    const id = newId('p');
    await q(`INSERT INTO omnix_posts (id, author_id, content, image_media_id, visibility, comments_enabled, shares_enabled)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`, [id, uid, content, mediaId, visibility, commentsEnabled, sharesEnabled]);
    const [post] = await shapePosts(await queryPosts(uid, 'p.id = $2', [id]), uid);
    return post;
  }

  async function getPost(viewerId, id) {
    checkId(id);
    const post = await visiblePost(viewerId, id);
    return (await shapePosts([post], viewerId))[0];
  }

  async function deletePost(uid, id) {
    checkId(id);
    const { rows } = await q('SELECT author_id FROM omnix_posts WHERE id = $1 AND deleted_at IS NULL', [id]);
    if (!rows[0]) throw new ApiError(404, 'Publication introuvable');
    if (rows[0].author_id !== uid) throw new ApiError(403, 'Tu ne peux supprimer que tes publications');
    const { rows: [post] } = await q('SELECT image_media_id FROM omnix_posts WHERE id = $1', [id]);
    await q('UPDATE omnix_posts SET deleted_at = now() WHERE id = $1', [id]);
    if (post?.image_media_id) {
      // Pas de stockage orphelin : l'image part avec la publication, sauf si un avatar/couverture ou une autre publication l'utilise encore.
      await q(`DELETE FROM omnix_media m WHERE m.id = $1
               AND NOT EXISTS (SELECT 1 FROM omnix_accounts a WHERE a.avatar_media_id = m.id OR a.cover_media_id = m.id)
               AND NOT EXISTS (SELECT 1 FROM omnix_posts x WHERE x.image_media_id = m.id AND x.deleted_at IS NULL)`, [post.image_media_id]);
    }
    return { ok: true };
  }

  async function userPosts(viewerId, userId, { page, limit }) {
    checkId(userId, 'Utilisateur');
    const lim = limitOf(limit, 20, 50);
    const off = (pageOf(page) - 1) * lim;
    const rows = await queryPosts(viewerId,
      `p.author_id = $2 AND p.deleted_at IS NULL AND (p.visibility = 'public' OR p.author_id = $1) AND ${notBlocked('$1', 'p.author_id')}`,
      [userId, lim, off], 'ORDER BY p.created_at DESC, p.id DESC LIMIT $3 OFFSET $4');
    return shapePosts(rows, viewerId);
  }

  async function likedOrSaved(viewerId, table, { page, limit }) {
    const lim = limitOf(limit, 30, 50);
    const off = (pageOf(page) - 1) * lim;
    const rows = await queryPosts(viewerId,
      `p.deleted_at IS NULL AND EXISTS (SELECT 1 FROM ${table} t WHERE t.post_id = p.id AND t.account_id = $1) AND ${notBlocked('$1', 'p.author_id')}`,
      [lim, off], 'ORDER BY p.created_at DESC, p.id DESC LIMIT $2 OFFSET $3');
    return shapePosts(rows, viewerId);
  }

  async function setPostLike(uid, id, on) {
    checkId(id);
    await visiblePost(uid, id);
    if (on) await q('INSERT INTO omnix_post_likes (post_id, account_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, uid]);
    else await q('DELETE FROM omnix_post_likes WHERE post_id = $1 AND account_id = $2', [id, uid]);
    const { rows } = await q('SELECT count(*)::int AS n FROM omnix_post_likes WHERE post_id = $1', [id]);
    return { likeCount: rows[0].n, likedByMe: on };
  }

  async function setPostSave(uid, id, on) {
    checkId(id);
    await visiblePost(uid, id);
    if (on) await q('INSERT INTO omnix_post_saves (post_id, account_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, uid]);
    else await q('DELETE FROM omnix_post_saves WHERE post_id = $1 AND account_id = $2', [id, uid]);
    return { ok: true, savedByMe: on };
  }

  function shapeComment(r, authors) {
    return {
      id: r.id,
      author: authors.get(r.author_id) ?? null,
      content: r.content,
      createdAt: r.created_at,
      likeCount: Number(r.like_count) || 0,
      likedByMe: !!r.liked_by_me,
    };
  }

  async function listComments(viewerId, postId, { page, limit }) {
    checkId(postId);
    await visiblePost(viewerId, postId);
    const lim = limitOf(limit, 50, 100);
    const off = (pageOf(page) - 1) * lim;
    const { rows } = await q(
      `SELECT c.*,
         (SELECT count(*) FROM omnix_comment_likes l WHERE l.comment_id = c.id)::int AS like_count,
         EXISTS (SELECT 1 FROM omnix_comment_likes l WHERE l.comment_id = c.id AND l.account_id = $1) AS liked_by_me
       FROM omnix_comments c
       WHERE c.target_kind = 'post' AND c.target_id = $2 AND c.deleted_at IS NULL AND ${notBlocked('$1', 'c.author_id')}
       ORDER BY c.created_at ASC, c.id ASC LIMIT $3 OFFSET $4`,
      [viewerId ?? null, postId, lim, off]);
    const authors = await publicUsers(rows.map((r) => r.author_id), viewerId);
    return rows.map((r) => shapeComment(r, authors));
  }

  async function addComment(uid, postId, body = {}) {
    checkId(postId);
    const post = await visiblePost(uid, postId);
    if (!post.comments_enabled) throw new ApiError(403, 'Les commentaires sont désactivés pour cette publication');
    const content = textOf(body.content, MAX_COMMENT, 'Commentaire', { required: true });
    const id = newId('c');
    await q('INSERT INTO omnix_comments (id, target_kind, target_id, author_id, content) VALUES ($1, $2, $3, $4, $5)', [id, 'post', postId, uid, content]);
    const { rows } = await q(
      `SELECT c.*, 0 AS like_count, false AS liked_by_me FROM omnix_comments c WHERE c.id = $1`, [id]);
    const authors = await publicUsers([uid], uid);
    return shapeComment(rows[0], authors);
  }

  async function commentOwner(id) {
    checkId(id);
    const { rows } = await q(
      `SELECT c.id, c.author_id, c.target_id, c.target_kind, c.deleted_at FROM omnix_comments c WHERE c.id = $1`, [id]);
    const c = rows[0];
    if (!c || c.deleted_at) throw new ApiError(404, 'Commentaire introuvable');
    return c;
  }

  async function deleteComment(uid, id) {
    const c = await commentOwner(id);
    let allowed = c.author_id === uid;
    if (!allowed && c.target_kind === 'post') {
      const { rows } = await q('SELECT author_id FROM omnix_posts WHERE id = $1', [c.target_id]);
      allowed = rows[0]?.author_id === uid;
    }
    if (!allowed) throw new ApiError(403, 'Tu ne peux pas supprimer ce commentaire');
    await q('UPDATE omnix_comments SET deleted_at = now() WHERE id = $1', [id]);
    return { ok: true };
  }

  async function setCommentLike(uid, id, on) {
    const c = await commentOwner(id);
    if (c.target_kind === 'post') await visiblePost(uid, c.target_id);
    if (on) await q('INSERT INTO omnix_comment_likes (comment_id, account_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, uid]);
    else await q('DELETE FROM omnix_comment_likes WHERE comment_id = $1 AND account_id = $2', [id, uid]);
    return { ok: true, likedByMe: on };
  }

  async function report(uid, kind, id, body = {}) {
    if (!REPORT_KINDS.includes(kind)) throw new ApiError(404, 'Type de signalement inconnu');
    checkId(id);
    const reason = textOf(body.reason, MAX_REASON, 'Motif', { required: true });
    if (reason.length < 3) throw new ApiError(400, 'Motif : 3 caractères minimum');
    await q('INSERT INTO omnix_reports (id, reporter_id, kind, target_id, reason) VALUES ($1, $2, $3, $4, $5)', [newId('r'), uid, kind, id, reason]);
    return { ok: true };
  }

  async function setFollow(uid, userId, on) {
    checkId(userId, 'Utilisateur');
    if (userId === uid) throw new ApiError(400, 'Tu ne peux pas t’abonner à toi-même');
    const { rows } = await q('SELECT 1 FROM omnix_accounts WHERE id = $1', [userId]);
    if (!rows.length) throw new ApiError(404, 'Utilisateur introuvable');
    if (on) {
      const blocked = await q('SELECT 1 FROM omnix_blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)', [uid, userId]);
      if (blocked.rows.length) throw new ApiError(403, 'Abonnement impossible avec ce compte');
      await q('INSERT INTO omnix_follows (follower_id, followee_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [uid, userId]);
    } else {
      await q('DELETE FROM omnix_follows WHERE follower_id = $1 AND followee_id = $2', [uid, userId]);
    }
    return { ok: true, followedByMe: on };
  }

  async function setBlock(uid, userId, on) {
    checkId(userId, 'Utilisateur');
    if (userId === uid) throw new ApiError(400, 'Tu ne peux pas te bloquer toi-même');
    if (on) {
      const { rows } = await q('SELECT 1 FROM omnix_accounts WHERE id = $1', [userId]);
      if (!rows.length) throw new ApiError(404, 'Utilisateur introuvable');
      await q('INSERT INTO omnix_blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [uid, userId]);
      await q('DELETE FROM omnix_follows WHERE (follower_id = $1 AND followee_id = $2) OR (follower_id = $2 AND followee_id = $1)', [uid, userId]);
    } else {
      await q('DELETE FROM omnix_blocks WHERE blocker_id = $1 AND blocked_id = $2', [uid, userId]);
    }
    return { ok: true, blocked: on };
  }

  async function blockedUsers(uid) {
    const { rows } = await q('SELECT blocked_id FROM omnix_blocks WHERE blocker_id = $1 ORDER BY created_at DESC', [uid]);
    const users = await publicUsers(rows.map((r) => r.blocked_id), uid);
    return rows.map((r) => users.get(r.blocked_id)).filter(Boolean);
  }

  async function suggestions(uid) {
    const { rows } = await q(
      `SELECT a.id FROM omnix_accounts a
       WHERE a.id <> $1
         AND NOT EXISTS (SELECT 1 FROM omnix_follows f WHERE f.follower_id = $1 AND f.followee_id = a.id)
         AND ${notBlocked('$1', 'a.id')}
       ORDER BY a.created_at DESC LIMIT 20`, [uid]);
    const users = await publicUsers(rows.map((r) => r.id), uid);
    return rows.map((r) => users.get(r.id)).filter(Boolean);
  }

  async function searchUsers(uid, term) {
    const s = String(term || '').trim().slice(0, 64);
    if (!s) return { users: [] };
    const pattern = `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    const { rows } = await q(
      `SELECT a.id FROM omnix_accounts a
       WHERE a.id <> $1
         AND (a.username ILIKE $2 ESCAPE '\\' OR a.first_name ILIKE $2 ESCAPE '\\' OR a.last_name ILIKE $2 ESCAPE '\\'
              OR (COALESCE(a.first_name, '') || ' ' || COALESCE(a.last_name, '')) ILIKE $2 ESCAPE '\\')
         AND ${notBlocked('$1', 'a.id')}
       ORDER BY a.username NULLS LAST, a.id LIMIT 20`, [uid ?? null, pattern]);
    const users = await publicUsers(rows.map((r) => r.id), uid);
    return { users: rows.map((r) => users.get(r.id)).filter(Boolean) };
  }

  return {
    feed, createPost, getPost, deletePost, userPosts, likedOrSaved, setPostLike, setPostSave,
    listComments, addComment, deleteComment, setCommentLike, report,
    setFollow, setBlock, blockedUsers, suggestions, searchUsers,
  };
}

// --- Routeur HTTP (server/router.mjs, quand OMNIX_AUTH=local) ---
export const SOCIAL_PATH = /^\/(omnix|api)\/(feed(\/|$)|posts(\/|$)|comments\/|report\/|search\/|users\/(suggestions$|me\/blocked$|[A-Za-z0-9_-]+\/(follow|block)$))/;

let defaultService = null;
async function getSocialService() {
  if (!defaultService) {
    const { getAccountsService } = await import('./accounts.mjs');
    const accounts = await getAccountsService();
    defaultService = createSocialService(accounts.db, accounts);
  }
  return defaultService;
}

function requireUid(ctx) {
  if (ctx.uid) return;
  if (ctx.identityError) throw new ApiError(503, 'Service de comptes momentanément indisponible');
  throw new ApiError(401, 'Authentification requise');
}

async function jsonBody(ctx) {
  if (!String(ctx.contentType || '').includes('application/json')) return {};
  try { return JSON.parse(await ctx.text()); } catch { throw new ApiError(400, 'JSON invalide'); }
}

/** Corps d'une publication : multipart (app web) ou JSON (texte seul). */
async function postBody(ctx) {
  if (String(ctx.contentType || '').includes('multipart/form-data')) return parseMultipart(await ctx.raw(), ctx.contentType);
  return { fields: await jsonBody(ctx), file: null, files: [] };
}

export async function socialRoute(method, path, ctx, service) {
  const svc = service ?? await getSocialService();
  const sub = path.replace(/^\/(omnix|api)/, '').replace(/\/+$/, '');
  const query = ctx.query ?? {};
  const viewer = ctx.uid ?? null;
  let m;

  if (sub === '/feed' && method === 'GET') return svc.feed({ viewerId: viewer, cursor: query.cursor, limit: query.limit });

  if (sub === '/posts' && method === 'POST') { requireUid(ctx); return svc.createPost(ctx.uid, await postBody(ctx)); }
  if (sub === '/posts/saved' && method === 'GET') { requireUid(ctx); return svc.likedOrSaved(ctx.uid, 'omnix_post_saves', query); }
  if (sub === '/posts/liked' && method === 'GET') { requireUid(ctx); return svc.likedOrSaved(ctx.uid, 'omnix_post_likes', query); }

  if ((m = sub.match(/^\/posts\/user\/([A-Za-z0-9_-]{1,80})$/)) && method === 'GET') return svc.userPosts(viewer, m[1], query);

  if ((m = sub.match(/^\/posts\/([A-Za-z0-9_-]{1,80})$/))) {
    if (method === 'GET') return svc.getPost(viewer, m[1]);
    if (method === 'DELETE') { requireUid(ctx); return svc.deletePost(ctx.uid, m[1]); }
  }
  if ((m = sub.match(/^\/posts\/([A-Za-z0-9_-]{1,80})\/likes$/)) && (method === 'POST' || method === 'DELETE')) {
    requireUid(ctx); return svc.setPostLike(ctx.uid, m[1], method === 'POST');
  }
  if ((m = sub.match(/^\/posts\/([A-Za-z0-9_-]{1,80})\/save$/)) && (method === 'POST' || method === 'DELETE')) {
    requireUid(ctx); return svc.setPostSave(ctx.uid, m[1], method === 'POST');
  }
  if ((m = sub.match(/^\/posts\/([A-Za-z0-9_-]{1,80})\/comments$/))) {
    if (method === 'GET') return svc.listComments(viewer, m[1], query);
    if (method === 'POST') { requireUid(ctx); return svc.addComment(ctx.uid, m[1], await jsonBody(ctx)); }
  }

  if ((m = sub.match(/^\/comments\/([A-Za-z0-9_-]{1,80})$/)) && method === 'DELETE') { requireUid(ctx); return svc.deleteComment(ctx.uid, m[1]); }
  if ((m = sub.match(/^\/comments\/([A-Za-z0-9_-]{1,80})\/like$/)) && (method === 'POST' || method === 'DELETE')) {
    requireUid(ctx); return svc.setCommentLike(ctx.uid, m[1], method === 'POST');
  }
  if ((m = sub.match(/^\/comments\/([A-Za-z0-9_-]{1,80})\/report$/)) && method === 'POST') {
    requireUid(ctx); return svc.report(ctx.uid, 'comment', m[1], await jsonBody(ctx));
  }
  if ((m = sub.match(/^\/report\/([a-z]+)\/([A-Za-z0-9_-]{1,80})$/)) && method === 'POST') {
    requireUid(ctx); return svc.report(ctx.uid, m[1], m[2], await jsonBody(ctx));
  }

  if (sub === '/search/users' && method === 'GET') return svc.searchUsers(viewer, query.q);
  if (sub === '/users/suggestions' && method === 'GET') { requireUid(ctx); return svc.suggestions(ctx.uid); }
  if (sub === '/users/me/blocked' && method === 'GET') { requireUid(ctx); return svc.blockedUsers(ctx.uid); }
  if ((m = sub.match(/^\/users\/([A-Za-z0-9_-]{1,80})\/follow$/)) && (method === 'POST' || method === 'DELETE')) {
    requireUid(ctx); return svc.setFollow(ctx.uid, m[1], method === 'POST');
  }
  if ((m = sub.match(/^\/users\/([A-Za-z0-9_-]{1,80})\/block$/)) && (method === 'POST' || method === 'DELETE')) {
    requireUid(ctx); return svc.setBlock(ctx.uid, m[1], method === 'POST');
  }

  throw new ApiError(404, 'Route introuvable');
}
