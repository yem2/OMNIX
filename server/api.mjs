// OMNIX — API auto-hébergée (messagerie + super-admin).
//
// Pourquoi : le frontend proxie /api/* vers unie.space (next.config.mjs), mais
// unie.space ne gère pas la création de conversation (erreur « Cannot POST
// /api/messages/conversations »). On intercepte /api/messages/* et /api/admin/*
// et on les sert ici, avec une vraie base de données.
//
// Base de données :
//   - Si DATABASE_URL est défini -> Postgres (node-postgres / pg).
//   - Sinon -> stockage en mémoire (démo, perte au redémarrage).
//
// Lancement :
//   npm i pg
//   node server/api.mjs            # écoute sur :4000
//   PORT=4000 DATABASE_URL=postgres://... node server/api.mjs
// Côté OMNIX (next.config.mjs) : OMNIX_API_URL=http://localhost:4000
//
// Auth : le frontend envoie l'identité via les en-têtes X-User-Id / X-User-Name /
// X-User-Avatar (dérivés du token unie.space côté client). Le serveur n'a pas
// besoin de vérifier le JWT : il fait confiance au proxy Next (même origine).

import http from 'node:http';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.PORT || 4000);
const ADMIN_IDS = (process.env.ADMIN_USER_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);

class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }

/* ----------------------------- Stockage ----------------------------------- */

