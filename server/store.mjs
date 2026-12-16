// OMNIX — couche de stockage partagée (messagerie + super-admin).
// Utilisée à la fois par le serveur autonome (server/api.mjs) et par les
// route handlers Next (src/app/api/messages, src/app/api/admin) sur Vercel.
//
// Base de données :
//   - DATABASE_URL défini  -> Postgres (pg)
//   - sinon                -> mémoire (démo ; perdue au redémarrage / à froid)

export class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }

function ymd(d) { const x = new Date(d); return `${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }

// --- Santé des chaînes : sonde une URL de flux et renvoie ok/erreur ---
async function probeUrl(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    let res = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: ctrl.signal, headers: { 'user-agent': 'OMNIX-Health/1.0' } });
    if (res.status < 400) return { ok: true, status: res.status };
    res = await fetch(url, { method: 'GET', redirect: 'follow', signal: ctrl.signal, headers: { 'user-agent': 'OMNIX-Health/1.0', range: 'bytes=0-0' } });
    if (res.status < 400) return { ok: true, status: res.status };
    return { ok: false, status: res.status, error: `HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? 'Délai de réponse dépassé' : (e.message || 'Erreur réseau') };
  } finally {
    clearTimeout(timer);
  }
}

async function evaluateChannelHealth(ch) {
  const urls = [ch.original_url, ch.french_url].filter(Boolean);
  if (!urls.length) return { status: 'unavailable', last_error: 'Aucune URL configurée', checked_at: new Date().toISOString() };
  const results = [];
  for (const u of urls) results.push(await probeUrl(u));
  const ok = results.find((r) => r.ok);
  if (ok) {
    const bad = results.filter((r) => !r.ok);
    return { status: 'working', last_error: bad.length ? `Attention : ${bad.map((b) => b.error).join(' ; ')}` : null, checked_at: new Date().toISOString() };
  }
  return { status: 'broken', last_error: results.map((r) => r.error).join(' ; ') || 'Erreur inconnue', checked_at: new Date().toISOString() };
}

