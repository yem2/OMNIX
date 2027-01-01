// OMNIX — couche de stockage partagée (messagerie + super-admin).
// Utilisée à la fois par le serveur autonome (server/api.mjs) et par les
// route handlers Next (src/app/api/messages, src/app/api/admin) sur Vercel.
//
// Base de données :
//   - DATABASE_URL défini  -> Postgres (pg)
//   - sinon                -> mémoire (démo ; perdue au redémarrage / à froid)

export class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
const superAdminIds = () => (process.env.ADMIN_USER_IDS || '').split(',').map((x) => x.trim()).filter(Boolean);
const isSuperAdminId = (id) => superAdminIds().includes(String(id));

/** Tri alphabétique des chaînes (insensible aux accents/majuscules, nombres naturels). */
function cmpChannelName(a, b) {
  return String(a || '').localeCompare(String(b || ''), 'fr', { sensitivity: 'base', numeric: true });
}

function ymd(d) { const x = new Date(d); return `${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }

// --- Santé des chaînes (catalogue « versions ») : sonde une URL de flux ---
async function probeHealthUrl(url) {
  if (!url) return { ok: false, error: 'Aucune URL configurée' };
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
  for (const u of urls) results.push(await probeHealthUrl(u));
  const ok = results.find((r) => r.ok);
  if (ok) {
    const bad = results.filter((r) => !r.ok);
    return { status: 'working', last_error: bad.length ? `Attention : ${bad.map((b) => b.error).join(' ; ')}` : null, checked_at: new Date().toISOString() };
  }
  return { status: 'broken', last_error: results.map((r) => r.error).join(' ; ') || 'Erreur inconnue', checked_at: new Date().toISOString() };
}

export class MemoryStore {
  constructor() {
    this.users = new Map();
    this.convs = new Map();
    this.broadcasts = [];
    this.channels = new Map();
    this.channelCatalog = new Map();
    this.channelRequests = new Map();
    this.vod = new Map();
    this.music = new Map();
    this.docs = new Map();
    this.devices = new Map(); this.accountControls = new Map(); this.mediaActivity = [];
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
    // Une conversation individuelle entre deux mêmes membres ne doit pas être dupliquée
    // à chaque clic sur « Message » : on renvoie celle qui existe déjà.
    if (!isGroup && ids.length === 2) {
      const key = [...ids].sort().join('|');
      for (const c of this.convs.values()) {
        if (c.is_group) continue;
        const active = [...c.participants.entries()].filter(([, p]) => !p.left).map(([uid]) => uid).sort();
        if (active.length === 2 && active.join('|') === key) return c.id;
      }
    }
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
    // Un message éphémère expiré ne doit plus apparaître dans l'aperçu ni être compté.
    const ephMs = (Number(c.ephemeral_seconds) || 0) * 1000;
    const cut = ephMs > 0 ? Date.now() - ephMs : null;
    const msgs = c.messages.filter((m) => !m.deleted && (!cut || !m.created_at || new Date(m.created_at).getTime() >= cut));
    const last = msgs[msgs.length - 1] || null;
    const me = c.participants.get(uid);
    const unread = last ? msgs.filter((m) => m.sender_id !== uid && (!me?.last_read_at || new Date(m.created_at) > new Date(me.last_read_at))).length : 0;
    return {
      id: c.id, isGroup: c.is_group, name: c.name, photoUrl: c.photo_url, participants,
      otherUser, pinned: me?.pinned || false,
      lastMessage: last ? { content: last.content || '', senderId: last.sender_id, createdAt: last.created_at, attachmentMime: last.attachment_mime || null } : null,
      unreadCount: unread, updatedAt: c.updated_at,
      ephemeralSeconds: Number(c.ephemeral_seconds) || 0,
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
    const ephMs = (Number(c.ephemeral_seconds) || 0) * 1000;
    const cutoff = ephMs > 0 ? Date.now() - ephMs : null;
    const messages = c.messages.filter((m) => !m.deleted && (!cutoff || !m.created_at || new Date(m.created_at).getTime() >= cutoff)).map((m) => ({
      id: m.id, content: m.content, senderId: m.sender_id, sender: this.userView(m.sender_id),
      createdAt: m.created_at, attachmentUrl: m.attachment_url, attachmentMime: m.attachment_mime, replyToId: m.reply_to_id,
    }));
    return { conversation: this.buildView(uid, c), messages };
  }
  sendMessage(uid, cid, { content, replyToId, attachmentUrl, attachmentMime, createdAt } = {}) {
    const c = this.convs.get(cid);
    if (!c) return null;
    const part = c.participants.get(uid);
    if (!part || part.left) throw new ApiError(403, 'Vous ne participez pas à cette conversation');
    const m = {
      id: randomUUID(), conversation_id: cid, sender_id: uid, content: content || null,
      attachment_url: attachmentUrl || null, attachment_mime: attachmentMime || null,
      reply_to_id: replyToId || null, created_at: createdAt || new Date().toISOString(), deleted: false,
    };
    c.messages.push(m);
    // Messages éphémères : on ne conserve que la fenêtre récente (ephemeral_seconds).
    const eph = Number(c.ephemeral_seconds) || 0;
    if (eph > 0) {
      const cutoff = Date.now() - eph * 1000;
      c.messages = c.messages.filter((x) => x.created_at && new Date(x.created_at).getTime() >= cutoff);
    }
    c.updated_at = m.created_at;
    return m;
  }
  markRead(uid, cid) { const c = this.convs.get(cid); const p = c?.participants.get(uid); if (p) p.last_read_at = new Date().toISOString(); }
  markUnread(uid, cid) { const c = this.convs.get(cid); const p = c?.participants.get(uid); if (p) p.last_read_at = null; }
  setPin(uid, cid, v) { const c = this.convs.get(cid); const p = c?.participants.get(uid); if (p) p.pinned = v; }
  setArchive(uid, cid, v) { const c = this.convs.get(cid); const p = c?.participants.get(uid); if (p) p.archived = v; }
  setEphemeral(cid, s) {
    const c = this.convs.get(cid); if (!c) return;
    c.ephemeral_seconds = s;
    this.pruneEphemeral(c); // réduit immédiatement la fenêtre si elle a été raccourcie
  }
  /** Supprime les messages sortis de la fenêtre éphémère (ephemeral_seconds). */
  pruneEphemeral(c) {
    const eph = Number(c?.ephemeral_seconds) || 0;
    if (!(eph > 0)) return 0;
    const cutoff = Date.now() - eph * 1000;
    const before = c.messages.length;
    c.messages = c.messages.filter((m) => !m.created_at || new Date(m.created_at).getTime() >= cutoff);
    return before - c.messages.length;
  }
  renameGroup(cid, name) { const c = this.convs.get(cid); if (c) c.name = name; }
  leaveGroup(uid, cid) { const c = this.convs.get(cid); const p = c?.participants.get(uid); if (p) p.left = true; }
  unreadCount(uid) {
    let n = 0;
    for (const c of this.convs.values()) {
      const p = c.participants.get(uid);
      if (!p || p.left || p.archived) continue;
      const r = p.last_read_at ? new Date(p.last_read_at) : null;
      const eph = (Number(c.ephemeral_seconds) || 0) * 1000;
      const cut = eph > 0 ? Date.now() - eph : null;
      for (const m of c.messages) {
        if (m.deleted || m.sender_id === uid) continue;
        if (cut && m.created_at && new Date(m.created_at).getTime() < cut) continue;
        if (!r || new Date(m.created_at) > r) n++;
      }
    }
    return n;
  }
  listUsers() {
    return [...this.users.values()].filter((u) => !isSuperAdminId(u.id)).map((u) => ({
      id: u.id, username: u.username, firstName: u.first_name, lastName: u.last_name, avatarUrl: u.avatar_url,
      conversations: [...this.convs.values()].filter((c) => c.participants.has(u.id)).length,
      activeDevices: [...this.devices.values()].filter((d) => d.userId === u.id && Date.now() - Date.parse(d.lastSeen) < 10 * 60_000).length,
      lastSeen: [...this.devices.values()].filter((d) => d.userId === u.id).map((d) => d.lastSeen).sort((a,b) => Date.parse(b)-Date.parse(a))[0] || null,
      suspended: !!this.accountControls.get(u.id)?.suspended,
    }));
  }
  async touchDevice(uid, deviceId, name) {
    this.upsertUser({ id: uid });
    const key = `${uid}:${deviceId}`; const prev = this.devices.get(key) || {};
    this.devices.set(key, { userId: uid, deviceId, name: String(name || 'Web').slice(0, 80), firstSeen: prev.firstSeen || new Date().toISOString(), lastSeen: new Date().toISOString() });
  }
  async logMediaActivity(uid, kind, itemId, title) {
    const entry = { userId: uid, kind, itemId: String(itemId || '').slice(0,160), title: String(title || '').slice(0,240), requestedAt: new Date().toISOString() };
    this.mediaActivity.unshift(entry); this.mediaActivity = this.mediaActivity.slice(0,5000); return entry;
  }
  async getAccountControl(uid) { return this.accountControls.get(uid) || { suspended: false, reason: null, until: null }; }
  async setAccountControl(uid, control, adminId) {
    const c = { userId: uid, suspended: !!control.suspended, reason: control.suspended ? String(control.reason || '').slice(0,500) : null, until: control.suspended && control.until ? new Date(control.until).toISOString() : null, updatedBy: adminId, updatedAt: new Date().toISOString() };
    this.accountControls.set(uid, c); return c;
  }
  async listPlusPayments() { return { totals: { accepted:0, failed:0, refunded:0, disputed:0, grossMinor:0, currency:null }, items: [] }; }
  async getAdminUserDetail(uid) {
    const devices = [...this.devices.values()].filter((d) => d.userId === uid).sort((a,b) => b.lastSeen.localeCompare(a.lastSeen));
    const media = this.mediaActivity.filter((a) => a.userId === uid).slice(0,100);
    const requests = [...this.channelRequests.values()].filter((r) => r.requesterId === uid);
    const channels = [...this.channels.values()].filter((c) => c.ownerId === uid).map((c) => ({ id:c.id,name:c.name,group:c.group }));
    return { user: this.userView(uid), devices, activeDevices: devices.filter((d) => Date.now() - Date.parse(d.lastSeen) < 10 * 60_000).length, mediaActivity: media, library: { personalChannels: channels, channelRequests: requests.length }, subscription: null, control: await this.getAccountControl(uid), usage: { conversations: [...this.convs.values()].filter((c) => c.participants.has(uid)).length } };
  }
  // --- Chaînes TV (backend OMNIX) ------------------------------------------
  listChannels({ group, includeInactive = false, ownerId = null } = {}) {
    let arr = [...this.channels.values()];
    if (!includeInactive) arr = arr.filter((c) => c.active !== false);
    // Catalogue public = chaînes globales ; avec `ownerId` on ajoute les chaînes personnelles de cet utilisateur.
    arr = ownerId ? arr.filter((c) => !c.ownerId || c.ownerId === ownerId) : arr.filter((c) => !c.ownerId);
    if (group) arr = arr.filter((c) => (c.group || 'Autres') === group);
    // Liste TOUJOURS classée par ordre alphabétique (les noms affichés côté clients/admin).
    arr.sort((a, b) => cmpChannelName(a.name, b.name));
    return arr.map((c) => ({ ...c }));
  }
  getChannel(id) { const c = this.channels.get(id); return c ? { ...c } : null; }
  findChannelByUrl(playUrl) {
    // Priorité au catalogue global (chaîne publique) ; sinon la première correspondance personnelle.
    let personal = null;
    for (const c of this.channels.values()) {
      if (c.playUrl !== playUrl) continue;
      if (!c.ownerId) return { ...c };
      personal = personal || c;
    }
    return personal ? { ...personal } : null;
  }
  createChannel({ name, group = 'Autres', logo = null, playUrl, active = true, sort = 0, ownerId = null }) {
    // Pas de doublon dans le catalogue global pour une même URL.
    if (!ownerId) {
      const glob = [...this.channels.values()].find((c) => !c.ownerId && c.playUrl === playUrl);
      if (glob) return { ...glob };
    }
    // Pas de doublon pour une chaîne personnelle (même propriétaire + même URL).
    if (ownerId) {
      const dup = [...this.channels.values()].find((c) => c.ownerId === ownerId && c.playUrl === playUrl);
      if (dup) return { ...dup };
      // Si la chaîne est déjà au catalogue global, inutile de créer un doublon personnel.
      const glob = [...this.channels.values()].find((c) => !c.ownerId && c.playUrl === playUrl);
      if (glob) return { ...glob };
    }
    const id = randomUUID(); const now = new Date().toISOString();
    const c = {
      id, name, group: group || 'Autres', logo: logo || null, playUrl,
      active: active !== false, sort: Number(sort) || 0, ownerId: ownerId || null,
      health: 'unknown', lastError: null, checkedAt: null,
      createdAt: now, updatedAt: now,
    };
    this.channels.set(id, c);
    return { ...c };
  }
  bulkCreateChannels(list = []) {
    const seen = new Set([...this.channels.values()].map((c) => c.playUrl));
    let added = 0;
    for (const it of list) {
      if (!it || !it.playUrl || seen.has(it.playUrl)) continue;
      seen.add(it.playUrl);
      this.createChannel(it);
      added++;
    }
    return added;
  }
  updateChannel(id, patch = {}) {
    const c = this.channels.get(id); if (!c) return null;
    for (const k of ['name', 'group', 'logo', 'playUrl', 'active', 'sort']) if (patch[k] !== undefined) c[k] = patch[k];
    if (patch.group === '' || (patch.group === undefined && c.group === '')) c.group = 'Autres';
    c.updatedAt = new Date().toISOString();
    return { ...c };
  }
  deleteChannel(id) { return this.channels.delete(id); }
  clearChannels() { const n = this.channels.size; this.channels.clear(); return n; }
  async checkChannelHealth(id) {
    const c = this.channels.get(id); if (!c) throw new ApiError(404, 'Chaîne introuvable');
    const r = await probeHealthUrl(c.playUrl);
    c.health = r.ok ? 'working' : 'broken';
    c.lastError = r.ok ? null : (r.error || 'Erreur inconnue');
    c.checkedAt = new Date().toISOString();
    c.updatedAt = c.checkedAt;
    return { ...c };
  }
  /**
   * Sonde les chaînes par lots (borné en temps) pour rester dans la limite de durée
   * d'une fonction serverless (Vercel Hobby : 10 s). Sans borne, 153 chaînes × 6 s de
   * timeout dépassaient la limite et `checked_at` restait vide en production.
   * @param {{ ids?: string[], limit?: number, offset?: number, budgetMs?: number }} [opts]
   */
  async checkAllChannelHealth(opts = {}) {
    const { ids, limit, budgetMs = 7000 } = opts;
    const started = Date.now();
    const all = [];
    if (Array.isArray(ids) && ids.length) {
      for (const id of ids) { const c = this.channels.get(id); if (c) all.push(c); }
    } else {
      let arr = [...this.channels.values()].sort((a, b) => (a.sort - b.sort) || String(a.name).localeCompare(String(b.name)));
      const off = Math.max(0, Number(opts.offset) || 0);
      arr = opts.limit ? arr.slice(off, off + Math.max(1, Number(opts.limit) || 1)) : arr.slice(off);
      all.push(...arr);
    }
    const summary = { checked: 0, working: 0, broken: 0, unavailable: 0, unknown: 0, remaining: 0, total: [...this.channels.values()].length };
    for (let i = 0; i < all.length; i++) {
      if (Date.now() - started > budgetMs) { summary.remaining = all.length - i; break; }
      const c = all[i];
      const r = await probeHealthUrl(c.playUrl);
      c.health = r.ok ? 'working' : 'broken';
      c.lastError = r.ok ? null : (r.error || 'Erreur inconnue');
      c.checkedAt = new Date().toISOString();
      summary.checked++; summary[c.health] = (summary[c.health] || 0) + 1;
    }
    return summary;
  }
  /** Amorce le catalogue par défaut UNE SEULE FOIS (jamais après un vidage volontaire). */
  async ensureSeeded(defaults = [], { force = false } = {}) {
    if (!force && this.settings.channelsSeeded) return 0;
    let added = 0;
    if (!this.channels.size) added = this.bulkCreateChannels(defaults);
    this.settings = { ...this.settings, channelsSeeded: true };
    return added;
  }
  /** Applique une fois par version les corrections d'URL du catalogue (remplacements + retraits). */
  async applyCatalogFixes(version = CATALOG_VERSION, fixes = CATALOG_URL_FIXES, remove = CATALOG_URL_REMOVE, adds = CATALOG_URL_ADD, renames = CATALOG_RENAMES, logos = CATALOG_LOGO_FIXES) {
    if ((Number(this.settings.catalogVersion) || 0) >= version) return 0;
    const map = new Map(fixes.map((f) => [f.from, f.to]));
    const kill = new Set(remove);
    let n = 0;
    for (const [id, c] of [...this.channels.entries()]) {
      if (kill.has(c.playUrl)) { this.channels.delete(id); n++; continue; }
      const to = map.get(c.playUrl);
      if (to && [...this.channels.values()].every((o) => o.id === id || o.playUrl !== to)) { c.playUrl = to; c.updatedAt = new Date().toISOString(); n++; }
    }
    // Renommages ciblés (idempotents : ignorés si le nom est déjà à jour).
    for (const r of (renames || [])) {
      if (!r || !r.playUrl || !r.name) continue;
      for (const c of this.channels.values()) {
        if (c.playUrl !== r.playUrl) continue;
        if (c.name !== r.name) { c.name = r.name; c.updatedAt = new Date().toISOString(); n++; }
      }
    }
    // Logos des chaînes (idempotent : seulement si le logo diffère / manque).
    for (const [url, logo] of Object.entries(logos || {})) {
      if (!url || !logo) continue;
      for (const c of this.channels.values()) {
        if (c.playUrl !== url) continue;
        if (c.logo !== logo) { c.logo = logo; c.updatedAt = new Date().toISOString(); n++; }
      }
    }
    // Ajout des chaînes manquantes (idempotent : ignorées si l'URL existe déjà).
    for (const a of (adds || [])) {
      if (!a || !a.playUrl) continue;
      if ([...this.channels.values()].some((o) => o.playUrl === a.playUrl)) continue;
      const now = new Date().toISOString();
      const id = randomUUID();
      this.channels.set(id, { id, name: a.name, group: a.group || 'Autres', logo: a.logo || null, playUrl: a.playUrl,
        active: a.active !== false, sort: Number(a.sort) || 0, health: 'unknown', lastError: null, checkedAt: null,
        createdAt: now, updatedAt: now });
      n++;
    }
    this.settings = { ...this.settings, catalogVersion: version };
    return n;
  }

  stats() {
    return {
      users: [...this.users.keys()].filter((id) => !isSuperAdminId(id)).length, conversations: this.convs.size,
      messages: [...this.convs.values()].reduce((a, c) => a + c.messages.length, 0),
      broadcasts: this.broadcasts.length,
      channels: this.channels.size,
      vod: this.vod.size,
      storage: 'memory',
      storageError: _storageError,
    };
  }
  recentActivity(limit = 20) {
    const out = [];
    for (const c of this.convs.values()) {
      for (const m of c.messages) {
        if (!m.deleted && m.content && !isSuperAdminId(m.sender_id)) out.push({ id: m.id, conversation_id: c.id, sender_id: m.sender_id, content: m.content, created_at: m.created_at, is_group: c.is_group, conv_name: c.name, first_name: null, last_name: null, username: null });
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
    for (const c of this.convs.values()) for (const m of c.messages) { if (isSuperAdminId(m.sender_id)) continue; const k = ymd(m.created_at); if (k in mMap) mMap[k]++; }
    return { labels, messages: labels.map((k) => mMap[k]), conversations: labels.map((k) => cMap[k]) };
  }
  createBroadcast({ title, body, authorId }) {
    const id = randomUUID();
    this.broadcasts.push({ id, title: title || '', body: body || '', authorId, createdAt: new Date().toISOString() });
    return id;
  }
  getSettings() { return this.settings; }
  setSettings(patch) { this.settings = { ...this.settings, ...(patch || {}) }; return this.settings; }

  // --- Catalogue "versions" (originale / française) — table `channels` ---
  listChannelCatalog() { return [...this.channelCatalog.values()].sort((a, b) => cmpChannelName(a.name, b.name)); }
  /** Parité admin → utilisateurs : une entrée du catalogue « versions » doit aussi
   *  exister comme chaîne TV live (table `tv_channels`) pour être visible côté users. */
  _mirrorCatalogToChannels(c) {
    if (!c) return 0;
    const url = c.french_url || c.original_url || null;
    if (!url) return 0;
    const name = String(c.name || '').trim() || 'Chaîne';
    const group = String(c.category || '').trim() || 'Autres';
    let n = 0;
    for (const ch of this.channels.values()) {
      if (ch.playUrl === url) {
        if (ch.name !== name || (ch.group || 'Autres') !== group) { ch.name = name; ch.group = group; ch.updatedAt = new Date().toISOString(); n++; }
        // On respecte le choix explicite fait dans /admin (chaîne déjà active ou désactivée).
        return n;
      }
    }
    const now = new Date().toISOString();
    const id = randomUUID();
    this.channels.set(id, { id, name, group, logo: null, playUrl: url, active: true, sort: 0,
      health: 'unknown', lastError: null, checkedAt: null, createdAt: now, updatedAt: now });
    return 1;
  }
  syncCatalogToChannels() {
    let n = 0;
    for (const c of this.channelCatalog.values()) n += this._mirrorCatalogToChannels(c);
    return n;
  }
  /** Réécrit le champ `sort` selon l'ordre alphabétique (1..N). */
  sortChannelsAlphabetically() {
    const arr = [...this.channels.values()].sort((a, b) => cmpChannelName(a.name, b.name));
    arr.forEach((c, i) => { c.sort = i + 1; c.updatedAt = new Date().toISOString(); });
    return arr.length;
  }
  createChannelCatalog({ name, category, originalUrl, frenchUrl }) {
    const id = randomUUID();
    const c = { id, name: name || '', category: category || null, original_url: originalUrl || null, french_url: frenchUrl || null, has_original: !!originalUrl, has_french: !!frenchUrl, status: 'unknown', last_error: null, checked_at: null, created_at: new Date().toISOString() };
    this.channelCatalog.set(id, c);
    this._mirrorCatalogToChannels(c);
    return id;
  }
  updateChannelCatalog(id, patch) {
    const c = this.channelCatalog.get(id); if (!c) throw new ApiError(404, 'Chaîne introuvable');
    const prevUrl = c.french_url || c.original_url || null;
    if (patch.name !== undefined) c.name = patch.name;
    if (patch.category !== undefined) c.category = patch.category;
    if (patch.originalUrl !== undefined) { c.original_url = patch.originalUrl || null; c.has_original = !!patch.originalUrl; }
    if (patch.frenchUrl !== undefined) { c.french_url = patch.frenchUrl || null; c.has_french = !!patch.frenchUrl; }
    if (patch.status !== undefined) c.status = patch.status;
    if (patch.last_error !== undefined) c.last_error = patch.last_error;
    if (patch.checked_at !== undefined) c.checked_at = patch.checked_at;
    const nextUrl = c.french_url || c.original_url || null;
    if (prevUrl && prevUrl !== nextUrl) for (const [cid, ch] of [...this.channels.entries()]) if (ch.playUrl === prevUrl) this.channels.delete(cid);
    this._mirrorCatalogToChannels(c);
    return c;
  }
  deleteChannelCatalog(id) {
    const c = this.channelCatalog.get(id);
    this.channelCatalog.delete(id);
    // Parité : supprimer aussi la chaîne live miroir (si elle existe).
    const url = c && (c.french_url || c.original_url);
    if (url) for (const [cid, ch] of [...this.channels.entries()]) if (ch.playUrl === url) this.channels.delete(cid);
    return { ok: true };
  }
  async checkChannelCatalog(id) {
    const c = this.channelCatalog.get(id); if (!c) throw new ApiError(404, 'Chaîne introuvable');
    const h = await evaluateChannelHealth(c);
    c.status = h.status; c.last_error = h.last_error; c.checked_at = h.checked_at;
    return c;
  }
  async checkAllChannelCatalog() {
    const summary = { checked: 0, working: 0, broken: 0, unavailable: 0, unknown: 0 };
    for (const c of this.channelCatalog.values()) {
      const h = await evaluateChannelHealth(c);
      c.status = h.status; c.last_error = h.last_error; c.checked_at = h.checked_at;
      summary.checked++; summary[h.status] = (summary[h.status] || 0) + 1;
    }
    return summary;
  }

  // --- Demandes de chaînes ---
  listChannelRequests() { return [...this.channelRequests.values()]; }
  createChannelRequest({ channelName, requestedUrl, note, language, requesterId }) {
    const id = randomUUID();
    this.channelRequests.set(id, { id, channel_name: channelName || '', requested_url: requestedUrl || null, note: note || null, language: language || 'original', requester_id: requesterId || null, status: 'pending', created_at: new Date().toISOString() });
    return id;
  }
  setChannelRequestStatus(id, status, extra = {}) {
    const r = this.channelRequests.get(id); if (!r) throw new ApiError(404, 'Demande introuvable');
    r.status = status;
    if (extra.url) r.requested_url = extra.url;
    if (extra.note !== undefined) r.note = extra.note;
    r.processed_at = new Date().toISOString();
    // Parité admin → utilisateurs : une demande approuvée avec URL devient une chaîne live.
    if (status === 'approved' && r.requested_url) {
      const url = String(r.requested_url).trim();
      if (/^https?:\/\//i.test(url)) {
        const ex = [...this.channels.values()].find((c) => c.playUrl === url && !c.ownerId);
        if (ex) {
          // La chaîne est déjà au catalogue global : la demande est satisfaite et le
          // demandeur y a accès (pas de doublon dans son compte).
          r.channel_id = r.channel_id || ex.id;
        } else {
          const ch = this.createChannel({ name: String(r.channel_name || '').trim() || 'Chaîne', group: 'Autres', playUrl: url, active: true, sort: 0 });
          r.channel_id = ch.id;
        }
      }
    }
    return r;
  }
  listChannelRequestsFor(uid) { return [...this.channelRequests.values()].filter((r) => r.requester_id === uid); }
  /** Chaînes envoyées dans le compte d'un utilisateur (ownerId) + chaînes globales issues de SES demandes acceptées. */
  listPersonalChannels(uid) {
    const approvedIds = new Set([...this.channelRequests.values()].filter((r) => r.requester_id === uid && r.status === 'approved' && r.channel_id).map((r) => r.channel_id));
    const seen = new Set(); const out = [];
    for (const c of this.channels.values()) {
      if (c.ownerId !== uid && !approvedIds.has(c.id)) continue;
      const k = c.playUrl; if (seen.has(k)) continue;
      seen.add(k); out.push({ ...c });
    }
    out.sort((a, b) => cmpChannelName(a.name, b.name));
    return out;
  }

  // --- Documents génériques (marketplace, communautés, stockage, notes, signalisation d'appels) ---
  async docList(collection) {
    const out = [];
    for (const [k, v] of this.docs) if (k.startsWith(collection + ':')) out.push({ ...v });
    return out;
  }
  async docGet(collection, id) { const v = this.docs.get(collection + ':' + id); return v ? { ...v } : null; }
  async docPut(collection, id, data) {
    const key = collection + ':' + id; const prev = this.docs.get(key) || {};
    const doc = { ...prev, ...data, id, createdAt: prev.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() };
    this.docs.set(key, doc); return { ...doc };
  }
  async docDelete(collection, id) { return this.docs.delete(collection + ':' + id); }

  // --- VOD (films / séries / animation / anime / classiques 18+) -------------
  listVod({ category, q, includeInactive = false } = {}) {
    let arr = [...this.vod.values()];
    if (!includeInactive) arr = arr.filter((v) => v.active !== false);
    if (category) arr = arr.filter((v) => v.category === category);
    if (q) { const t = String(q).toLowerCase(); arr = arr.filter((v) => `${v.title} ${v.description || ''}`.toLowerCase().includes(t)); }
    arr.sort((a, b) => (a.sort - b.sort) || String(a.title).localeCompare(String(b.title)));
    return arr.map((v) => ({ ...v }));
  }
  getVod(id) { const v = this.vod.get(id); return v ? { ...v } : null; }
  findVodByArchive(archiveId) {
    for (const v of this.vod.values()) if (v.archiveId === archiveId) return { ...v };
    return null;
  }
  createVod({ archiveId, title, category = 'Films', kind = 'movie', year = null, license = null, description = null, active = true, sort = 0 }) {
    if (this.findVodByArchive(archiveId)) throw new ApiError(409, 'Cette œuvre est déjà au catalogue VOD');
    const id = randomUUID(); const now = new Date().toISOString();
    const v = {
      id, archiveId, title, category: category || 'Films', kind: kind || 'movie',
      year: year ? Number(year) : null, license: license || null, description: description || null,
      active: active !== false, sort: Number(sort) || 0, createdAt: now, updatedAt: now,
    };
    this.vod.set(id, v);
    return { ...v };
  }
  updateVod(id, patch = {}) {
    const v = this.vod.get(id); if (!v) return null;
    for (const k of ['title', 'category', 'kind', 'license', 'description', 'active', 'sort']) if (patch[k] !== undefined) v[k] = patch[k];
    if (patch.year !== undefined) v.year = patch.year ? Number(patch.year) : null;
    if (patch.category === '' || patch.category === undefined && v.category === '') v.category = 'Films';
    v.updatedAt = new Date().toISOString();
    return { ...v };
  }
  deleteVod(id) { return this.vod.delete(id); }
  listMusic({ category, q, includeInactive = false } = {}) {
    let arr = [...this.music.values()];
    if (!includeInactive) arr = arr.filter((v) => v.active !== false);
    if (category) arr = arr.filter((v) => v.category === category);
    if (q) { const t = String(q).toLowerCase(); arr = arr.filter((v) => `${v.title} ${v.artist || ''} ${v.description || ''}`.toLowerCase().includes(t)); }
    arr.sort((a, b) => (a.sort - b.sort) || String(a.title).localeCompare(String(b.title)));
    return arr.map((v) => ({ ...v }));
  }
  getMusic(id) { const v = this.music.get(id); return v ? { ...v } : null; }
  findMusicByArchive(archiveId) {
    for (const v of this.music.values()) if (v.archiveId === archiveId) return { ...v };
    return null;
  }
  createMusic({ archiveId, title, artist = null, category = 'Classique', license = null, description = null, active = true, sort = 0 }) {
    if (this.findMusicByArchive(archiveId)) throw new ApiError(409, 'Cet album est déjà au catalogue musique');
    const id = randomUUID(); const now = new Date().toISOString();
    const v = { id, archiveId, title, artist: artist || null, category: category || 'Classique', license: license || null, description: description || null, active: active !== false, sort: Number(sort) || 0, createdAt: now, updatedAt: now };
    this.music.set(id, v);
    return { ...v };
  }
  deleteMusic(id) { return this.music.delete(id); }
  async ensureMusicSeeded(defaults = [], version = 1) {
    if ((Number(this.settings.musicCatalogVersion) || 0) >= version) return 0;
    let added = 0;
    for (const it of defaults) {
      if (!it || !it.archiveId || !it.title) continue;
      if (this.findMusicByArchive(it.archiveId)) continue;
      this.createMusic(it); added++;
    }
    this.settings = { ...this.settings, musicCatalogVersion: version };
    return added;
  }
  /** Ajoute les entrées manquantes du catalogue VOD (par archiveId), une fois par version. */
  async ensureVodSeeded(defaults = [], version = 1) {
    if ((Number(this.settings.vodCatalogVersion) || 0) >= version) return 0;
    let added = 0;
    for (const it of defaults) {
      if (!it || !it.archiveId || !it.title) continue;
      if (this.findVodByArchive(it.archiveId)) continue;
      this.createVod(it);
      added++;
    }
    this.settings = { ...this.settings, vodCatalogVersion: version };
    return added;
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
      CREATE TABLE IF NOT EXISTS conversation_participants (conversation_id TEXT REFERENCES conversations(id) ON DELETE CASCADE, user_id TEXT, pinned BOOLEAN DEFAULT false, archived BOOLEAN DEFAULT false, "left" BOOLEAN DEFAULT false, last_read_at TIMESTAMPTZ, PRIMARY KEY(conversation_id, user_id));
      CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, conversation_id TEXT REFERENCES conversations(id) ON DELETE CASCADE, sender_id TEXT, content TEXT, attachment_url TEXT, attachment_mime TEXT, reply_to_id TEXT, created_at TIMESTAMPTZ DEFAULT now(), deleted BOOLEAN DEFAULT false);
      CREATE TABLE IF NOT EXISTS broadcasts (id TEXT PRIMARY KEY, title TEXT, body TEXT, author_id TEXT, created_at TIMESTAMPTZ DEFAULT now());
      CREATE TABLE IF NOT EXISTS channels (id TEXT PRIMARY KEY, name TEXT, category TEXT, original_url TEXT, french_url TEXT, has_original BOOLEAN DEFAULT false, has_french BOOLEAN DEFAULT false, status TEXT DEFAULT 'active', created_at TIMESTAMPTZ DEFAULT now());
      CREATE TABLE IF NOT EXISTS channel_requests (id TEXT PRIMARY KEY, channel_name TEXT, requested_url TEXT, note TEXT, language TEXT DEFAULT 'original', requester_id TEXT, status TEXT DEFAULT 'pending', created_at TIMESTAMPTZ DEFAULT now());
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value JSONB);
      CREATE TABLE IF NOT EXISTS tv_channels (id TEXT PRIMARY KEY, name TEXT NOT NULL, grp TEXT, logo TEXT, play_url TEXT NOT NULL, active BOOLEAN DEFAULT true, sort INT DEFAULT 0, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
      CREATE INDEX IF NOT EXISTS messages_conv_idx ON messages(conversation_id, created_at);
      CREATE INDEX IF NOT EXISTS tv_channels_group_idx ON tv_channels(grp);
      CREATE TABLE IF NOT EXISTS vod_items (id TEXT PRIMARY KEY, archive_id TEXT UNIQUE NOT NULL, title TEXT NOT NULL, category TEXT DEFAULT 'Films', kind TEXT DEFAULT 'movie', year INT, license TEXT, description TEXT, active BOOLEAN DEFAULT true, sort INT DEFAULT 0, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
      CREATE INDEX IF NOT EXISTS vod_items_cat_idx ON vod_items(category);
      CREATE TABLE IF NOT EXISTS music_items (id TEXT PRIMARY KEY, archive_id TEXT UNIQUE NOT NULL, title TEXT NOT NULL, artist TEXT, category TEXT DEFAULT 'Classique', license TEXT, description TEXT, active BOOLEAN DEFAULT true, sort INT DEFAULT 0, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
      CREATE INDEX IF NOT EXISTS music_items_cat_idx ON music_items(category);
      CREATE TABLE IF NOT EXISTS omnix_docs (collection TEXT NOT NULL, id TEXT NOT NULL, data JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY(collection, id));
      CREATE TABLE IF NOT EXISTS omnix_plus_subscriptions (
        user_id TEXT PRIMARY KEY, plan_id TEXT NOT NULL CHECK (plan_id IN ('monthly','annual','lifetime')),
        status TEXT NOT NULL CHECK (status IN ('pending','active','past_due','canceled','unpaid','expired')),
        started_at TIMESTAMPTZ, current_period_end TIMESTAMPTZ, cancel_at_period_end BOOLEAN DEFAULT false,
        stripe_customer_id TEXT UNIQUE, stripe_subscription_id TEXT UNIQUE, stripe_checkout_session_id TEXT UNIQUE, lifetime BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS omnix_plus_events (event_id TEXT PRIMARY KEY, event_type TEXT NOT NULL, processed_at TIMESTAMPTZ DEFAULT now());
      CREATE TABLE IF NOT EXISTS omnix_plus_consents (
        id BIGSERIAL PRIMARY KEY, user_id TEXT NOT NULL, plan_id TEXT NOT NULL,
        accepted_at TIMESTAMPTZ DEFAULT now(), terms_version TEXT NOT NULL, terms_url TEXT NOT NULL, refund_policy_url TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS omnix_plus_consents_user_idx ON omnix_plus_consents(user_id, accepted_at DESC);
      CREATE TABLE IF NOT EXISTS omnix_plus_refunds (
        charge_id TEXT PRIMARY KEY, payment_intent_id TEXT, user_id TEXT, amount_refunded BIGINT NOT NULL DEFAULT 0,
        fully_refunded BOOLEAN NOT NULL DEFAULT false, event_id TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS omnix_plus_disputes (
        dispute_id TEXT PRIMARY KEY, payment_intent_id TEXT, user_id TEXT, status TEXT NOT NULL,
        amount_minor BIGINT DEFAULT 0, currency TEXT, evidence_due_by TIMESTAMPTZ, event_id TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS omnix_plus_transactions (
        id BIGSERIAL PRIMARY KEY, event_id TEXT NOT NULL UNIQUE, user_id TEXT NOT NULL, plan_id TEXT,
        stripe_invoice_id TEXT, stripe_payment_intent_id TEXT, amount_minor BIGINT NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'XOF', status TEXT NOT NULL, invoice_url TEXT, receipt_url TEXT,
        created_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS omnix_plus_transactions_user_idx ON omnix_plus_transactions(user_id, created_at DESC);
      CREATE TABLE IF NOT EXISTS omnix_account_devices (
        user_id TEXT NOT NULL, device_id TEXT NOT NULL, name TEXT, first_seen TIMESTAMPTZ DEFAULT now(), last_seen TIMESTAMPTZ DEFAULT now(),
        PRIMARY KEY(user_id,device_id)
      );
      CREATE INDEX IF NOT EXISTS omnix_account_devices_seen_idx ON omnix_account_devices(user_id,last_seen DESC);
      CREATE TABLE IF NOT EXISTS omnix_media_activity (
        id BIGSERIAL PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, item_id TEXT, title TEXT, requested_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS omnix_media_activity_user_idx ON omnix_media_activity(user_id,requested_at DESC);
      CREATE TABLE IF NOT EXISTS omnix_account_controls (
        user_id TEXT PRIMARY KEY, suspended BOOLEAN NOT NULL DEFAULT false, reason TEXT, until_at TIMESTAMPTZ,
        updated_by TEXT, updated_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS omnix_plus_invoice_unique_idx ON omnix_plus_transactions(stripe_invoice_id) WHERE stripe_invoice_id IS NOT NULL;
      -- OMNIX IPTV : formules, abonnements et appareils (volontairement sans
      -- paiement branché pour l'instant) + suivi des droits de diffusion par
      -- chaîne, à remplir au fur et à mesure des accords obtenus.
      CREATE TABLE IF NOT EXISTS iptv_packages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(), code TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
        device_limit INT NOT NULL DEFAULT 1, price_minor BIGINT NOT NULL DEFAULT 0, currency TEXT NOT NULL DEFAULT 'XOF',
        period TEXT NOT NULL CHECK (period IN ('month','year')), features JSONB NOT NULL DEFAULT '[]',
        active BOOLEAN NOT NULL DEFAULT true, sort INT NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS iptv_subscriptions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id TEXT NOT NULL, package_id UUID NOT NULL REFERENCES iptv_packages(id),
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','past_due','canceled','expired')),
        started_at TIMESTAMPTZ, current_period_end TIMESTAMPTZ, cancel_at_period_end BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS iptv_subscriptions_user_idx ON iptv_subscriptions(user_id, status);
      CREATE TABLE IF NOT EXISTS iptv_devices (
        user_id TEXT NOT NULL, device_id TEXT NOT NULL, name TEXT,
        first_seen TIMESTAMPTZ DEFAULT now(), last_seen TIMESTAMPTZ DEFAULT now(),
        PRIMARY KEY (user_id, device_id)
      );
      CREATE TABLE IF NOT EXISTS iptv_licenses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(), channel_id TEXT REFERENCES tv_channels(id) ON DELETE CASCADE,
        rights_holder TEXT, territories TEXT[] NOT NULL DEFAULT '{}', valid_from DATE, valid_until DATE,
        live_allowed BOOLEAN NOT NULL DEFAULT false, replay_allowed BOOLEAN NOT NULL DEFAULT false, notes TEXT,
        created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS iptv_licenses_channel_idx ON iptv_licenses(channel_id);
    `);
    await this.pool.query(`
      INSERT INTO iptv_packages (code, name, device_limit, price_minor, currency, period, features, sort) VALUES
        ('starter','Starter',1,2500,'XOF','month','["1 appareil","Accès aux contenus autorisés du forfait"]',1),
        ('standard','Standard',2,4000,'XOF','month','["2 appareils","Assistance prioritaire"]',2),
        ('premium','Premium',3,6000,'XOF','month','["3 appareils","Assistance VIP","Fonctionnalités premium"]',3),
        ('annuel','Annuel',2,45000,'XOF','year','["Accès 12 mois","Renouvellement simplifié"]',4)
      ON CONFLICT (code) DO NOTHING;
    `);
    await this.pool.query('ALTER TABLE omnix_plus_subscriptions ADD COLUMN IF NOT EXISTS stripe_checkout_session_id TEXT');
    await this.pool.query('CREATE UNIQUE INDEX IF NOT EXISTS omnix_plus_checkout_session_unique_idx ON omnix_plus_subscriptions(stripe_checkout_session_id) WHERE stripe_checkout_session_id IS NOT NULL');
    // Chaînes personnelles (envoyées dans le compte d'un utilisateur) + traitement des demandes
    await this.pool.query('ALTER TABLE tv_channels ADD COLUMN IF NOT EXISTS owner_id TEXT');
    await this.pool.query('ALTER TABLE channel_requests ADD COLUMN IF NOT EXISTS processed_at TIMESTAMPTZ');
    await this.pool.query('ALTER TABLE channel_requests ADD COLUMN IF NOT EXISTS channel_id TEXT');
    // Colonnes de santé des chaînes TV (idempotent)
    await this.pool.query("ALTER TABLE tv_channels ADD COLUMN IF NOT EXISTS health TEXT DEFAULT 'unknown'");
    await this.pool.query('ALTER TABLE tv_channels ADD COLUMN IF NOT EXISTS last_error TEXT');
    await this.pool.query('ALTER TABLE tv_channels ADD COLUMN IF NOT EXISTS checked_at TIMESTAMPTZ');
    // Colonnes de santé du catalogue (idempotent)
    await this.pool.query('ALTER TABLE channels ADD COLUMN IF NOT EXISTS last_error TEXT');
    await this.pool.query('ALTER TABLE channels ADD COLUMN IF NOT EXISTS checked_at TIMESTAMPTZ');
    await this.pool.query("UPDATE channels SET status='unknown' WHERE status IS NULL OR status='active'");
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
    if (!isGroup && ids.length === 2) {
      const { rows } = await this.pool.query(
        `SELECT c.id FROM conversations c
         JOIN conversation_participants cp ON cp.conversation_id=c.id AND cp."left"=false
         WHERE c.is_group=false AND cp.user_id = ANY($1::text[])
         GROUP BY c.id HAVING COUNT(*) = 2
            AND BOOL_AND(cp.user_id = ANY($1::text[])) LIMIT 1`,
        [ids]
      );
      if (rows.length) {
        // Vérifie que la conversation ne contient exactement que ces deux participants.
        const cid = rows[0].id;
        const chk = await this.pool.query('SELECT COUNT(*)::int AS n FROM conversation_participants WHERE conversation_id=$1 AND "left"=false', [cid]);
        if (chk.rows[0]?.n === 2) return cid;
      }
    }
    const id = randomUUID();
    await this.pool.query('INSERT INTO conversations (id, is_group, name) VALUES ($1,$2,$3)', [id, !!isGroup, name || null]);
    for (const uid of ids) await this.pool.query('INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [id, uid]);
    await this.upsertUser({ id: creatorId, ...(members.find((m) => m.id === creatorId) || {}) });
    for (const m of members) await this.upsertUser(m);
    return id;
  }
  async buildView(uid, c) {
    const { rows: pr } = await this.pool.query('SELECT user_id, pinned, archived, "left", last_read_at FROM conversation_participants WHERE conversation_id=$1', [c.id]);
    const parts = pr.filter((p) => !p.left);
    // Profils des participants (nom/avatar) : sans cela, `otherUser` ne contenait que
    // { id } en Postgres et les conversations s'affichaient « Utilisateur ».
    const ids = parts.map((p) => p.user_id);
    let profiles = [];
    if (ids.length) {
      const { rows: ur } = await this.pool.query('SELECT id, username, first_name, last_name, avatar_url FROM omnix_users WHERE id = ANY($1::text[])', [ids]);
      profiles = ur;
    }
    const pmap = new Map(profiles.map((u) => [u.id, u]));
    const participants = parts.map((p) => {
      const u = pmap.get(p.user_id);
      return {
        id: p.user_id,
        username: u?.username ?? undefined,
        firstName: u?.first_name ?? undefined,
        lastName: u?.last_name ?? undefined,
        avatarUrl: u?.avatar_url ?? undefined,
      };
    });
    const otherUser = c.is_group ? null : (participants.find((u) => u.id !== uid) || null);
    // Aperçu et compteur non lus : uniquement les messages encore dans la fenêtre
    // éphémère (sinon un message expiré restait affiché comme dernier message).
    const ephSec = Number(c.ephemeral_seconds) || 0;
    const { rows: mr } = await this.pool.query(
      ephSec > 0
        ? "SELECT id, sender_id, content, attachment_mime, created_at, reply_to_id FROM messages WHERE conversation_id=$1 AND deleted=false AND created_at >= now() - ($2 * interval '1 second') ORDER BY created_at ASC"
        : 'SELECT id, sender_id, content, attachment_mime, created_at, reply_to_id FROM messages WHERE conversation_id=$1 AND deleted=false ORDER BY created_at ASC',
      ephSec > 0 ? [c.id, ephSec] : [c.id]
    );
    const msgs = mr;
    const last = msgs[msgs.length - 1] || null;
    const me = pr.find((p) => p.user_id === uid);
    const unread = last ? msgs.filter((m) => m.sender_id !== uid && (!me?.last_read_at || new Date(m.created_at) > new Date(me.last_read_at))).length : 0;
    return {
      id: c.id, isGroup: c.is_group, name: c.name, photoUrl: c.photo_url, participants, otherUser,
      pinned: me?.pinned || false,
      lastMessage: last ? { content: last.content || '', senderId: last.sender_id, createdAt: last.created_at, attachmentMime: last.attachment_mime || null } : null,
      unreadCount: unread, updatedAt: c.updated_at,
      ephemeralSeconds: Number(c.ephemeral_seconds) || 0,
    };
  }
  async listConversations(uid, { archived = false } = {}) {
    const { rows } = await this.pool.query(
      `SELECT c.* FROM conversations c JOIN conversation_participants cp ON cp.conversation_id=c.id WHERE cp.user_id=$1 AND cp."left"=false AND cp.archived=$2 ORDER BY c.updated_at DESC`,
      [uid, archived]
    );
    const out = [];
    for (const c of rows) out.push(await this.buildView(uid, c));
    return out;
  }
  async getConversation(uid, cid) {
    const { rows } = await this.pool.query('SELECT c.* FROM conversations c JOIN conversation_participants cp ON cp.conversation_id=c.id WHERE c.id=$1 AND cp.user_id=$2 AND cp."left"=false', [cid, uid]);
    if (!rows[0]) return null;
    const c = rows[0];
    const eph = Number(c.ephemeral_seconds) || 0;
    const { rows: mr } = await this.pool.query(
      eph > 0
        ? "SELECT id, sender_id, content, attachment_url, attachment_mime, created_at, reply_to_id FROM messages WHERE conversation_id=$1 AND deleted=false AND created_at >= now() - ($2 * interval '1 second') ORDER BY created_at ASC"
        : 'SELECT id, sender_id, content, attachment_url, attachment_mime, created_at, reply_to_id FROM messages WHERE conversation_id=$1 AND deleted=false ORDER BY created_at ASC',
      eph > 0 ? [cid, eph] : [cid]
    );
    const messages = mr.map((m) => ({ id: m.id, content: m.content, senderId: m.sender_id, createdAt: m.created_at, attachmentUrl: m.attachment_url, attachmentMime: m.attachment_mime, replyToId: m.reply_to_id }));
    return { conversation: await this.buildView(uid, c), messages };
  }
  async sendMessage(uid, cid, { content, replyToId, attachmentUrl, attachmentMime, createdAt } = {}) {
    if (!(await this.isParticipant(uid, cid))) throw new ApiError(403, 'Vous ne participez pas à cette conversation');
    const id = randomUUID();
    if (createdAt) {
      await this.pool.query(
        'INSERT INTO messages (id, conversation_id, sender_id, content, attachment_url, attachment_mime, reply_to_id, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [id, cid, uid, content || null, attachmentUrl || null, attachmentMime || null, replyToId || null, createdAt]
      );
    } else {
      await this.pool.query(
        'INSERT INTO messages (id, conversation_id, sender_id, content, attachment_url, attachment_mime, reply_to_id) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [id, cid, uid, content || null, attachmentUrl || null, attachmentMime || null, replyToId || null]
      );
    }
    // Messages éphémères : purge les messages sortis de la fenêtre.
    await this.pool.query(
      "DELETE FROM messages WHERE conversation_id=$1 AND created_at < now() - ((SELECT COALESCE(ephemeral_seconds,0) FROM conversations WHERE id=$1) * interval '1 second') AND (SELECT COALESCE(ephemeral_seconds,0) FROM conversations WHERE id=$1) > 0",
      [cid]
    );
    await this.pool.query('UPDATE conversations SET updated_at=now() WHERE id=$1', [cid]);
    return { id };
  }
  /** Conversation individuelle entre deux utilisateurs (pour l'export de portabilité). */
  async findDirectConversation(uid, otherId) {
    if (!otherId || otherId === uid) return null;
    const ids = [uid, otherId].sort();
    const { rows } = await this.pool.query(
      `SELECT c.id FROM conversations c
       JOIN conversation_participants cp ON cp.conversation_id=c.id AND cp."left"=false
       WHERE c.is_group=false AND cp.user_id = ANY($1::text[])
       GROUP BY c.id HAVING COUNT(*) = 2 LIMIT 1`,
      [ids]
    );
    return rows[0]?.id || null;
  }
  /** Vrai si l'utilisateur participe à la conversation (et ne l'a pas quittée). */
  async isParticipant(uid, cid) {
    const { rows } = await this.pool.query('SELECT 1 FROM conversation_participants WHERE conversation_id=$1 AND user_id=$2 AND "left"=false LIMIT 1', [cid, uid]);
    return !!rows.length;
  }
  async markRead(uid, cid) { await this.pool.query('UPDATE conversation_participants SET last_read_at=now() WHERE conversation_id=$1 AND user_id=$2', [cid, uid]); }
  async markUnread(uid, cid) { await this.pool.query('UPDATE conversation_participants SET last_read_at=NULL WHERE conversation_id=$1 AND user_id=$2', [cid, uid]); }
  async setPin(uid, cid, v) { await this.pool.query('UPDATE conversation_participants SET pinned=$3 WHERE conversation_id=$1 AND user_id=$2', [cid, uid, v]); }
  async setArchive(uid, cid, v) { await this.pool.query('UPDATE conversation_participants SET archived=$3 WHERE conversation_id=$1 AND user_id=$2', [cid, uid, v]); }
  async setEphemeral(cid, s) {
    await this.pool.query('UPDATE conversations SET ephemeral_seconds=$2 WHERE id=$1', [cid, s]);
    if (Number(s) > 0) {
      await this.pool.query(
        "DELETE FROM messages WHERE conversation_id=$1 AND created_at < now() - ($2 * interval '1 second')",
        [cid, Number(s)]
      );
    }
  }
  async renameGroup(cid, name) { await this.pool.query('UPDATE conversations SET name=$2 WHERE id=$1', [cid, name]); }
  async leaveGroup(uid, cid) { await this.pool.query('UPDATE conversation_participants SET "left"=true WHERE conversation_id=$1 AND user_id=$2', [cid, uid]); }
  async unreadCount(uid) {
    const { rows } = await this.pool.query(
      `SELECT c.id, m.created_at, cp.last_read_at FROM conversations c
       JOIN conversation_participants cp ON cp.conversation_id=c.id
       JOIN messages m ON m.conversation_id=c.id AND m.deleted=false AND m.sender_id<>$1
       WHERE cp.user_id=$1 AND cp."left"=false AND cp.archived=false
         AND (COALESCE(c.ephemeral_seconds,0) = 0 OR m.created_at >= now() - (c.ephemeral_seconds * interval '1 second'))`,
      [uid]
    );
    let n = 0;
    for (const r of rows) if (!r.last_read_at || new Date(r.created_at) > new Date(r.last_read_at)) n++;
    return n;
  }
  async listUsers() {
    if (process.env.OMNIX_AUTH === 'local') {
      const { rows } = await this.pool.query('SELECT id, username, first_name, last_name, avatar_media_id FROM omnix_accounts ORDER BY created_at DESC');
      return rows.map((r) => ({ id: r.id, username: r.username, firstName: r.first_name, lastName: r.last_name, avatarUrl: r.avatar_media_id ? `/omnix/media/${r.avatar_media_id}` : null, conversations: 0, activeDevices: 0, lastSeen: null, suspended: false, plusPlan: null, plusStatus: null }));
    }
    const { rows } = await this.pool.query(
      `SELECT u.id, u.username, u.first_name, u.last_name, u.avatar_url,
              (SELECT COUNT(*) FROM conversation_participants cp WHERE cp.user_id=u.id) AS conversations,
              (SELECT COUNT(*) FROM omnix_account_devices d WHERE d.user_id=u.id AND d.last_seen>now()-interval '10 minutes') AS active_devices,
              (SELECT MAX(d.last_seen) FROM omnix_account_devices d WHERE d.user_id=u.id) AS last_seen,
              COALESCE(ac.suspended,false) AS suspended, ps.plan_id AS plus_plan, ps.status AS plus_status
       FROM omnix_users u LEFT JOIN omnix_account_controls ac ON ac.user_id=u.id
       LEFT JOIN omnix_plus_subscriptions ps ON ps.user_id=u.id WHERE NOT (u.id = ANY($1::text[])) ORDER BY u.created_at DESC`, [superAdminIds()]
    );
    return rows.map((r) => ({ id: r.id, username: r.username, firstName: r.first_name, lastName: r.last_name, avatarUrl: r.avatar_url, conversations: Number(r.conversations) || 0, activeDevices: Number(r.active_devices) || 0, lastSeen: r.last_seen || null, suspended: !!r.suspended, plusPlan: r.plus_plan || null, plusStatus: r.plus_status || null }));
  }
  async touchDevice(uid, deviceId, name) {
    await this.upsertUser({ id: uid });
    await this.pool.query(`INSERT INTO omnix_account_devices (user_id,device_id,name) VALUES ($1,$2,$3)
      ON CONFLICT (user_id,device_id) DO UPDATE SET name=EXCLUDED.name,
      last_seen=CASE WHEN omnix_account_devices.last_seen < now()-interval '60 seconds' THEN now() ELSE omnix_account_devices.last_seen END`, [uid, deviceId, String(name || 'Web').slice(0,80)]);
  }
  async logMediaActivity(uid, kind, itemId, title) {
    const { rows } = await this.pool.query('INSERT INTO omnix_media_activity (user_id,kind,item_id,title) VALUES ($1,$2,$3,$4) RETURNING user_id,kind,item_id,title,requested_at', [uid, kind, String(itemId || '').slice(0,160), String(title || '').slice(0,240)]);
    return rows[0];
  }
  async getAccountControl(uid) {
    const { rows } = await this.pool.query('SELECT user_id,suspended,reason,until_at,updated_by,updated_at FROM omnix_account_controls WHERE user_id=$1', [uid]);
    const r = rows[0]; return r ? { userId:r.user_id,suspended:r.suspended,reason:r.reason,until:r.until_at,updatedBy:r.updated_by,updatedAt:r.updated_at } : { userId:uid,suspended:false,reason:null,until:null };
  }
  async setAccountControl(uid, control, adminId) {
    const { rows } = await this.pool.query(`INSERT INTO omnix_account_controls (user_id,suspended,reason,until_at,updated_by)
      VALUES ($1,$2,$3,$4,$5) ON CONFLICT (user_id) DO UPDATE SET suspended=EXCLUDED.suspended,reason=EXCLUDED.reason,
      until_at=EXCLUDED.until_at,updated_by=EXCLUDED.updated_by,updated_at=now() RETURNING *`,
    [uid,!!control.suspended,control.suspended?String(control.reason||'').slice(0,500):null,control.suspended&&control.until?new Date(control.until):null,adminId]);
    const r=rows[0]; return { userId:r.user_id,suspended:r.suspended,reason:r.reason,until:r.until_at,updatedBy:r.updated_by,updatedAt:r.updated_at };
  }
  async getAdminUserDetail(uid) {
    const [u,d,m,s,c,v,cr,pay,conv,msgs] = await Promise.all([
      this.pool.query('SELECT id,username,first_name,last_name,avatar_url,created_at FROM omnix_users WHERE id=$1',[uid]),
      this.pool.query('SELECT device_id,name,first_seen,last_seen,(last_seen>now()-interval \'10 minutes\') AS active FROM omnix_account_devices WHERE user_id=$1 ORDER BY last_seen DESC',[uid]),
      this.pool.query('SELECT kind,item_id,title,requested_at FROM omnix_media_activity WHERE user_id=$1 ORDER BY requested_at DESC LIMIT 100',[uid]),
      this.pool.query('SELECT plan_id,status,started_at,current_period_end,cancel_at_period_end,lifetime FROM omnix_plus_subscriptions WHERE user_id=$1',[uid]),
      this.pool.query('SELECT suspended,reason,until_at,updated_by,updated_at FROM omnix_account_controls WHERE user_id=$1',[uid]),
      this.pool.query('SELECT id,name,grp FROM tv_channels WHERE owner_id=$1 ORDER BY name',[uid]),
      this.pool.query('SELECT COUNT(*)::int AS n FROM channel_requests WHERE requester_id=$1',[uid]),
      this.pool.query('SELECT plan_id,amount_minor,currency,status,invoice_url,created_at FROM omnix_plus_transactions WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50',[uid]),
      this.pool.query('SELECT COUNT(DISTINCT conversation_id)::int AS n FROM conversation_participants WHERE user_id=$1',[uid]),
      this.pool.query('SELECT COUNT(*)::int AS n FROM messages WHERE sender_id=$1',[uid]),
    ]);
    if(!u.rows[0]) return null;
    const r=u.rows[0], control=c.rows[0]||{};
    return { user:{id:r.id,username:r.username,firstName:r.first_name,lastName:r.last_name,avatarUrl:r.avatar_url,createdAt:r.created_at}, devices:d.rows, activeDevices:d.rows.filter(x=>x.active).length,
      mediaActivity:m.rows, subscription:s.rows[0]||null, control:{userId:uid,suspended:!!control.suspended,reason:control.reason||null,until:control.until_at||null,updatedBy:control.updated_by||null,updatedAt:control.updated_at||null},
      library:{personalChannels:v.rows,channelRequests:Number(cr.rows[0]?.n)||0}, transactions:pay.rows,
      usage:{conversations:Number(conv.rows[0]?.n)||0,messagesSent:Number(msgs.rows[0]?.n)||0} };
  }
  async listPlusPayments() {
    const [totals,items,disputes] = await Promise.all([
      this.pool.query(`SELECT COUNT(*) FILTER (WHERE status='paid')::int AS accepted, COUNT(*) FILTER (WHERE status IN ('failed','declined','rejected','payment_failed'))::int AS failed,
        COUNT(*) FILTER (WHERE status='refunded')::int AS refunded, COALESCE(SUM(amount_minor) FILTER (WHERE status='paid'),0)::bigint AS gross_minor,
        MIN(currency) FILTER (WHERE status='paid') AS currency FROM omnix_plus_transactions`),
      this.pool.query(`SELECT t.id,t.user_id,u.username,u.first_name,u.last_name,t.plan_id,t.amount_minor,t.currency,t.status,t.invoice_url,t.receipt_url,t.created_at,
        EXISTS(SELECT 1 FROM omnix_plus_disputes d WHERE d.payment_intent_id=t.stripe_payment_intent_id AND d.status NOT IN ('won','warning_closed')) AS disputed
        FROM omnix_plus_transactions t LEFT JOIN omnix_users u ON u.id=t.user_id ORDER BY t.created_at DESC LIMIT 300`),
      this.pool.query("SELECT COUNT(*)::int AS n FROM omnix_plus_disputes WHERE status NOT IN ('won','warning_closed')"),
    ]);
    const t=totals.rows[0]||{};
    const failedCount=items.rows.filter((r)=>['failed','declined','rejected','payment_failed'].includes(String(r.status||'').toLowerCase())).length;
    return { totals:{accepted:Number(t.accepted)||0,failed:failedCount,refunded:Number(t.refunded)||0,disputed:Number(disputes.rows[0]?.n)||0,grossMinor:Number(t.gross_minor)||0,currency:t.currency||null}, items:items.rows };
  }
  // --- Chaînes TV (backend OMNIX) ------------------------------------------
  static pgChannel(r) {
    return {
      id: r.id, name: r.name, group: r.grp || 'Autres', logo: r.logo || null, playUrl: r.play_url,
      active: r.active !== false, sort: Number(r.sort) || 0, ownerId: r.owner_id || null,
      health: r.health || 'unknown', lastError: r.last_error || null,
      checkedAt: r.checked_at instanceof Date ? r.checked_at.toISOString() : (r.checked_at || null),
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
      updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : r.updated_at,
    };
  }
  async listChannels({ group, includeInactive = false, ownerId = null } = {}) {
    const conds = []; const params = [];
    if (!includeInactive) conds.push('active=true');
    if (ownerId) { params.push(ownerId); conds.push(`(owner_id IS NULL OR owner_id=$${params.length})`); }
    else conds.push('owner_id IS NULL');
    if (group) { params.push(group); conds.push(`COALESCE(NULLIF(grp,''),'Autres')=$${params.length}`); }
    const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
    const { rows } = await this.pool.query(`SELECT * FROM tv_channels ${where}`, params);
    return rows.map((r) => PgStore.pgChannel(r)).sort((a, b) => cmpChannelName(a.name, b.name));
  }
  async getChannel(id) {
    const { rows } = await this.pool.query('SELECT * FROM tv_channels WHERE id=$1', [id]);
    return rows[0] ? PgStore.pgChannel(rows[0]) : null;
  }
  async findChannelByUrl(playUrl) {
    const { rows } = await this.pool.query('SELECT * FROM tv_channels WHERE play_url=$1 ORDER BY (owner_id IS NOT NULL), created_at LIMIT 1', [playUrl]);
    return rows[0] ? PgStore.pgChannel(rows[0]) : null;
  }
  async createChannel({ name, group = 'Autres', logo = null, playUrl, active = true, sort = 0, ownerId = null }) {
    if (!ownerId) {
      const glob = await this.pool.query('SELECT * FROM tv_channels WHERE owner_id IS NULL AND play_url=$1 LIMIT 1', [playUrl]);
      if (glob.rows.length) return PgStore.pgChannel(glob.rows[0]);
    }
    if (ownerId) {
      const dup = await this.pool.query('SELECT * FROM tv_channels WHERE owner_id=$1 AND play_url=$2 LIMIT 1', [ownerId, playUrl]);
      if (dup.rows.length) return PgStore.pgChannel(dup.rows[0]);
      const glob = await this.pool.query('SELECT * FROM tv_channels WHERE owner_id IS NULL AND play_url=$1 LIMIT 1', [playUrl]);
      if (glob.rows.length) return PgStore.pgChannel(glob.rows[0]);
    }
    const id = randomUUID();
    await this.pool.query(
      'INSERT INTO tv_channels (id, name, grp, logo, play_url, active, sort, owner_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [id, name, group || 'Autres', logo || null, playUrl, active !== false, Number(sort) || 0, ownerId || null]
    );
    return await this.getChannel(id);
  }
  async bulkCreateChannels(list = []) {
    const { rows } = await this.pool.query('SELECT play_url FROM tv_channels');
    const seen = new Set(rows.map((r) => r.play_url));
    let added = 0;
    for (const it of list) {
      if (!it || !it.playUrl || seen.has(it.playUrl)) continue;
      seen.add(it.playUrl);
      await this.createChannel(it);
      added++;
    }
    return added;
  }
  async updateChannel(id, patch = {}) {
    const cur = await this.getChannel(id); if (!cur) return null;
    const next = {
      name: patch.name !== undefined ? patch.name : cur.name,
      group: patch.group !== undefined ? (patch.group || 'Autres') : cur.group,
      logo: patch.logo !== undefined ? patch.logo : cur.logo,
      playUrl: patch.playUrl !== undefined ? patch.playUrl : cur.playUrl,
      active: patch.active !== undefined ? patch.active : cur.active,
      sort: patch.sort !== undefined ? patch.sort : cur.sort,
    };
    await this.pool.query(
      'UPDATE tv_channels SET name=$2, grp=$3, logo=$4, play_url=$5, active=$6, sort=$7, updated_at=now() WHERE id=$1',
      [id, next.name, next.group, next.logo, next.playUrl, next.active, next.sort]
    );
    return await this.getChannel(id);
  }
  async deleteChannel(id) {
    const r = await this.pool.query('DELETE FROM tv_channels WHERE id=$1', [id]);
    return (r.rowCount || 0) > 0;
  }
  async clearChannels() {
    const r = await this.pool.query('DELETE FROM tv_channels');
    return r.rowCount || 0;
  }
  async checkChannelHealth(id) {
    const c = await this.getChannel(id); if (!c) throw new ApiError(404, 'Chaîne introuvable');
    const r = await probeHealthUrl(c.playUrl);
    const health = r.ok ? 'working' : 'broken';
    await this.pool.query('UPDATE tv_channels SET health=$2, last_error=$3, checked_at=now(), updated_at=now() WHERE id=$1',
      [id, health, r.ok ? null : (r.error || 'Erreur inconnue')]);
    return await this.getChannel(id);
  }
  async checkAllChannelHealth(opts = {}) {
    const { budgetMs = 7000, concurrency = 8 } = opts;
    const started = Date.now();
    let items;
    if (Array.isArray(opts.ids) && opts.ids.length) {
      const { rows } = await this.pool.query('SELECT * FROM tv_channels WHERE id = ANY($1::text[])', [opts.ids]);
      items = rows.map((r) => PgStore.pgChannel(r));
    } else {
      items = await this.listChannels({ includeInactive: true });
      const off = Math.max(0, Number(opts.offset) || 0);
      items = opts.limit ? items.slice(off, off + Math.max(1, Number(opts.limit) || 1)) : items.slice(off);
    }
    const cnt = await this.pool.query('SELECT COUNT(*)::int AS n FROM tv_channels');
    const summary = { checked: 0, working: 0, broken: 0, unavailable: 0, unknown: 0, remaining: 0, total: Number(cnt.rows[0]?.n) || items.length };
    let i = 0;
    const worker = async () => {
      while (i < items.length) {
        if (Date.now() - started > budgetMs) { summary.remaining = items.length - i; return; }
        const c = items[i++];
        const r = await probeHealthUrl(c.playUrl);
        const health = r.ok ? 'working' : 'broken';
        await this.pool.query('UPDATE tv_channels SET health=$2, last_error=$3, checked_at=now(), updated_at=now() WHERE id=$1',
          [c.id, health, r.ok ? null : (r.error || 'Erreur inconnue')]);
        summary.checked++; summary[health] = (summary[health] || 0) + 1;
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, () => worker()));
    return summary;
  }
  /** Amorce le catalogue par défaut UNE SEULE FOIS (jamais après un vidage volontaire). */
  async ensureSeeded(defaults = [], { force = false } = {}) {
    // Verrou consultatif + claim atomique du drapeau : deux lambdas qui démarrent en
    // même temps ne peuvent pas semer deux fois (INSERT ... ON CONFLICT DO NOTHING
    // affecte 1 ligne au seul gagnant).
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtext('omnix_channels_seed'))");
      const claimed = await client.query(
        "INSERT INTO settings (key, value) VALUES ('channels_seeded', $1) ON CONFLICT (key) DO UPDATE SET value=$1 WHERE settings.value IS DISTINCT FROM $1 RETURNING key",
        [JSON.stringify(true)]
      );
      const win = force || claimed.rowCount > 0;
      let added = 0;
      if (win) {
        const cnt = await client.query('SELECT COUNT(*) AS n FROM tv_channels');
        if (Number(cnt.rows[0]?.n) === 0) {
          const seen = new Set();
          for (const it of defaults) {
            if (!it || !it.playUrl || seen.has(it.playUrl)) continue;
            seen.add(it.playUrl);
            await client.query(
              'INSERT INTO tv_channels (id, name, grp, logo, play_url, active, sort) VALUES ($1,$2,$3,$4,$5,$6,$7)',
              [randomUUID(), it.name, it.group || 'Autres', it.logo || null, it.playUrl, it.active !== false, Number(it.sort) || 0]
            );
            added++;
          }
        }
      }
      await client.query('COMMIT');
      return added;
    } catch (e) {
      try { await client.query('ROLLBACK'); } catch {}
      throw e;
    } finally {
      client.release();
    }
  }
  /** Applique une fois par version les corrections d'URL du catalogue (transaction + verrou). */
  async applyCatalogFixes(version = CATALOG_VERSION, fixes = CATALOG_URL_FIXES, remove = CATALOG_URL_REMOVE, adds = CATALOG_URL_ADD, renames = CATALOG_RENAMES, logos = CATALOG_LOGO_FIXES) {
    const cur = await this.pool.query("SELECT value FROM settings WHERE key='catalog_version'");
    if (cur.rows.length && Number(cur.rows[0].value?.v ?? cur.rows[0].value) >= version) return 0;
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtext('omnix_catalog_fixes'))");
      const again = await client.query("SELECT value FROM settings WHERE key='catalog_version'");
      if (again.rows.length && Number(again.rows[0].value?.v ?? again.rows[0].value) >= version) { await client.query('COMMIT'); return 0; }
      let n = 0;
      for (const f of fixes) {
        const dup = await client.query('SELECT 1 FROM tv_channels WHERE play_url=$1 LIMIT 1', [f.to]);
        if (dup.rows.length) { await client.query('DELETE FROM tv_channels WHERE play_url=$1', [f.from]); n += 1; continue; }
        const r = await client.query('UPDATE tv_channels SET play_url=$2, updated_at=now() WHERE play_url=$1', [f.from, f.to]);
        n += r.rowCount || 0;
      }
      for (const u of remove) {
        const r = await client.query('DELETE FROM tv_channels WHERE play_url=$1', [u]);
        n += r.rowCount || 0;
      }
      for (const r of (renames || [])) {
        if (!r || !r.playUrl || !r.name) continue;
        const u = await client.query('UPDATE tv_channels SET name=$2, updated_at=now() WHERE play_url=$1 AND name<>$2', [r.playUrl, r.name]);
        n += u.rowCount || 1;
      }
      for (const [url, logo] of Object.entries(logos || {})) {
        if (!url || !logo) continue;
        const u = await client.query('UPDATE tv_channels SET logo=$2, updated_at=now() WHERE play_url=$1 AND (logo IS NULL OR logo=$3) AND logo IS DISTINCT FROM $2', [url, logo, logo]);
        n += u.rowCount || 0;
      }
      for (const a of (adds || [])) {
        if (!a || !a.playUrl) continue;
        const ex = await client.query('SELECT 1 FROM tv_channels WHERE play_url=$1 LIMIT 1', [a.playUrl]);
        if (ex.rows.length) continue;
        await client.query(
          "INSERT INTO tv_channels (id, name, grp, logo, play_url, active, sort, health) VALUES ($1,$2,$3,$4,$5,$6,$7,'unknown')",
          [randomUUID(), a.name, a.group || 'Autres', a.logo || null, a.playUrl, a.active !== false, Number(a.sort) || 0]
        );
        n++;
      }
      await client.query(
        "INSERT INTO settings (key, value) VALUES ('catalog_version', $1) ON CONFLICT (key) DO UPDATE SET value=$1",
        [JSON.stringify(version)]
      );
      await client.query('COMMIT');
      return n;
    } catch (e) {
      try { await client.query('ROLLBACK'); } catch {}
      throw e;
    } finally {
      client.release();
    }
  }

  async stats() {
    // Mode comptes propres (OMNIX_AUTH=local) : les comptes vivent dans omnix_accounts.
    const u = process.env.OMNIX_AUTH === 'local'
      ? await this.pool.query('SELECT COUNT(*) AS n FROM omnix_accounts')
      : await this.pool.query('SELECT COUNT(*) AS n FROM omnix_users WHERE NOT (id = ANY($1::text[]))', [superAdminIds()]);
    const c = await this.pool.query('SELECT COUNT(*) AS n FROM conversations');
    const m = await this.pool.query('SELECT COUNT(*) AS n FROM messages');
    const b = await this.pool.query('SELECT COUNT(*) AS n FROM broadcasts');
    const tv = await this.pool.query('SELECT COUNT(*) AS n FROM tv_channels');
    const vd = await this.pool.query('SELECT COUNT(*) AS n FROM vod_items').catch(() => ({ rows: [{ n: 0 }] }));
    // Abonnements IPTV : aucun paiement branché pour l'instant, donc pas de
    // "revenus" à afficher ici (ce serait inventer un chiffre) — seulement
    // des comptages réels par statut, honnêtes avec ce qui existe vraiment.
    const iptv = await this.pool.query(
      `SELECT status, COUNT(*) AS n FROM iptv_subscriptions GROUP BY status`
    ).catch(() => ({ rows: [] }));
    const iptvSubscriptions = { active: 0, pending: 0, past_due: 0, canceled: 0, expired: 0 };
    for (const r of iptv.rows) if (r.status in iptvSubscriptions) iptvSubscriptions[r.status] = Number(r.n);
    return { users: Number(u.rows[0].n), conversations: Number(c.rows[0].n), messages: Number(m.rows[0].n), broadcasts: Number(b.rows[0].n), channels: Number(tv.rows[0].n), vod: Number(vd.rows[0].n), iptvSubscriptions, storage: 'postgres', storageError: _storageError };
  }
  async recentActivity(limit = 20) {
    const { rows } = await this.pool.query(
      `SELECT m.id, m.conversation_id, m.sender_id, m.content, m.created_at,
              c.is_group, c.name AS conv_name,
              u.first_name, u.last_name, u.username
       FROM messages m
       JOIN conversations c ON c.id = m.conversation_id
       LEFT JOIN omnix_users u ON u.id = m.sender_id
       WHERE m.deleted=false AND m.content IS NOT NULL AND m.content <> '' AND NOT (m.sender_id = ANY($2::text[]))
       ORDER BY m.created_at DESC LIMIT $1`,
      [limit, superAdminIds()]
    );
    return rows;
  }
  async listBroadcasts() { const { rows } = await this.pool.query('SELECT * FROM broadcasts ORDER BY created_at DESC'); return rows; }
  async metrics(days = 14) {
    const now = new Date(); const labels = [];
    for (let i = days - 1; i >= 0; i--) { const d = new Date(now); d.setDate(d.getDate() - i); labels.push(ymd(d)); }
    const { rows: mr } = await this.pool.query(
      `SELECT TO_CHAR(created_at,'MM-DD') AS d, COUNT(*)::int AS n FROM messages WHERE created_at >= CURRENT_DATE - $1::int AND NOT (sender_id = ANY($2::text[])) GROUP BY d ORDER BY d`, [days, superAdminIds()]);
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

  // --- Catalogue "versions" (originale / française) — table `channels` ---
  async listChannelCatalog() { const { rows } = await this.pool.query('SELECT * FROM channels'); return rows.sort((a, b) => cmpChannelName(a.name || a.channel_name, b.name || b.channel_name)); }
  /** Parité admin → utilisateurs : une entrée du catalogue « versions » est aussi
   *  publiée dans `tv_channels` (chaîne TV live visible côté users). Idempotent par URL. */
  async mirrorCatalogToChannels(c) {
    if (!c) return 0;
    const url = c.french_url || c.original_url || null;
    if (!url) return 0;
    const name = String(c.name || '').trim() || 'Chaîne';
    const group = String(c.category || '').trim() || 'Autres';
    const ex = await this.pool.query('SELECT id FROM tv_channels WHERE play_url=$1 LIMIT 1', [url]);
    if (ex.rows.length) {
      const r = await this.pool.query('UPDATE tv_channels SET name=$2, grp=$3, updated_at=now() WHERE id=$1 AND (name IS DISTINCT FROM $2 OR grp IS DISTINCT FROM $3)', [ex.rows[0].id, name, group]);
      return r.rowCount || 0;
    }
    const ins = await this.pool.query(
      'INSERT INTO tv_channels (id, name, grp, logo, play_url, active, sort) SELECT $1,$2,$3,$4,$5,$6,$7 WHERE NOT EXISTS (SELECT 1 FROM tv_channels WHERE play_url=$5)',
      [randomUUID(), name, group, null, url, true, 0]
    );
    return ins.rowCount || 0;
  }
  async syncCatalogToChannels() {
    const { rows } = await this.pool.query('SELECT * FROM channels');
    let n = 0;
    for (const c of rows) n += await this.mirrorCatalogToChannels(c);
    return n;
  }
  /** Réécrit le champ `sort` de toutes les chaînes selon l'ordre alphabétique. */
  async sortChannelsAlphabetically() {
    const r = await this.pool.query(
      `UPDATE tv_channels t SET sort = s.rn, updated_at = now()
       FROM (SELECT id, row_number() OVER (ORDER BY lower(name) ASC) AS rn FROM tv_channels) s
       WHERE t.id = s.id`
    );
    return r.rowCount || 0;
  }
  async createChannelCatalog(b) {
    const id = randomUUID();
    await this.pool.query('INSERT INTO channels (id,name,category,original_url,french_url,has_original,has_french,status,last_error,checked_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
      [id, b.name || null, b.category || null, b.originalUrl || null, b.frenchUrl || null, !!b.originalUrl, !!b.frenchUrl, b.status || 'unknown', null, null]);
    try { await this.mirrorCatalogToChannels({ name: b.name, category: b.category, original_url: b.originalUrl || null, french_url: b.frenchUrl || null }); } catch {}
    return id;
  }
  async updateChannelCatalog(id, patch) {
    const prev = (await this.pool.query('SELECT original_url, french_url FROM channels WHERE id=$1', [id])).rows[0];
    const prevUrl = prev ? (prev.french_url || prev.original_url || null) : null;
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
    const nextUrl = rows[0] ? (rows[0].french_url || rows[0].original_url || null) : null;
    if (prevUrl && prevUrl !== nextUrl) { try { await this.pool.query('DELETE FROM tv_channels WHERE play_url=$1', [prevUrl]); } catch {} }
    try { await this.mirrorCatalogToChannels(rows[0]); } catch {}
    return rows[0];
  }
  async deleteChannelCatalog(id) {
    const cur = await this.pool.query('SELECT * FROM channels WHERE id=$1', [id]);
    await this.pool.query('DELETE FROM channels WHERE id=$1', [id]);
    const url = cur.rows[0] && (cur.rows[0].french_url || cur.rows[0].original_url);
    if (url) { try { await this.pool.query('DELETE FROM tv_channels WHERE play_url=$1', [url]); } catch {} }
    return { ok: true };
  }
  async checkChannelCatalog(id) {
    const { rows } = await this.pool.query('SELECT * FROM channels WHERE id=$1', [id]);
    const c = rows[0]; if (!c) throw new ApiError(404, 'Chaîne introuvable');
    const h = await evaluateChannelHealth(c);
    await this.pool.query('UPDATE channels SET status=$2, last_error=$3, checked_at=$4 WHERE id=$1', [id, h.status, h.last_error, h.checked_at]);
    return { ...c, ...h };
  }
  async checkAllChannelCatalog() {
    const { rows } = await this.pool.query('SELECT * FROM channels');
    const summary = { checked: 0, working: 0, broken: 0, unavailable: 0, unknown: 0 };
    for (const c of rows) {
      const h = await evaluateChannelHealth(c);
      await this.pool.query('UPDATE channels SET status=$2, last_error=$3, checked_at=$4 WHERE id=$1', [c.id, h.status, h.last_error, h.checked_at]);
      summary.checked++; summary[h.status] = (summary[h.status] || 0) + 1;
    }
    return summary;
  }

  // --- Demandes de chaînes ---
  async listChannelRequests() { const { rows } = await this.pool.query('SELECT * FROM channel_requests ORDER BY created_at DESC'); return rows; }
  async listChannelRequestsFor(uid) {
    const { rows } = await this.pool.query('SELECT * FROM channel_requests WHERE requester_id=$1 ORDER BY created_at DESC', [uid]);
    return rows;
  }
  async listPersonalChannels(uid) {
    const { rows } = await this.pool.query(
      `SELECT DISTINCT ON (c.play_url) c.* FROM tv_channels c
       LEFT JOIN channel_requests r ON r.channel_id = c.id AND r.requester_id=$1 AND r.status='approved'
       WHERE c.owner_id=$1 OR (r.id IS NOT NULL AND r.requester_id=$1)
       ORDER BY c.play_url, (c.owner_id IS NULL)`,
      [uid]
    );
    return rows.map((r) => this.pgChannel(r)).sort((a, b) => cmpChannelName(a.name, b.name));
  }
  async createChannelRequest({ channelName, requestedUrl, note, language, requesterId }) {
    const id = randomUUID();
    await this.pool.query('INSERT INTO channel_requests (id,channel_name,requested_url,note,language,requester_id,status) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [id, channelName || null, requestedUrl || null, note || null, language || 'original', requesterId || null, 'pending']);
    return id;
  }
  async setChannelRequestStatus(id, status, extra = {}) {
    await this.pool.query('UPDATE channel_requests SET status=$2, processed_at=now() WHERE id=$1', [id, status]);
    if (extra.url) await this.pool.query('UPDATE channel_requests SET requested_url=$2 WHERE id=$1', [id, String(extra.url)]);
    const { rows } = await this.pool.query('SELECT * FROM channel_requests WHERE id=$1', [id]);
    const r = rows[0];
    // Parité admin → utilisateurs : une demande approuvée avec URL devient une chaîne live,
    // et est envoyée dans le compte du demandeur (chaîne personnelle `owner_id`).
    if (r && status === 'approved' && r.requested_url) {
      const url = String(r.requested_url).trim();
      if (/^https?:\/\//i.test(url)) {
        const ex = await this.pool.query('SELECT * FROM tv_channels WHERE play_url=$1 AND owner_id IS NULL LIMIT 1', [url]);
        let channelId = null;
        if (!ex.rows.length) {
          try {
            const ch = await this.createChannel({ name: String(r.channel_name || '').trim() || 'Chaîne', group: 'Autres', playUrl: url, active: true, sort: 0 });
            channelId = ch?.id || null;
          } catch {}
        } else channelId = ex.rows[0].id;
        if (channelId) await this.pool.query('UPDATE channel_requests SET channel_id=$2 WHERE id=$1', [id, channelId]);
      }
    }
    const again = await this.pool.query('SELECT * FROM channel_requests WHERE id=$1', [id]);
    return again.rows[0] || r;
  }

  // --- Documents génériques (marketplace, communautés, stockage, signalisation d'appels) ---
  async docList(collection) {
    const { rows } = await this.pool.query('SELECT id, data, created_at, updated_at FROM omnix_docs WHERE collection=$1', [collection]);
    return rows.map((r) => ({ ...(r.data || {}), id: r.id, createdAt: r.created_at, updatedAt: r.updated_at }));
  }
  async docGet(collection, id) {
    const { rows } = await this.pool.query('SELECT id, data, created_at, updated_at FROM omnix_docs WHERE collection=$1 AND id=$2', [collection, id]);
    if (!rows[0]) return null;
    return { ...(rows[0].data || {}), id: rows[0].id, createdAt: rows[0].created_at, updatedAt: rows[0].updated_at };
  }
  async docPut(collection, id, data) {
    const cur = await this.docGet(collection, id);
    const merged = { ...(cur || {}), ...data };
    delete merged.id; delete merged.createdAt; delete merged.updatedAt;
    await this.pool.query(
      'INSERT INTO omnix_docs (collection, id, data) VALUES ($1,$2,$3) ON CONFLICT (collection, id) DO UPDATE SET data=$3, updated_at=now()',
      [collection, id, JSON.stringify(merged)]
    );
    return await this.docGet(collection, id);
  }
  async docDelete(collection, id) {
    const r = await this.pool.query('DELETE FROM omnix_docs WHERE collection=$1 AND id=$2', [collection, id]);
    return (r.rowCount || 0) > 0;
  }

  // --- Musique (classique, concerts, livres audio) ---
  static pgMusic(r) {
    return {
      id: r.id, archiveId: r.archive_id, title: r.title, artist: r.artist || null, category: r.category || 'Classique',
      license: r.license || null, description: r.description || null, active: r.active !== false, sort: Number(r.sort) || 0,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
      updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : r.updated_at,
    };
  }
  async listMusic({ category, q, includeInactive = false } = {}) {
    const conds = []; const params = [];
    if (!includeInactive) conds.push('active=true');
    if (category) { params.push(category); conds.push(`category=$${params.length}`); }
    if (q) { params.push(`%${String(q)}%`); conds.push(`(title ILIKE $${params.length} OR COALESCE(artist,'') ILIKE $${params.length} OR COALESCE(description,'') ILIKE $${params.length})`); }
    const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
    const { rows } = await this.pool.query(`SELECT * FROM music_items ${where} ORDER BY sort ASC, title ASC`, params);
    return rows.map((r) => PgStore.pgMusic(r));
  }
  async getMusic(id) {
    const { rows } = await this.pool.query('SELECT * FROM music_items WHERE id=$1', [id]);
    return rows[0] ? PgStore.pgMusic(rows[0]) : null;
  }
  async findMusicByArchive(archiveId) {
    const { rows } = await this.pool.query('SELECT * FROM music_items WHERE archive_id=$1 LIMIT 1', [archiveId]);
    return rows[0] ? PgStore.pgMusic(rows[0]) : null;
  }
  async createMusic({ archiveId, title, artist = null, category = 'Classique', license = null, description = null, active = true, sort = 0 }) {
    if (await this.findMusicByArchive(archiveId)) throw new ApiError(409, 'Cet album est déjà au catalogue musique');
    const id = randomUUID();
    await this.pool.query(
      'INSERT INTO music_items (id, archive_id, title, artist, category, license, description, active, sort) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
      [id, archiveId, title, artist || null, category || 'Classique', license || null, description || null, active !== false, Number(sort) || 0]
    );
    return await this.getMusic(id);
  }
  async deleteMusic(id) {
    const r = await this.pool.query('DELETE FROM music_items WHERE id=$1', [id]);
    return (r.rowCount || 0) > 0;
  }
  async ensureMusicSeeded(defaults = [], version = 1) {
    const cur = await this.pool.query("SELECT value FROM settings WHERE key='music_catalog_version'");
    if (cur.rows.length && Number(cur.rows[0].value?.v ?? cur.rows[0].value) >= version) return 0;
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtext('omnix_music_seed'))");
      let added = 0;
      for (const it of defaults) {
        if (!it || !it.archiveId || !it.title) continue;
        const ex = await client.query('SELECT 1 FROM music_items WHERE archive_id=$1 LIMIT 1', [it.archiveId]);
        if (ex.rows.length) continue;
        await client.query(
          'INSERT INTO music_items (id, archive_id, title, artist, category, license, description, active, sort) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
          [randomUUID(), it.archiveId, it.title, it.artist || null, it.category || 'Classique', it.license || null, it.description || null, it.active !== false, Number(it.sort) || 0]
        );
        added++;
      }
      await client.query("INSERT INTO settings (key, value) VALUES ('music_catalog_version', $1) ON CONFLICT (key) DO UPDATE SET value=$1", [JSON.stringify(version)]);
      await client.query('COMMIT');
      return added;
    } catch (e) {
      try { await client.query('ROLLBACK'); } catch {}
      throw e;
    } finally { client.release(); }
  }

  // --- VOD (films / séries / animation / anime / classiques 18+) -------------
  static pgVod(r) {
    return {
      id: r.id, archiveId: r.archive_id, title: r.title, category: r.category || 'Films',
      kind: r.kind || 'movie', year: r.year ? Number(r.year) : null, license: r.license || null,
      description: r.description || null, active: r.active !== false, sort: Number(r.sort) || 0,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
      updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : r.updated_at,
    };
  }
  async listVod({ category, q, includeInactive = false } = {}) {
    const conds = []; const params = [];
    if (!includeInactive) conds.push('active=true');
    if (category) { params.push(category); conds.push(`category=$${params.length}`); }
    if (q) { params.push(`%${String(q)}%`); conds.push(`(title ILIKE $${params.length} OR COALESCE(description,'') ILIKE $${params.length})`); }
    const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
    const { rows } = await this.pool.query(`SELECT * FROM vod_items ${where} ORDER BY sort ASC, title ASC`, params);
    return rows.map((r) => PgStore.pgVod(r));
  }
  async getVod(id) {
    const { rows } = await this.pool.query('SELECT * FROM vod_items WHERE id=$1', [id]);
    return rows[0] ? PgStore.pgVod(rows[0]) : null;
  }
  async findVodByArchive(archiveId) {
    const { rows } = await this.pool.query('SELECT * FROM vod_items WHERE archive_id=$1 LIMIT 1', [archiveId]);
    return rows[0] ? PgStore.pgVod(rows[0]) : null;
  }
  async createVod({ archiveId, title, category = 'Films', kind = 'movie', year = null, license = null, description = null, active = true, sort = 0 }) {
    if (await this.findVodByArchive(archiveId)) throw new ApiError(409, 'Cette œuvre est déjà au catalogue VOD');
    const id = randomUUID();
    await this.pool.query(
      'INSERT INTO vod_items (id, archive_id, title, category, kind, year, license, description, active, sort) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
      [id, archiveId, title, category || 'Films', kind || 'movie', year ? Number(year) : null, license || null, description || null, active !== false, Number(sort) || 0]
    );
    return await this.getVod(id);
  }
  async updateVod(id, patch = {}) {
    const cur = await this.getVod(id); if (!cur) return null;
    const next = {
      title: patch.title !== undefined ? patch.title : cur.title,
      category: patch.category !== undefined ? (patch.category || 'Films') : cur.category,
      kind: patch.kind !== undefined ? patch.kind : cur.kind,
      year: patch.year !== undefined ? (patch.year ? Number(patch.year) : null) : cur.year,
      license: patch.license !== undefined ? patch.license : cur.license,
      description: patch.description !== undefined ? patch.description : cur.description,
      active: patch.active !== undefined ? patch.active : cur.active,
      sort: patch.sort !== undefined ? patch.sort : cur.sort,
    };
    await this.pool.query(
      'UPDATE vod_items SET title=$2, category=$3, kind=$4, year=$5, license=$6, description=$7, active=$8, sort=$9, updated_at=now() WHERE id=$1',
      [id, next.title, next.category, next.kind, next.year, next.license, next.description, next.active, next.sort]
    );
    return await this.getVod(id);
  }
  async deleteVod(id) {
    const r = await this.pool.query('DELETE FROM vod_items WHERE id=$1', [id]);
    return (r.rowCount || 0) > 0;
  }
  async ensureVodSeeded(defaults = [], version = 1) {
    const cur = await this.pool.query("SELECT value FROM settings WHERE key='vod_catalog_version'");
    if (cur.rows.length && Number(cur.rows[0].value?.v ?? cur.rows[0].value) >= version) return 0;
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtext('omnix_vod_seed'))");
      let added = 0;
      for (const it of defaults) {
        if (!it || !it.archiveId || !it.title) continue;
        const ex = await client.query('SELECT 1 FROM vod_items WHERE archive_id=$1 LIMIT 1', [it.archiveId]);
        if (ex.rows.length) continue;
        await client.query(
          'INSERT INTO vod_items (id, archive_id, title, category, kind, year, license, description, active, sort) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
          [randomUUID(), it.archiveId, it.title, it.category || 'Films', it.kind || 'movie', it.year || null, it.license || null, it.description || null, it.active !== false, Number(it.sort) || 0]
        );
        added++;
      }
      await client.query(
        "INSERT INTO settings (key, value) VALUES ('vod_catalog_version', $1) ON CONFLICT (key) DO UPDATE SET value=$1",
        [JSON.stringify(version)]
      );
      await client.query('COMMIT');
      return added;
    } catch (e) {
      try { await client.query('ROLLBACK'); } catch {}
      throw e;
    } finally {
      client.release();
    }
  }

  // --- OMNIX IPTV : gestion admin des formules et des droits de diffusion ---
  async updateIptvPackage(id, patch) {
    const cur = (await this.pool.query('SELECT * FROM iptv_packages WHERE id=$1', [id])).rows[0];
    if (!cur) return null;
    const next = {
      name: patch.name ?? cur.name, device_limit: patch.deviceLimit ?? cur.device_limit,
      price_minor: patch.priceMinor ?? cur.price_minor, active: patch.active ?? cur.active,
    };
    const { rows } = await this.pool.query(
      `UPDATE iptv_packages SET name=$1, device_limit=$2, price_minor=$3, active=$4, updated_at=now() WHERE id=$5 RETURNING *`,
      [next.name, next.device_limit, next.price_minor, next.active, id],
    );
    const r = rows[0];
    return { id: r.id, code: r.code, name: r.name, deviceLimit: r.device_limit, priceMinor: Number(r.price_minor), currency: r.currency, period: r.period, features: r.features, active: r.active };
  }
  async listIptvLicenses() {
    const { rows } = await this.pool.query(
      `SELECT l.*, c.name AS channel_name FROM iptv_licenses l LEFT JOIN tv_channels c ON c.id = l.channel_id ORDER BY l.created_at DESC`,
    );
    return rows.map((r) => ({
      id: r.id, channelId: r.channel_id, channelName: r.channel_name, rightsHolder: r.rights_holder,
      territories: r.territories, validFrom: r.valid_from, validUntil: r.valid_until,
      liveAllowed: r.live_allowed, replayAllowed: r.replay_allowed, notes: r.notes,
    }));
  }
  async upsertIptvLicense({ id, channelId, rightsHolder, territories, validFrom, validUntil, liveAllowed, replayAllowed, notes }) {
    const terr = Array.isArray(territories) ? territories : [];
    if (id) {
      const { rows } = await this.pool.query(
        `UPDATE iptv_licenses SET channel_id=$1, rights_holder=$2, territories=$3, valid_from=$4, valid_until=$5, live_allowed=$6, replay_allowed=$7, notes=$8, updated_at=now() WHERE id=$9 RETURNING *`,
        [channelId || null, rightsHolder || null, terr, validFrom || null, validUntil || null, !!liveAllowed, !!replayAllowed, notes || null, id],
      );
      return rows[0];
    }
    const { rows } = await this.pool.query(
      `INSERT INTO iptv_licenses (channel_id, rights_holder, territories, valid_from, valid_until, live_allowed, replay_allowed, notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [channelId || null, rightsHolder || null, terr, validFrom || null, validUntil || null, !!liveAllowed, !!replayAllowed, notes || null],
    );
    return rows[0];
  }
  async deleteIptvLicense(id) {
    await this.pool.query('DELETE FROM iptv_licenses WHERE id=$1', [id]);
  }

  // --- OMNIX IPTV : formules / abonnements / appareils / droits (sans paiement) ---
  async listIptvPackages({ includeInactive = false } = {}) {
    const where = includeInactive ? '' : 'WHERE active=true';
    const { rows } = await this.pool.query(`SELECT * FROM iptv_packages ${where} ORDER BY sort`);
    return rows.map((r) => ({
      id: r.id, code: r.code, name: r.name, deviceLimit: r.device_limit,
      priceMinor: Number(r.price_minor), currency: r.currency, period: r.period,
      features: r.features, active: r.active, sort: r.sort,
    }));
  }
  async getIptvSubscription(userId) {
    const { rows } = await this.pool.query(
      `SELECT s.*, p.code AS package_code, p.name AS package_name, p.device_limit AS package_device_limit
       FROM iptv_subscriptions s JOIN iptv_packages p ON p.id = s.package_id
       WHERE s.user_id=$1 ORDER BY s.created_at DESC LIMIT 1`,
      [userId],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      id: r.id, status: r.status, packageCode: r.package_code, packageName: r.package_name,
      deviceLimit: r.package_device_limit, startedAt: r.started_at, currentPeriodEnd: r.current_period_end,
      cancelAtPeriodEnd: r.cancel_at_period_end,
    };
  }
  async listIptvDevices(userId) {
    const { rows } = await this.pool.query('SELECT * FROM iptv_devices WHERE user_id=$1 ORDER BY last_seen DESC', [userId]);
    return rows.map((r) => ({ deviceId: r.device_id, name: r.name, firstSeen: r.first_seen, lastSeen: r.last_seen }));
  }
}

import { randomUUID } from 'node:crypto';
import { DEFAULT_CHANNELS, CATALOG_VERSION, CATALOG_URL_FIXES, CATALOG_URL_ADD, CATALOG_URL_REMOVE, CATALOG_RENAMES, CATALOG_LOGO_FIXES } from './channels-default.mjs';
import { DEFAULT_VOD, VOD_CATALOG_VERSION } from './vod-default.mjs';
import { DEFAULT_MUSIC, MUSIC_CATALOG_VERSION } from './music-default.mjs';

let _store;
/** Dernière erreur de bascule mémoire (exposée dans /admin/stats pour diagnostic). */
let _storageError = null;
export async function getStore() {
  if (_store) return _store;
  if (process.env.DATABASE_URL) {
    try {
      _store = await PgStore.create();
      console.log('[omnix] Stockage : Postgres');
      try { const n = await _store.ensureSeeded(DEFAULT_CHANNELS); if (n) console.log(`[omnix] Catalogue TV initialisé (${n} chaînes)`); }
      catch (e) { console.error('[omnix] Seed catalogue TV impossible :', e.message); }
      try { const n = await _store.applyCatalogFixes(); if (n) console.log(`[omnix] Catalogue TV corrigé (${n} entrées)`); }
      catch (e) { console.error('[omnix] Correction catalogue TV impossible :', e.message); }
      try { const n = await _store.syncCatalogToChannels(); if (n) console.log(`[omnix] Catalogue admin → chaînes live (${n})`); }
      catch (e) { console.error('[omnix] Synchro catalogue → chaînes impossible :', e.message); }
      try { const n = await _store.ensureVodSeeded(DEFAULT_VOD, VOD_CATALOG_VERSION); if (n) console.log(`[omnix] Catalogue VOD initialisé (${n} œuvres)`); }
      catch (e) { console.error('[omnix] Seed catalogue VOD impossible :', e.message); }
      try { const n = await _store.ensureMusicSeeded(DEFAULT_MUSIC, MUSIC_CATALOG_VERSION); if (n) console.log(`[omnix] Catalogue musique initialisé (${n} albums)`); }
      catch (e) { console.error('[omnix] Seed catalogue musique impossible :', e.message); }
      return _store;
    }
    catch (e) { _storageError = String(e?.message || e); console.error('[omnix] Postgres indisponible, fallback mémoire :', e.message); }
  }
  _store = new MemoryStore();
  console.log('[omnix] Stockage : mémoire (aucun DATABASE_URL défini)');
  try { const n = await _store.ensureSeeded(DEFAULT_CHANNELS); if (n) console.log(`[omnix] Catalogue TV initialisé (${n} chaînes)`); }
  catch (e) { console.error('[omnix] Seed catalogue TV impossible :', e.message); }
  try { const n = await _store.applyCatalogFixes(); if (n) console.log(`[omnix] Catalogue TV corrigé (${n} entrées)`); }
  catch (e) { console.error('[omnix] Correction catalogue TV impossible :', e.message); }
  try { const n = await _store.syncCatalogToChannels(); if (n) console.log(`[omnix] Catalogue admin → chaînes live (${n})`); }
  catch (e) { console.error('[omnix] Synchro catalogue → chaînes impossible :', e.message); }
  try { const n = await _store.ensureVodSeeded(DEFAULT_VOD, VOD_CATALOG_VERSION); if (n) console.log(`[omnix] Catalogue VOD initialisé (${n} œuvres)`); }
  catch (e) { console.error('[omnix] Seed catalogue VOD impossible :', e.message); }
  try { const n = await _store.ensureMusicSeeded(DEFAULT_MUSIC, MUSIC_CATALOG_VERSION); if (n) console.log(`[omnix] Catalogue musique initialisé (${n} albums)`); }
  catch (e) { console.error('[omnix] Seed catalogue musique impossible :', e.message); }
  return _store;
}