class MemoryStore {
  constructor() {
    this.users = new Map();
    this.convs = new Map();
    this.broadcasts = [];
    this.settings = { maintenance: false, signupOpen: true, broadcastBanner: true };
  }
  upsertUser(u) {
    if (!u || !u.id) return null;
    const ex = this.users.get(u.id) || {};
    const merged = {
      id: u.id,
      username: u.username ?? ex.username ?? null,
      first_name: u.firstName ?? u.first_name ?? ex.first_name ?? null,
      last_name: u.lastName ?? u.last_name ?? ex.last_name ?? null,
      avatar_url: u.avatarUrl ?? u.avatar_url ?? ex.avatar_url ?? null,
    };
    this.users.set(u.id, merged);
    return merged;
  }
  userView(id) {
    const u = this.users.get(id) || { id };
    return { id: u.id, username: u.username ?? undefined, firstName: u.first_name ?? undefined, lastName: u.last_name ?? undefined, avatarUrl: u.avatar_url ?? undefined };
  }
  createConversation({ creatorId, memberIds = [], members = [], name, isGroup }) {
    const ids = Array.from(new Set([creatorId, ...memberIds]));
    const id = randomUUID();
    const conv = {
      id, is_group: !!isGroup, name: name || null, photo_url: null, status: 'active',
      ephemeral_seconds: 0, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      participants: new Map(), messages: [],
    };
    for (const uid of ids) conv.participants.set(uid, { pinned: false, archived: false, left: false, last_read_at: null });
    this.convs.set(id, conv);
    this.upsertUser({ id: creatorId, ...(members.find((m) => m.id === creatorId) || {}) });
    for (const m of members) this.upsertUser(m);
    return id;
  }
  buildView(uid, c) {
    const participants = [...c.participants.entries()].filter(([, p]) => !p.left).map(([id]) => this.userView(id));
    const otherUser = c.is_group ? null : (participants.find((u) => u.id !== uid) || null);
    const msgs = c.messages.filter((m) => !m.deleted);
    const last = msgs[msgs.length - 1] || null;
    const me = c.participants.get(uid);
    const unread = last ? msgs.filter((m) => m.sender_id !== uid && (!me?.last_read_at || new Date(m.created_at) > new Date(me.last_read_at))).length : 0;
    return {
      id: c.id, isGroup: c.is_group, name: c.name, photoUrl: c.photo_url, participants,
      otherUser, pinned: me?.pinned || false,
      lastMessage: last ? { content: last.content || '', senderId: last.sender_id, createdAt: last.created_at, attachmentMime: last.attachment_mime || null } : null,
      unreadCount: unread, updatedAt: c.updated_at,
    };
  }
  listConversations(uid, { archived = false } = {}) {
    const out = [];
    for (const c of this.convs.values()) {
      const p = c.participants.get(uid);
      if (!p || p.left) continue;
      if (!!p.archived !== archived) continue;
      out.push(this.buildView(uid, c));
    }
    out.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    return out;
  }
  getConversation(uid, cid) {
    const c = this.convs.get(cid);
    if (!c) return null;
    const p = c.participants.get(uid);
    if (!p || p.left) return null;
    const messages = c.messages.filter((m) => !m.deleted).map((m) => ({
      id: m.id, content: m.content, senderId: m.sender_id, sender: this.userView(m.sender_id),
      createdAt: m.created_at, attachmentUrl: m.attachment_url, attachmentMime: m.attachment_mime, replyToId: m.reply_to_id,
    }));
    return { conversation: this.buildView(uid, c), messages };
  }
  sendMessage(uid, cid, { content, replyToId, attachmentUrl, attachmentMime }) {
    const c = this.convs.get(cid);
    if (!c) return null;
    const m = {
      id: randomUUID(), conversation_id: cid, sender_id: uid, content: content || null,
      attachment_url: attachmentUrl || null, attachment_mime: attachmentMime || null,
      reply_to_id: replyToId || null, created_at: new Date().toISOString(), deleted: false,
    };
    c.messages.push(m); c.updated_at = m.created_at;
    return m;
  }
  markRead(uid, cid) { const c = this.convs.get(cid); const p = c?.participants.get(uid); if (p) p.last_read_at = new Date().toISOString(); }
  markUnread(uid, cid) { const c = this.convs.get(cid); const p = c?.participants.get(uid); if (p) p.last_read_at = null; }
  setPin(uid, cid, v) { const c = this.convs.get(cid); const p = c?.participants.get(uid); if (p) p.pinned = v; }
  setArchive(uid, cid, v) { const c = this.convs.get(cid); const p = c?.participants.get(uid); if (p) p.archived = v; }
  setEphemeral(cid, s) { const c = this.convs.get(cid); if (c) c.ephemeral_seconds = s; }
  renameGroup(cid, name) { const c = this.convs.get(cid); if (c) c.name = name; }
  leaveGroup(uid, cid) { const c = this.convs.get(cid); const p = c?.participants.get(uid); if (p) p.left = true; }
  unreadCount(uid) {
    let n = 0;
    for (const c of this.convs.values()) {
      const p = c.participants.get(uid);
      if (!p || p.left || p.archived) continue;
      const r = p.last_read_at ? new Date(p.last_read_at) : null;
      for (const m of c.messages) { if (m.deleted || m.sender_id === uid) continue; if (!r || new Date(m.created_at) > r) n++; }
    }
    return n;
  }
  listUsers() {
    return [...this.users.values()].map((u) => ({
      id: u.id, username: u.username, firstName: u.first_name, lastName: u.last_name, avatarUrl: u.avatar_url,
      conversations: [...this.convs.values()].filter((c) => c.participants.has(u.id)).length,
    }));
  }
  stats() {
    return {
      users: this.users.size, conversations: this.convs.size,
      messages: [...this.convs.values()].reduce((a, c) => a + c.messages.length, 0),
      broadcasts: this.broadcasts.length,
    };
  }
  listBroadcasts() { return [...this.broadcasts].reverse(); }
  createBroadcast({ title, body, authorId }) {
    const id = randomUUID();
    this.broadcasts.push({ id, title: title || '', body: body || '', authorId, createdAt: new Date().toISOString() });
    return id;
  }
  getSettings() { return this.settings; }
  setSettings(patch) { this.settings = { ...this.settings, ...(patch || {}) }; return this.settings; }
}