class MemoryStore {
  constructor() {
    this.users = new Map();
    this.convs = new Map();
    this.broadcasts = [];
    this.channels = new Map();
    this.channelRequests = new Map();
    this.settings = { maintenance: false, signupOpen: true, broadcastBanner: true };
  }
  upsertUser(u) {
    if (!u || !u.id) return null;
    const ADMIN_IDS = (process.env.ADMIN_USER_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const ex = this.users.get(u.id) || {};
    const merged = {
      id: u.id,
      username: u.username ?? ex.username ?? null,
      first_name: u.firstName ?? u.first_name ?? ex.first_name ?? null,
      last_name: u.lastName ?? u.last_name ?? ex.last_name ?? null,
      avatar_url: u.avatarUrl ?? u.avatar_url ?? ex.avatar_url ?? null,
      role: u.role ?? ex.role ?? (ADMIN_IDS.includes(String(u.id)) ? 'superadmin' : 'client'),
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
      id: u.id, username: u.username, firstName: u.first_name, lastName: u.last_name, avatarUrl: u.avatar_url, role: u.role || 'client',
      conversations: [...this.convs.values()].filter((c) => c.participants.has(u.id)).length,
    }));
  }
  stats() {
    const all = [...this.users.values()];
    const admins = all.filter((u) => u.role === 'superadmin').length;
    return {
      users: all.length, clients: all.length - admins, admins,
      conversations: this.convs.size,
      messages: [...this.convs.values()].reduce((a, c) => a + c.messages.length, 0),
      broadcasts: this.broadcasts.length,
    };
  }
  recentActivity(limit = 20) {
    const out = [];
    for (const c of this.convs.values()) {
      for (const m of c.messages) {
        if (!m.deleted && m.content) out.push({ id: m.id, conversation_id: c.id, sender_id: m.sender_id, content: m.content, created_at: m.created_at, is_group: c.is_group, conv_name: c.name, first_name: null, last_name: null, username: null });
      }
    }
    out.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return out.slice(0, limit);
  }
  listBroadcasts() { return [...this.broadcasts].reverse(); }
  metrics(days = 14) {
    const now = new Date(); const labels = []; const mMap = {}; const cMap = {};
    for (let i = days - 1; i >= 0; i--) { const d = new Date(now); d.setDate(d.getDate() - i); const k = ymd(d); labels.push(k); mMap[k] = 0; cMap[k] = 0; }
    for (const c of this.convs.values()) { const k = ymd(c.created_at); if (k in cMap) cMap[k]++; }
    for (const c of this.convs.values()) for (const m of c.messages) { const k = ymd(m.created_at); if (k in mMap) mMap[k]++; }
    return { labels, messages: labels.map((k) => mMap[k]), conversations: labels.map((k) => cMap[k]) };
  }
  createBroadcast({ title, body, authorId }) {
    const id = randomUUID();
    this.broadcasts.push({ id, title: title || '', body: body || '', authorId, createdAt: new Date().toISOString() });
    return id;
  }
  getSettings() { return this.settings; }
  setSettings(patch) { this.settings = { ...this.settings, ...(patch || {}) }; return this.settings; }

  // --- Chaînes (catalogue + versions originale / française + santé) ---
  listChannels() { return [...this.channels.values()]; }
  createChannel({ name, category, originalUrl, frenchUrl, status }) {
    const id = randomUUID();
    this.channels.set(id, { id, name: name || '', category: category || null, original_url: originalUrl || null, french_url: frenchUrl || null, has_original: !!originalUrl, has_french: !!frenchUrl, status: status || 'unknown', last_error: null, checked_at: null, created_at: new Date().toISOString() });
    return id;
  }
  updateChannel(id, patch) {
    const c = this.channels.get(id); if (!c) throw new ApiError(404, 'Chaîne introuvable');
    if (patch.name !== undefined) c.name = patch.name;
    if (patch.category !== undefined) c.category = patch.category;
    if (patch.originalUrl !== undefined) { c.original_url = patch.originalUrl || null; c.has_original = !!patch.originalUrl; }
    if (patch.frenchUrl !== undefined) { c.french_url = patch.frenchUrl || null; c.has_french = !!patch.frenchUrl; }
    if (patch.status !== undefined) c.status = patch.status;
    if (patch.last_error !== undefined) c.last_error = patch.last_error;
    if (patch.checked_at !== undefined) c.checked_at = patch.checked_at;
    return c;
  }
  async checkChannel(id) {
    const c = this.channels.get(id); if (!c) throw new ApiError(404, 'Chaîne introuvable');
    const h = await evaluateChannelHealth(c);
    c.status = h.status; c.last_error = h.last_error; c.checked_at = h.checked_at;
    return c;
  }
  async checkAllChannels() {
    const list = [...this.channels.values()];
    const summary = { checked: 0, working: 0, broken: 0, unavailable: 0, unknown: 0 };
    for (const c of list) {
      const h = await evaluateChannelHealth(c);
      c.status = h.status; c.last_error = h.last_error; c.checked_at = h.checked_at;
      summary.checked++; summary[h.status] = (summary[h.status] || 0) + 1;
    }
    return summary;
  }
  deleteChannel(id) { this.channels.delete(id); return { ok: true }; }

  // --- Demandes de chaînes ---
  listChannelRequests() { return [...this.channelRequests.values()]; }
  createChannelRequest({ channelName, requestedUrl, note, language, requesterId }) {
    const id = randomUUID();
    this.channelRequests.set(id, { id, channel_name: channelName || '', requested_url: requestedUrl || null, note: note || null, language: language || 'original', requester_id: requesterId || null, status: 'pending', created_at: new Date().toISOString() });
    return id;
  }
  setChannelRequestStatus(id, status) {
    const r = this.channelRequests.get(id); if (!r) throw new ApiError(404, 'Demande introuvable');
    r.status = status; return r;
  }
}