class PgStore {
  static async create() {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL?.includes('sslmode=require') || process.env.PGSSLMODE === 'require' ? { rejectUnauthorized: false } : undefined });
    const s = new PgStore(pool);
    await s.migrate();
    return s;
  }
  constructor(pool) { this.pool = pool; }
  async migrate() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS omnix_users (id TEXT PRIMARY KEY, username TEXT, first_name TEXT, last_name TEXT, avatar_url TEXT, created_at TIMESTAMPTZ DEFAULT now());
      CREATE TABLE IF NOT EXISTS conversations (id TEXT PRIMARY KEY, is_group BOOLEAN DEFAULT false, name TEXT, photo_url TEXT, status TEXT DEFAULT 'active', ephemeral_seconds INT DEFAULT 0, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
      CREATE TABLE IF NOT EXISTS conversation_participants (conversation_id TEXT REFERENCES conversations(id) ON DELETE CASCADE, user_id TEXT, pinned BOOLEAN DEFAULT false, archived BOOLEAN DEFAULT false, left BOOLEAN DEFAULT false, last_read_at TIMESTAMPTZ, PRIMARY KEY(conversation_id, user_id));
      CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, conversation_id TEXT REFERENCES conversations(id) ON DELETE CASCADE, sender_id TEXT, content TEXT, attachment_url TEXT, attachment_mime TEXT, reply_to_id TEXT, created_at TIMESTAMPTZ DEFAULT now(), deleted BOOLEAN DEFAULT false);
      CREATE TABLE IF NOT EXISTS broadcasts (id TEXT PRIMARY KEY, title TEXT, body TEXT, author_id TEXT, created_at TIMESTAMPTZ DEFAULT now());
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value JSONB);
      CREATE INDEX IF NOT EXISTS messages_conv_idx ON messages(conversation_id, created_at);
    `);
  }
  async upsertUser(u) {
    if (!u || !u.id) return null;
    await this.pool.query(
      `INSERT INTO omnix_users (id, username, first_name, last_name, avatar_url) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (id) DO UPDATE SET username=COALESCE(EXCLUDED.username, omnix_users.username), first_name=COALESCE(EXCLUDED.first_name, omnix_users.first_name), last_name=COALESCE(EXCLUDED.last_name, omnix_users.last_name), avatar_url=COALESCE(EXCLUDED.avatar_url, omnix_users.avatar_url)`,
      [u.id, u.username ?? null, u.firstName ?? u.first_name ?? null, u.lastName ?? u.last_name ?? null, u.avatarUrl ?? u.avatar_url ?? null]
    );
    return u.id;
  }
  userView(id) { return { id }; }
  async createConversation({ creatorId, memberIds = [], members = [], name, isGroup }) {
    const ids = Array.from(new Set([creatorId, ...memberIds]));
    const id = randomUUID();
    await this.pool.query('INSERT INTO conversations (id, is_group, name) VALUES ($1,$2,$3)', [id, !!isGroup, name || null]);
    for (const uid of ids) await this.pool.query('INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [id, uid]);
    await this.upsertUser({ id: creatorId, ...(members.find((m) => m.id === creatorId) || {}) });
    for (const m of members) await this.upsertUser(m);
    return id;
  }
  async buildView(uid, c) {
    const { rows: pr } = await this.pool.query('SELECT user_id, pinned, archived, left, last_read_at FROM conversation_participants WHERE conversation_id=$1', [c.id]);
    const parts = pr.filter((p) => !p.left);
    const participants = parts.map((p) => ({ id: p.user_id }));
    const otherUser = c.is_group ? null : (participants.find((u) => u.id !== uid) || null);
    const { rows: mr } = await this.pool.query('SELECT id, sender_id, content, attachment_mime, created_at, reply_to_id FROM messages WHERE conversation_id=$1 AND deleted=false ORDER BY created_at ASC', [c.id]);
    const msgs = mr;
    const last = msgs[msgs.length - 1] || null;
    const me = pr.find((p) => p.user_id === uid);
    const unread = last ? msgs.filter((m) => m.sender_id !== uid && (!me?.last_read_at || new Date(m.created_at) > new Date(me.last_read_at))).length : 0;
    return {
      id: c.id, isGroup: c.is_group, name: c.name, photoUrl: c.photo_url, participants, otherUser,
      pinned: me?.pinned || false,
      lastMessage: last ? { content: last.content || '', senderId: last.sender_id, createdAt: last.created_at, attachmentMime: last.attachment_mime || null } : null,
      unreadCount: unread, updatedAt: c.updated_at,
    };
  }
  async listConversations(uid, { archived = false } = {}) {
    const { rows } = await this.pool.query(
      `SELECT c.* FROM conversations c JOIN conversation_participants cp ON cp.conversation_id=c.id WHERE cp.user_id=$1 AND cp.left=false AND cp.archived=$2 ORDER BY c.updated_at DESC`,
      [uid, archived]
    );
    const out = [];
    for (const c of rows) out.push(await this.buildView(uid, c));
    return out;
  }
  async getConversation(uid, cid) {
    const { rows } = await this.pool.query('SELECT c.* FROM conversations c JOIN conversation_participants cp ON cp.conversation_id=c.id WHERE c.id=$1 AND cp.user_id=$2 AND cp.left=false', [cid, uid]);
    if (!rows[0]) return null;
    const c = rows[0];
    const { rows: mr } = await this.pool.query('SELECT id, sender_id, content, attachment_url, attachment_mime, created_at, reply_to_id FROM messages WHERE conversation_id=$1 AND deleted=false ORDER BY created_at ASC', [cid]);
    const messages = mr.map((m) => ({ id: m.id, content: m.content, senderId: m.sender_id, createdAt: m.created_at, attachmentUrl: m.attachment_url, attachmentMime: m.attachment_mime, replyToId: m.reply_to_id }));
    return { conversation: await this.buildView(uid, c), messages };
  }
  async sendMessage(uid, cid, { content, replyToId, attachmentUrl, attachmentMime }) {
    const id = randomUUID();
    await this.pool.query(
      'INSERT INTO messages (id, conversation_id, sender_id, content, attachment_url, attachment_mime, reply_to_id) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [id, cid, uid, content || null, attachmentUrl || null, attachmentMime || null, replyToId || null]
    );
    await this.pool.query('UPDATE conversations SET updated_at=now() WHERE id=$1', [cid]);
    return { id };
  }
  async markRead(uid, cid) { await this.pool.query('UPDATE conversation_participants SET last_read_at=now() WHERE conversation_id=$1 AND user_id=$2', [cid, uid]); }
  async markUnread(uid, cid) { await this.pool.query('UPDATE conversation_participants SET last_read_at=NULL WHERE conversation_id=$1 AND user_id=$2', [cid, uid]); }
  async setPin(uid, cid, v) { await this.pool.query('UPDATE conversation_participants SET pinned=$3 WHERE conversation_id=$1 AND user_id=$2', [cid, uid, v]); }
  async setArchive(uid, cid, v) { await this.pool.query('UPDATE conversation_participants SET archived=$3 WHERE conversation_id=$1 AND user_id=$2', [cid, uid, v]); }
  async setEphemeral(cid, s) { await this.pool.query('UPDATE conversations SET ephemeral_seconds=$2 WHERE id=$1', [cid, s]); }
  async renameGroup(cid, name) { await this.pool.query('UPDATE conversations SET name=$2 WHERE id=$1', [cid, name]); }
  async leaveGroup(uid, cid) { await this.pool.query('UPDATE conversation_participants SET left=true WHERE conversation_id=$1 AND user_id=$2', [cid, uid]); }
  async unreadCount(uid) {
    const { rows } = await this.pool.query(
      `SELECT c.id, m.created_at, cp.last_read_at FROM conversations c
       JOIN conversation_participants cp ON cp.conversation_id=c.id
       JOIN messages m ON m.conversation_id=c.id AND m.deleted=false AND m.sender_id<>$1
       WHERE cp.user_id=$1 AND cp.left=false AND cp.archived=false`,
      [uid]
    );
    let n = 0;
    for (const r of rows) if (!r.last_read_at || new Date(r.created_at) > new Date(r.last_read_at)) n++;
    return n;
  }
  async listUsers() {
    const { rows } = await this.pool.query(
      `SELECT u.id, u.username, u.first_name, u.last_name, u.avatar_url,
              (SELECT COUNT(*) FROM conversation_participants cp WHERE cp.user_id=u.id) AS conversations
       FROM omnix_users u ORDER BY u.created_at DESC`
    );
    return rows.map((r) => ({ id: r.id, username: r.username, firstName: r.first_name, lastName: r.last_name, avatarUrl: r.avatar_url, conversations: Number(r.conversations) || 0 }));
  }
  async stats() {
    const u = await this.pool.query('SELECT COUNT(*) AS n FROM omnix_users');
    const c = await this.pool.query('SELECT COUNT(*) AS n FROM conversations');
    const m = await this.pool.query('SELECT COUNT(*) AS n FROM messages');
    const b = await this.pool.query('SELECT COUNT(*) AS n FROM broadcasts');
    return { users: Number(u.rows[0].n), conversations: Number(c.rows[0].n), messages: Number(m.rows[0].n), broadcasts: Number(b.rows[0].n) };
  }
  async listBroadcasts() { const { rows } = await this.pool.query('SELECT * FROM broadcasts ORDER BY created_at DESC'); return rows; }
  async createBroadcast({ title, body, authorId }) {
    const id = randomUUID();
    await this.pool.query('INSERT INTO broadcasts (id, title, body, author_id) VALUES ($1,$2,$3,$4)', [id, title || '', body || '', authorId]);
    return id;
  }
  async getSettings() {
    const { rows } = await this.pool.query("SELECT value FROM settings WHERE key='platform'");
    return rows[0]?.value || { maintenance: false, signupOpen: true, broadcastBanner: true };
  }
  async setSettings(patch) {
    const cur = await this.getSettings();
    const next = { ...cur, ...(patch || {}) };
    await this.pool.query("INSERT INTO settings (key, value) VALUES ('platform', $1) ON CONFLICT (key) DO UPDATE SET value=$1", [JSON.stringify(next)]);
    return next;
  }
}

let store;
try {
  if (process.env.DATABASE_URL) {
    store = await PgStore.create();
    console.log('[omnix-api] Stockage : Postgres');
  } else {
    store = new MemoryStore();
    console.log('[omnix-api] Stockage : mémoire (aucun DATABASE_URL défini)');
  }
} catch (e) {
  console.error('[omnix-api] Fallback mémoire :', e.message);
  store = new MemoryStore();
}

/* ----------------------------- Helpers ------------------------------------ */

function send(res, status, body) {
  const data = JSON.stringify(body ?? null);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(data);
}
function readRaw(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function json(req) {
  const buf = await readRaw(req);
  if (!buf.length) return {};
  try { return JSON.parse(buf.toString('utf8')); } catch { throw new ApiError(400, 'JSON invalide'); }
}
function parseMultipart(buf, contentType) {
  const m = contentType?.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!m) return { fields: {}, file: null };
  const b = '--' + (m[1] || m[2]).trim();
  const bbuf = Buffer.from(b);
  const parts = [];
  let start = buf.indexOf(bbuf);
  if (start < 0) return { fields: {}, file: null };
  start += bbuf.length;
  while (true) {
    const end = buf.indexOf(bbuf, start);
    if (end < 0) break;
    let p = buf.slice(start, end);
    if (p[0] === 0x0d && p[1] === 0x0a) p = p.slice(2);
    if (p[p.length - 2] === 0x0d && p[p.length - 1] === 0x0a) p = p.slice(0, p.length - 2);
    if (p.length) parts.push(p);
    start = end + bbuf.length;
  }
  let file = null; const fields = {};
  for (const part of parts) {
    const he = part.indexOf('\r\n\r\n'); if (he < 0) continue;
    const header = part.slice(0, he).toString('utf8');
    const body = part.slice(he + 4);
    const nameM = header.match(/name="([^"]+)"/i);
    const fileM = header.match(/filename="([^"]*)"/i);
    const ctM = header.match(/Content-Type:\s*([^\r\n]+)/i);
    if (!nameM) continue;
    if (fileM && fileM[1]) file = { name: fileM[1], mime: ctM ? ctM[1].trim() : 'application/octet-stream', buffer: body };
    else fields[nameM[1]] = body.toString('utf8');
  }
  return { fields, file };
}

/* ----------------------------- Routing ------------------------------------ */

async function messagesRoute(method, path, uid, req) {
  if (!uid) throw new ApiError(401, 'Authentification requise (X-User-Id manquant)');
  const name = req.headers['x-user-name']; const avatar = req.headers['x-user-avatar'];
  if (name || avatar) store.upsertUser({ id: uid, firstName: name, avatarUrl: avatar });

  const sub = path.slice('/api/messages'.length).replace(/\/+$/, '');
  if (sub === '/conversations') {
    if (method === 'GET') return await store.listConversations(uid);
    if (method === 'POST') {
      const { memberIds = [], members = [], name, isGroup } = await json(req);
      const cid = await store.createConversation({ creatorId: uid, memberIds, members, name, isGroup });
      return { id: cid };
    }
  }
  if (sub === '/conversations/archived') { if (method === 'GET') return await store.listConversations(uid, { archived: true }); }
  if (sub === '/conversations/group') {
    if (method === 'POST') {
      const { name, memberIds = [], members = [] } = await json(req);
      const cid = await store.createConversation({ creatorId: uid, memberIds, members, name, isGroup: true });
      return { id: cid };
    }
  }
  if (sub === '/unread-count') { if (method === 'GET') return { count: await store.unreadCount(uid) }; }
  if (sub === '/requests') { if (method === 'GET') return []; }

  const m = sub.match(/^\/conversations\/([^/]+)(\/.*)?$/);
  if (m) {
    const cid = m[1]; const rest = m[2] || '';
    if (rest === '') {
      if (method === 'GET') { const r = await store.getConversation(uid, cid); if (!r) throw new ApiError(404, 'Conversation introuvable'); return r; }
      if (method === 'POST') {
        const b = await json(req);
        if (b.content === undefined && b.replyToId === undefined && b.attachmentUrl === undefined) throw new ApiError(400, 'Contenu requis');
        const msg = await store.sendMessage(uid, cid, { content: b.content, replyToId: b.replyToId });
        return msg;
      }
    }
    if (rest === '/attachment') {
      if (method === 'POST') {
        const buf = await readRaw(req);
        const { fields, file } = parseMultipart(buf, req.headers['content-type']);
        if (!file) throw new ApiError(400, 'Fichier requis');
        const dataUrl = `data:${file.mime};base64,${file.buffer.toString('base64')}`;
        const msg = await store.sendMessage(uid, cid, { attachmentUrl: dataUrl, attachmentMime: file.mime, content: fields.content || '' });
        return msg;
      }
    }
    if (rest === '/read' && method === 'POST') { await store.markRead(uid, cid); return { ok: true }; }
    if (rest === '/unread' && method === 'POST') { await store.markUnread(uid, cid); return { ok: true }; }
    if (rest === '/pin' && method === 'POST') { await store.setPin(uid, cid, true); return { ok: true }; }
    if (rest === '/pin' && method === 'DELETE') { await store.setPin(uid, cid, false); return { ok: true }; }
    if (rest === '/archive' && method === 'POST') { await store.setArchive(uid, cid, true); return { ok: true }; }
    if (rest === '/archive' && method === 'DELETE') { await store.setArchive(uid, cid, false); return { ok: true }; }
    if ((rest === '/request/accept' || rest === '/request/decline') && method === 'POST') { return { ok: true }; }
    if (rest === '/ephemeral' && method === 'PUT') { const b = await json(req); await store.setEphemeral(cid, Number(b.seconds) || 0); return { ok: true }; }
    if (rest === '/group/name' && method === 'PATCH') { const b = await json(req); await store.renameGroup(cid, b.name); return { ok: true }; }
    if (rest === '/group/leave' && method === 'POST') { await store.leaveGroup(uid, cid); return { ok: true }; }
  }
  throw new ApiError(404, `Endpoint messages non pris en charge : ${method} ${path}`);
}

async function adminRoute(method, path, uid, req) {
  if (ADMIN_IDS.length && !ADMIN_IDS.includes(uid)) throw new ApiError(403, 'Accès super-admin refusé');
  const sub = (path.slice('/api/admin'.length).replace(/\/+$/, '') || '/');
  if (sub === '/stats' && method === 'GET') return await store.stats();
  if (sub === '/users' && method === 'GET') return await store.listUsers();
  if (sub === '/broadcasts') {
    if (method === 'GET') return await store.listBroadcasts();
    if (method === 'POST') { const b = await json(req); const id = await store.createBroadcast({ title: b.title, body: b.body, authorId: uid }); return { id }; }
  }
  if (sub === '/settings') {
    if (method === 'GET') return await store.getSettings();
    if (method === 'PUT') { const b = await json(req); return await store.setSettings(b); }
  }
  throw new ApiError(404, `Admin : ${method} ${path}`);
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname.replace(/\/+$/, '');
  const method = req.method.toUpperCase();
  const uid = req.headers['x-user-id'];
  try {
    if (path === '/api/health') return send(res, 200, { ok: true, store: store.constructor.name });
    if (path.startsWith('/api/admin')) return send(res, 200, await adminRoute(method, path, uid, req));
    if (path.startsWith('/api/messages')) return send(res, 200, await messagesRoute(method, path, uid, req));
    throw new ApiError(404, 'Introuvable');
  } catch (e) {
    if (!(e instanceof ApiError)) { console.error(e); e = new ApiError(500, 'Erreur serveur'); }
    send(res, e.status, { error: e.message });
  }
});

server.listen(PORT, () => console.log(`[omnix-api] OMNIX API en écoute sur :${PORT} (admin: ${ADMIN_IDS.length ? ADMIN_IDS.join(',') : 'mode démo'})`));