class PgStore {
  static async create() {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL?.includes('sslmode=require') || process.env.PGSSLMODE === 'require' ? { rejectUnauthorized: false } : undefined,
    });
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
      CREATE TABLE IF NOT EXISTS channels (id TEXT PRIMARY KEY, name TEXT, category TEXT, original_url TEXT, french_url TEXT, has_original BOOLEAN DEFAULT false, has_french BOOLEAN DEFAULT false, status TEXT DEFAULT 'active', created_at TIMESTAMPTZ DEFAULT now());
      CREATE TABLE IF NOT EXISTS channel_requests (id TEXT PRIMARY KEY, channel_name TEXT, requested_url TEXT, note TEXT, language TEXT DEFAULT 'original', requester_id TEXT, status TEXT DEFAULT 'pending', created_at TIMESTAMPTZ DEFAULT now());
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value JSONB);
      CREATE INDEX IF NOT EXISTS messages_conv_idx ON messages(conversation_id, created_at);
    `);
    // Colonnes de santé des chaînes (idempotent)
    await this.pool.query('ALTER TABLE channels ADD COLUMN IF NOT EXISTS last_error TEXT');
    await this.pool.query('ALTER TABLE channels ADD COLUMN IF NOT EXISTS checked_at TIMESTAMPTZ');
    await this.pool.query("UPDATE channels SET status='unknown' WHERE status IS NULL OR status='active'");
    // Rôle de compte : un uid présent dans ADMIN_USER_IDS est super-admin, sinon client.
    await this.pool.query(`ALTER TABLE omnix_users ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'client'`);
    const AIDS = (process.env.ADMIN_USER_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (AIDS.length) await this.pool.query('UPDATE omnix_users SET role=\'superadmin\' WHERE id = ANY($1)', [AIDS]);
  }
  async upsertUser(u) {
    if (!u || !u.id) return null;
    const ADMIN_IDS = (process.env.ADMIN_USER_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const role = u.role || (ADMIN_IDS.includes(String(u.id)) ? 'superadmin' : 'client');
    await this.pool.query(
      `INSERT INTO omnix_users (id, username, first_name, last_name, avatar_url, role) VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO UPDATE SET username=COALESCE(EXCLUDED.username, omnix_users.username), first_name=COALESCE(EXCLUDED.first_name, omnix_users.first_name), last_name=COALESCE(EXCLUDED.last_name, omnix_users.last_name), avatar_url=COALESCE(EXCLUDED.avatar_url, omnix_users.avatar_url), role=COALESCE(EXCLUDED.role, omnix_users.role)`,
      [u.id, u.username ?? null, u.firstName ?? u.first_name ?? null, u.lastName ?? u.last_name ?? null, u.avatarUrl ?? u.avatar_url ?? null, role]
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
      `SELECT u.id, u.username, u.first_name, u.last_name, u.avatar_url, u.role,
              (SELECT COUNT(*) FROM conversation_participants cp WHERE cp.user_id=u.id) AS conversations
       FROM omnix_users u ORDER BY u.created_at DESC`
    );
    return rows.map((r) => ({ id: r.id, username: r.username, firstName: r.first_name, lastName: r.last_name, avatarUrl: r.avatar_url, role: r.role || 'client', conversations: Number(r.conversations) || 0 }));
  }
  async stats() {
    const u = await this.pool.query("SELECT COUNT(*) AS n FROM omnix_users WHERE role IS DISTINCT FROM 'superadmin'");
    const a = await this.pool.query("SELECT COUNT(*) AS n FROM omnix_users WHERE role = 'superadmin'");
    const c = await this.pool.query('SELECT COUNT(*) AS n FROM conversations');
    const m = await this.pool.query('SELECT COUNT(*) AS n FROM messages');
    const b = await this.pool.query('SELECT COUNT(*) AS n FROM broadcasts');
    return {
      users: Number(u.rows[0].n) + Number(a.rows[0].n), clients: Number(u.rows[0].n), admins: Number(a.rows[0].n),
      conversations: Number(c.rows[0].n), messages: Number(m.rows[0].n), broadcasts: Number(b.rows[0].n),
    };
  }
  async recentActivity(limit = 20) {
    const { rows } = await this.pool.query(
      `SELECT m.id, m.conversation_id, m.sender_id, m.content, m.created_at,
              c.is_group, c.name AS conv_name,
              u.first_name, u.last_name, u.username
       FROM messages m
       JOIN conversations c ON c.id = m.conversation_id
       LEFT JOIN omnix_users u ON u.id = m.sender_id
       WHERE m.deleted=false AND m.content IS NOT NULL AND m.content <> ''
       ORDER BY m.created_at DESC LIMIT $1`,
      [limit]
    );
    return rows;
  }
  async listBroadcasts() { const { rows } = await this.pool.query('SELECT * FROM broadcasts ORDER BY created_at DESC'); return rows; }
  async metrics(days = 14) {
    const now = new Date(); const labels = [];
    for (let i = days - 1; i >= 0; i--) { const d = new Date(now); d.setDate(d.getDate() - i); labels.push(ymd(d)); }
    const { rows: mr } = await this.pool.query(
      `SELECT TO_CHAR(created_at,'MM-DD') AS d, COUNT(*)::int AS n FROM messages WHERE created_at >= CURRENT_DATE - $1::int GROUP BY d ORDER BY d`, [days]);
    const { rows: cr } = await this.pool.query(
      `SELECT TO_CHAR(created_at,'MM-DD') AS d, COUNT(*)::int AS n FROM conversations WHERE created_at >= CURRENT_DATE - $1::int GROUP BY d ORDER BY d`, [days]);
    const mMap = Object.fromEntries(mr.map((r) => [r.d, Number(r.n)]));
    const cMap = Object.fromEntries(cr.map((r) => [r.d, Number(r.n)]));
    return { labels, messages: labels.map((k) => mMap[k] || 0), conversations: labels.map((k) => cMap[k] || 0) };
  }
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

  // --- Chaînes (catalogue + versions originale / française) ---
  async listChannels() { const { rows } = await this.pool.query('SELECT * FROM channels ORDER BY created_at DESC'); return rows; }
  async createChannel(b) {
    const id = randomUUID();
    await this.pool.query('INSERT INTO channels (id,name,category,original_url,french_url,has_original,has_french,status,last_error,checked_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
      [id, b.name || null, b.category || null, b.originalUrl || null, b.frenchUrl || null, !!b.originalUrl, !!b.frenchUrl, b.status || 'unknown', null, null]);
    return id;
  }
  async updateChannel(id, patch) {
    const sets = []; const vals = []; let i = 1;
    const add = (col, val) => { sets.push(`${col}=$${i}`); vals.push(val); i++; };
    if (patch.name !== undefined) add('name', patch.name);
    if (patch.category !== undefined) add('category', patch.category);
    if (patch.originalUrl !== undefined) { add('original_url', patch.originalUrl || null); add('has_original', !!patch.originalUrl); }
    if (patch.frenchUrl !== undefined) { add('french_url', patch.frenchUrl || null); add('has_french', !!patch.frenchUrl); }
    if (patch.status !== undefined) add('status', patch.status);
    if (patch.last_error !== undefined) add('last_error', patch.last_error);
    if (patch.checked_at !== undefined) add('checked_at', patch.checked_at);
    if (!sets.length) { const { rows } = await this.pool.query('SELECT * FROM channels WHERE id=$1', [id]); return rows[0]; }
    vals.push(id);
    await this.pool.query(`UPDATE channels SET ${sets.join(',')} WHERE id=$${i}`, vals);
    const { rows } = await this.pool.query('SELECT * FROM channels WHERE id=$1', [id]);
    return rows[0];
  }
  async checkChannel(id) {
    const { rows } = await this.pool.query('SELECT * FROM channels WHERE id=$1', [id]);
    const c = rows[0]; if (!c) throw new ApiError(404, 'Chaîne introuvable');
    const h = await evaluateChannelHealth(c);
    await this.pool.query('UPDATE channels SET status=$2, last_error=$3, checked_at=$4 WHERE id=$1', [id, h.status, h.last_error, h.checked_at]);
    return { ...c, ...h };
  }
  async checkAllChannels() {
    const { rows } = await this.pool.query('SELECT * FROM channels');
    const summary = { checked: 0, working: 0, broken: 0, unavailable: 0, unknown: 0 };
    for (const c of rows) {
      const h = await evaluateChannelHealth(c);
      await this.pool.query('UPDATE channels SET status=$2, last_error=$3, checked_at=$4 WHERE id=$1', [c.id, h.status, h.last_error, h.checked_at]);
      summary.checked++; summary[h.status] = (summary[h.status] || 0) + 1;
    }
    return summary;
  }
  async deleteChannel(id) { await this.pool.query('DELETE FROM channels WHERE id=$1', [id]); return { ok: true }; }

  // --- Demandes de chaînes ---
  async listChannelRequests() { const { rows } = await this.pool.query('SELECT * FROM channel_requests ORDER BY created_at DESC'); return rows; }
  async createChannelRequest({ channelName, requestedUrl, note, language, requesterId }) {
    const id = randomUUID();
    await this.pool.query('INSERT INTO channel_requests (id,channel_name,requested_url,note,language,requester_id,status) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [id, channelName || null, requestedUrl || null, note || null, language || 'original', requesterId || null, 'pending']);
    return id;
  }
  async setChannelRequestStatus(id, status) {
    await this.pool.query('UPDATE channel_requests SET status=$2 WHERE id=$1', [id, status]);
    const { rows } = await this.pool.query('SELECT * FROM channel_requests WHERE id=$1', [id]);
    return rows[0];
  }
}

import { randomUUID } from 'node:crypto';

let _store;
export async function getStore() {
  if (_store) return _store;
  if (process.env.DATABASE_URL) {
    try { _store = await PgStore.create(); console.log('[omnix] Stockage : Postgres'); return _store; }
    catch (e) { console.error('[omnix] Postgres indisponible, fallback mémoire :', e.message); }
  }
  _store = new MemoryStore();
  console.log('[omnix] Stockage : mémoire (aucun DATABASE_URL défini)');
  return _store;
}
