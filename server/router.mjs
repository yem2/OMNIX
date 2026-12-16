// OMNIX — routeur HTTP partagé (messagerie + super-admin).
// Sert de cœur à la fois pour le serveur autonome (server/api.mjs) et pour les
// route handlers Next (src/app/api/messages, src/app/api/admin) déployés sur Vercel.
//
// `ctx` (contexte de requête) fourni par chaque intégration :
//   { uid, name, avatar, contentType, async json(), async raw(): Buffer, async text() }
import { createHmac } from 'node:crypto';
import net from 'node:net';
import dns from 'node:dns/promises';
import { getStore, ApiError } from './store.mjs';
import { listArchivePlayable, resolveArchiveBest, resolveArchiveEpisodes, VodError } from './vod-archive.mjs';
import { VOD_CATEGORIES } from './vod-default.mjs';
import { MUSIC_CATEGORIES } from './music-default.mjs';
import { listArchiveAudio, AudioError } from './archive-audio.mjs';
import { musicRoute, newsRoute, marketRoute, communityRoute, filesRoute, callsRoute } from './extras.mjs';
import { DEFAULT_CHANNELS, CATALOG_VERSION } from './channels-default.mjs';
import { runAgent, agentCapabilities, runPublicAgent } from './agent.mjs';

/** Fenêtre de disparition d'une conversation (messages éphémères), 0 si désactivée. */
function ephSecondsOf(conversation) {
  const n = Number(conversation?.ephemeralSeconds ?? conversation?.ephemeral_seconds ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Exige une identité vérifiée. Si le service d'identité (API d'origine) est
 *  injoignable, renvoie 503 plutôt que 401 : le client ne doit pas purger sa session
 *  sur une panne réseau transitoire. */
function requireUid(ctx) {
  if (ctx.uid) return;
  if (ctx.identityError) throw new ApiError(503, "Service d'authentification momentanément indisponible");
  throw new ApiError(401, 'Authentification requise (jeton Bearer valide attendu)');
}
function readRawFrom(ctx) { return ctx.raw(); }
async function json(ctx) {
  const ct = ctx.contentType || '';
  if (!ct.includes('application/json')) return {};
  try { return JSON.parse(await ctx.text()); } catch { throw new ApiError(400, 'JSON invalide'); }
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

// --- TV / chaînes : validation & vues ---------------------------------------
function channelView(c, { withPrivate = false } = {}) {
  const v = { id: c.id, name: c.name, group: c.group || 'Autres', logo: c.logo || null, playUrl: c.playUrl, active: c.active !== false, sort: c.sort || 0,
    health: c.health || 'unknown', lastError: c.lastError || null, checkedAt: c.checkedAt || null };
  if (withPrivate) { v.createdAt = c.createdAt; v.updatedAt = c.updatedAt; }
  return v;
}
function validHttpUrl(raw) {
  try { const u = new URL(String(raw || '')); return u.protocol === 'http:' || u.protocol === 'https:'; }
  catch { return false; }
}

// --- Anti-SSRF (même logique que src/lib/ssrf.ts : refuse localhost / adresses privées) ---
function privateV4(a) {
  const [x, y] = a;
  return x === 0 || x === 10 || x === 127 || x >= 224 ||
    (x === 169 && y === 254) || (x === 172 && y >= 16 && y <= 31) ||
    (x === 192 && y === 168) || (x === 100 && y >= 64 && y <= 127);
}
function isPrivateIp(ip) {
  if (net.isIP(ip) === 4) return privateV4(ip.split('.').map(Number));
  const l = ip.toLowerCase();
  if (l.startsWith('::ffff:')) return isPrivateIp(l.slice(7));
  return l === '::1' || l === '::' || /^f[cd]/.test(l) || /^fe[89ab]/.test(l);
}
/** Refuse une URL pointant sur localhost, un domaine local ou une IP privée (contrôle littéral, sans DNS). */
function assertPublicHost(raw) {
  let u;
  try { u = new URL(String(raw || '')); } catch { throw new ApiError(400, 'URL de flux invalide'); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new ApiError(400, 'protocole refusé (http/https attendu)');
  const h = u.hostname.replace(/^\[|\]$/g, '');
  if (/^localhost$|\.local$|internal$/i.test(h)) throw new ApiError(400, 'hôte refusé (adresse interne)');
  if (net.isIP(h) && isPrivateIp(h)) throw new ApiError(400, 'adresse privée refusée');
  return u;
}

// --- Signature HMAC-SHA256 du relais /stream (identique à src/lib/sign.ts, 6 h de validité) ---
function signedStreamPath(u, ttl = 6 * 3600) {
  const secret = process.env.STREAM_SECRET || '';
  if (!secret) return null;
  const e = Math.floor(Date.now() / 1000) + ttl;
  const mac = createHmac('sha256', secret).update(u + '|' + e).digest('hex');
  return `/stream?u=${encodeURIComponent(u)}&e=${e}&s=${mac}`;
}
/** Parse une playlist M3U / M3U8 en liste de chaînes (même logique que src/lib/m3u.ts). */
function parseM3U(text) {
  const out = []; let cur = null;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const l = raw.trim(); if (!l) continue;
    if (l.startsWith('#EXTINF')) {
      const attr = (k) => l.match(new RegExp(k + '="([^"]*)"', 'i'))?.[1];
      cur = { name: l.slice(l.lastIndexOf(',') + 1).trim() || attr('tvg-name') || 'Chaîne', logo: attr('tvg-logo') || null, group: attr('group-title') || 'Autres' };
    } else if (!l.startsWith('#')) {
      if (/^https?:\/\//i.test(l)) out.push({ name: cur?.name || l, playUrl: l, logo: cur?.logo || null, group: cur?.group || 'Autres' });
      cur = null;
    }
  }
  return out;
}
function cleanChannelInput(b = {}) {
  const name = String(b.name ?? '').trim().slice(0, 160);
  const playUrl = String(b.playUrl ?? b.url ?? '').trim();
  if (!name) throw new ApiError(400, 'Nom de chaîne requis');
  if (!validHttpUrl(playUrl)) throw new ApiError(400, 'URL de flux invalide (http/https attendu)');
  assertPublicHost(playUrl);
  const group = String(b.group ?? '').trim().slice(0, 80) || 'Autres';
  const logo = b.logo ? String(b.logo).trim().slice(0, 500) : null;
  return { name, playUrl, group, logo, active: b.active === undefined ? true : !!b.active, sort: Number(b.sort) || 0 };
}

async function tvRoute(method, path, ctx) {
  const store = await getStore();
  requireUid(ctx);
  const sub = (path.replace(/^\/(api|omnix)\/tv/, '').replace(/\/+$/, '') || '/');
  const q = ctx.query || {};

  if ((sub === '/live/channels' || sub === '/channels') && method === 'GET') {
    // Le catalogue global + les chaînes envoyées DANS le compte de l'utilisateur.
    const items = await store.listChannels({ group: q.group || undefined, ownerId: ctx.uid });
    return { items: items.map((c) => channelView(c, { withPrivate: true })) };
  }

  // --- Demande de chaîne (tout utilisateur connecté) : le SaaS traite la demande ---
  if ((sub === '/requests' || sub === '/channel-requests') && method === 'POST') {
    const b = await json(ctx);
    const channelName = String(b.channelName ?? b.name ?? '').trim().slice(0, 160);
    const requestedUrl = String(b.requestedUrl ?? b.url ?? '').trim();
    if (!channelName && !requestedUrl) throw new ApiError(400, 'Nom de la chaîne (ou son URL) requis');
    let existing = null;
    if (requestedUrl && validHttpUrl(requestedUrl)) {
      assertPublicHost(requestedUrl);
      existing = await store.findChannelByUrl(requestedUrl);
    }
    if (!existing && channelName) {
      // Déjà au catalogue sous ce nom ? Alors la demande est immédiatement satisfaite.
      const all = await store.listChannels({ includeInactive: false });
      const norm = (x) => String(x || '').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
      const want = norm(channelName);
      existing = all.find((c) => norm(c.name) === want) || all.find((c) => want.length >= 3 && norm(c.name).startsWith(want)) || null;
    }
    const id = await store.createChannelRequest({
      channelName: channelName || (existing ? existing.name : null),
      requestedUrl: requestedUrl || (existing ? existing.playUrl : null),
      note: b.note ? String(b.note).slice(0, 500) : null,
      language: b.language || 'original', requesterId: ctx.uid || null,
    });
    if (existing) {
      // Traitement immédiat : la chaîne est déjà disponible → demande acceptée + envoi au compte.
      const r = await store.setChannelRequestStatus(id, 'approved');
      return { id, status: 'approved', available: true, accepted: true, channel: channelView(existing, { withPrivate: true }), request: r };
    }
    return { id, status: 'pending', available: false, accepted: false };
  }
  if ((sub === '/requests' || sub === '/channel-requests') && method === 'GET') {
    const items = await store.listChannelRequestsFor(ctx.uid);
    return { items };
  }
  // --- Mes chaînes : chaînes globales + chaînes personnelles envoyées dans le compte ---
  if ((sub === '/my-channels' || sub === '/myChannels') && method === 'GET') {
    const items = await store.listPersonalChannels(ctx.uid);
    return { items: items.map((c) => channelView(c, { withPrivate: true })) };
  }
  // Variante pour les chaînes PERSONNELLES (le catalogue global compte 150+ chaînes et
  // ferait dépasser la limite serverless) : même sonde par lots, restreinte au
  // propriétaire courant.
  if ((sub === '/my-channels/check' || sub === '/myChannels/check') && method === 'POST') {
    const b = await json(ctx).catch(() => ({}));
    // Seules les chaînes acquises par CET utilisateur (chaînes personnelles ownerId +
    // chaînes issues de ses demandes approuvées) : le catalogue global est sondé par le
    // super-admin (150+ flux dépasseraient la limite de durée serverless).
    const reqs = await store.listChannelRequestsFor(ctx.uid);
    const granted = new Set(reqs.filter((r) => r.status === 'approved' && r.channel_id).map((r) => r.channel_id));
    const mine = (await store.listPersonalChannels(ctx.uid)).filter((c) => c.ownerId === ctx.uid || granted.has(c.id));
    // Convention d'`offset` : il s'agit du nombre de chaînes DÉJÀ vérifiées (comme pour
    // /admin/channels/check-all). On reprend donc à cette position.
    const start = Math.max(0, Number(b.offset) || 0);
    const batch = mine.slice(start, start + 40);
    if (!batch.length) return { checked: 0, working: 0, broken: 0, unavailable: 0, unknown: 0, remaining: 0, total: mine.length };
    const res = await store.checkAllChannelHealth({ ids: batch.map((c) => c.id), budgetMs: 7000 });
    // `checked` = nombre réellement sondé dans CE lot ; on rapporte le curseur global
    // via `nextOffset` pour que le client cumule sans boucler sur les mêmes chaînes.
    return {
      ...res, total: mine.length,
      nextOffset: start + res.checked,
      // Reste à sonder = ce qui n'a pas été vérifié dans le lot + le reste de la liste.
      remaining: Math.max(0, (batch.length - res.checked) + (mine.length - (start + batch.length))),
    };
  }
  if (sub === '/live/resolve' && method === 'POST') {
    const b = await json(ctx);
    const playUrl = String(b.playUrl ?? b.url ?? '').trim();
    if (!validHttpUrl(playUrl)) throw new ApiError(400, 'URL de flux invalide');
    assertPublicHost(playUrl);
    const ch = await store.findChannelByUrl(playUrl);
    if (!ch) throw new ApiError(404, 'Chaîne introuvable');
    if (ch.active === false) throw new ApiError(403, 'Chaîne désactivée');
    // Lecture directe côté client (url) + repli relayé signé HMAC (/stream?u&e&s) si STREAM_SECRET est configuré.
    const relay = signedStreamPath(ch.playUrl);
    return { url: ch.playUrl, quality: b.quality || 'auto', id: ch.id, name: ch.name, ...(relay ? { relay } : {}) };
  }
  throw new ApiError(404, `TV : ${method} ${path}`);
}

async function messagesRoute(method, path, ctx) {
  const store = await getStore();
  requireUid(ctx);
  if (ctx.name || ctx.avatar || ctx.username || ctx.firstName) await store.upsertUser({ id: ctx.uid, username: ctx.username, firstName: ctx.firstName ?? ctx.name, lastName: ctx.lastName, avatarUrl: ctx.avatar });

  const sub = path.replace(/^\/(api|omnix)\/messages/, '').replace(/\/+$/, '');
  if (sub === '/conversations') {
    if (method === 'GET') return await store.listConversations(ctx.uid);
    if (method === 'POST') {
      const { memberIds = [], members = [], name, isGroup } = await json(ctx);
      const cid = await store.createConversation({ creatorId: ctx.uid, memberIds, members, name, isGroup });
      return { id: cid };
    }
  }
  if (sub === '/conversations/archived') { if (method === 'GET') return await store.listConversations(ctx.uid, { archived: true }); }
  if (sub === '/conversations/group') {
    if (method === 'POST') {
      const { name, memberIds = [], members = [] } = await json(ctx);
      const cid = await store.createConversation({ creatorId: ctx.uid, memberIds, members, name, isGroup: true });
      return { id: cid };
    }
  }
  if (sub === '/unread-count') { if (method === 'GET') return { count: await store.unreadCount(ctx.uid) }; }
  if (sub === '/requests') { if (method === 'GET') return []; }

  // --- Export de portabilité (RGPD) : « toutes les données me concernant » --------
  // Le porteur du jeton récupère ses métadonnées, ses conversations et ses messages.
  const exp = sub.match(/^\/conversations\/([^/]+)\/export$/);
  if (exp && method === 'GET') {
    const cid = exp[1];
    const v = await store.getConversation(ctx.uid, cid);
    if (!v) throw new ApiError(404, 'Conversation introuvable');
    const out = {
      exportedAt: new Date().toISOString(),
      account: { id: ctx.uid, name: ctx.name || null, username: ctx.username || ctx.name || null },
      conversation: v.conversation, messages: v.messages || [],
    };
    const eph = ephSecondsOf(v.conversation);
    if (eph > 0) out.expiresInSeconds = eph;
    return out;
  }

  const m = sub.match(/^\/conversations\/([^/]+)(\/.*)?$/);
  if (m) {
    const cid = m[1]; const rest = m[2] || '';
    /** Refuse toute action sur une conversation dont l'appelant n'est pas membre. */
    const requireMember = async () => {
      const conv = await store.getConversation(ctx.uid, cid);
      if (!conv) throw new ApiError(404, 'Conversation introuvable');
      return conv;
    };
    if (rest === '') {
      if (method === 'GET') {
        const v = await requireMember();
        const eph = ephSecondsOf(v?.conversation);
        return eph > 0 ? { ...v, expiresInSeconds: eph } : v;
      }
      if (method === 'POST') {
        const b = await json(ctx);
        if (b.content === undefined && b.replyToId === undefined && b.attachmentUrl === undefined) throw new ApiError(400, 'Contenu requis');
        return await store.sendMessage(ctx.uid, cid, { content: b.content, replyToId: b.replyToId });
      }
    }
    if (rest === '/attachment') {
      if (method === 'POST') {
        await requireMember();
        const buf = await readRawFrom(ctx);
        const { fields, file } = parseMultipart(buf, ctx.contentType);
        if (!file) throw new ApiError(400, 'Fichier requis');
        const dataUrl = `data:${file.mime};base64,${file.buffer.toString('base64')}`;
        return await store.sendMessage(ctx.uid, cid, { attachmentUrl: dataUrl, attachmentMime: file.mime, content: fields.content || '' });
      }
    }
    if (rest === '/read' && method === 'POST') { await requireMember(); await store.markRead(ctx.uid, cid); return { ok: true }; }
    if (rest === '/unread' && method === 'POST') { await requireMember(); await store.markUnread(ctx.uid, cid); return { ok: true }; }
    if (rest === '/pin' && method === 'POST') { await requireMember(); await store.setPin(ctx.uid, cid, true); return { ok: true }; }
    if (rest === '/pin' && method === 'DELETE') { await requireMember(); await store.setPin(ctx.uid, cid, false); return { ok: true }; }
    if (rest === '/archive' && method === 'POST') { await requireMember(); await store.setArchive(ctx.uid, cid, true); return { ok: true }; }
    if (rest === '/archive' && method === 'DELETE') { await requireMember(); await store.setArchive(ctx.uid, cid, false); return { ok: true }; }
    if ((rest === '/request/accept' || rest === '/request/decline') && method === 'POST') { await requireMember(); return { ok: true }; }
    if (rest === '/ephemeral' && method === 'PUT') {
      const conv = await requireMember(); const b = await json(ctx);
      if (conv.conversation?.isGroup) throw new ApiError(403, 'Seul un groupe permet des messages éphémères');
      await store.setEphemeral(cid, Number(b.seconds) || 0); return { ok: true };
    }
    if (rest === '/group/name' && method === 'PATCH') {
      const conv = await requireMember();
      if (!conv.conversation?.isGroup) throw new ApiError(403, 'Conversation de groupe requise');
      const b = await json(ctx);
      await store.renameGroup(cid, String(b.name ?? '').trim().slice(0, 120) || conv.conversation.name || 'Groupe');
      return { ok: true };
    }
    if (rest === '/group/leave' && method === 'POST') { await requireMember(); await store.leaveGroup(ctx.uid, cid); return { ok: true }; }
  }
  throw new ApiError(404, `Endpoint messages non pris en charge : ${method} ${path}`);
}

function vodView(v, extra = {}) {
  return {
    id: v.id, archiveId: v.archiveId, title: v.title, category: v.category || 'Films',
    kind: v.kind || 'movie', year: v.year || null, license: v.license || null,
    description: v.description || null, active: v.active !== false, sort: v.sort || 0,
    thumbnail: `https://archive.org/services/img/${encodeURIComponent(v.archiveId)}`,
    ageGated: /18\+\s*$/.test(String(v.category || '')),
    ...extra,
  };
}
function cleanVodInput(b = {}) {
  const archiveId = String(b.archiveId ?? '').trim();
  const title = String(b.title ?? '').trim().slice(0, 200);
  if (!/^[A-Za-z0-9._-]{2,160}$/.test(archiveId)) throw new ApiError(400, 'Identifiant archive.org invalide');
  if (!title) throw new ApiError(400, 'Titre requis');
  return {
    archiveId, title,
    category: String(b.category ?? 'Films').trim().slice(0, 60) || 'Films',
    kind: ['movie', 'series', 'short'].includes(b.kind) ? b.kind : 'movie',
    year: b.year ? Number(b.year) || null : null,
    license: b.license ? String(b.license).trim().slice(0, 200) : null,
    description: b.description ? String(b.description).trim().slice(0, 2000) : null,
    active: b.active === undefined ? true : !!b.active,
    sort: Number(b.sort) || 0,
  };
}

// --- VOD : catalogue (films, séries, animation, anime, classiques 18+) -------
// Sources exclusivement légales et libres de DRM (domaine public / CC sur archive.org).
async function vodRoute(method, path, ctx) {
  const store = await getStore();
  requireUid(ctx);
  const sub = (path.replace(/^\/(api|omnix)\/vod/, '').replace(/\/+$/, '') || '/');
  const q = ctx.query || {};

  if ((sub === '/' || sub === '/items' || sub === '/catalog') && method === 'GET') {
    const items = await store.listVod({ category: q.category || undefined, q: q.q || undefined });
    // Les œuvres « 18+ » ne sont listées que sur demande explicite (contrôle d'âge
    // vérifié côté serveur) : sans ce drapeau, la catégorie reste invisible.
    const adult = q.adult === '1' || q.adult === 'true';
    const shown = adult ? items : items.filter((v) => !/18\+\s*$/.test(String(v.category || '')));
    return { categories: VOD_CATEGORIES, items: shown.map((v) => vodView(v)) };
  }
  if (sub === '/categories' && method === 'GET') return { categories: VOD_CATEGORIES };

  // Résolution de la source lisible : renvoie l’URL MP4 (et la liste des épisodes pour une série).
  const rv = sub.match(/^\/items\/([^/]+)\/resolve$/);
  if (rv && method === 'POST') {
    const b = await json(ctx);
    const item = await store.getVod(rv[1]);
    if (!item) throw new ApiError(404, 'Œuvre VOD introuvable');
    if (item.active === false) throw new ApiError(403, 'Œuvre désactivée');
    // Contrôle d'âge côté serveur (les classements 18+ ne sont pas résolus sans
    // confirmation explicite du client — l'attribut `adultConfirmed` est envoyé par
    // l'interface après validation de l'avertissement).
    if (/18\+\s*$/.test(String(item.category || '')) && !(b.adultConfirmed === true || ctx.adultConfirmed === true)) {
      throw new ApiError(403, 'Contenu réservé aux adultes : confirmation 18 ans et plus requise');
    }
    try {
      if (item.kind === 'series' || b.episode !== undefined) {
        const r = await resolveArchiveEpisodes(item.archiveId, b.episode);
        const list = r.episodes;
        const chosen = r.chosen || (list.length ? { index: 1, name: list[0].name, url: list[0].url } : null);
        if (!chosen) throw new ApiError(404, 'Aucun fichier lisible pour cette œuvre');
        return { id: item.id, title: item.title, url: chosen.url, name: chosen.name, episode: chosen.index, episodes: list, kind: item.kind };
      }
      const best = await resolveArchiveBest(item.archiveId);
      if (!best) throw new ApiError(404, 'Aucun fichier lisible pour cette œuvre');
      return { id: item.id, title: item.title, url: best.url, name: best.name, format: best.format, size: best.size, duration: best.duration, kind: item.kind };
    } catch (e) {
      if (e instanceof VodError) throw new ApiError(e.status, e.message);
      throw e;
    }
  }
  const gt = sub.match(/^\/items\/([^/]+)$/);
  if (gt && method === 'GET') {
    const item = await store.getVod(gt[1]);
    if (!item) throw new ApiError(404, 'Œuvre VOD introuvable');
    return vodView(item);
  }
  throw new ApiError(404, `VOD : ${method} ${path}`);
}


// --- Console CMD super-admin (/omnix/admin/cmd) ------------------------------
// Interpréteur de commandes whitelistées qui agissent RÉELLEMENT sur le store
// (chaînes TV, demandes, réglages, annonces, VOD, musique) + boîte aux lettres
// « agent » (messages libres enregistrés dans omnix_docs et traités par le
// répondeur OMNIX AI, ou par un modèle externe si AI_API_URL/AI_API_KEY sont définis).
function cmdTokens(line) {
  const out = []; let cur = ''; let q = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === q) q = null; else cur += ch; continue; }
    if (ch === '"' || ch === "'") { q = ch; continue; }
    if (/\s/.test(ch)) { if (cur) { out.push(cur); cur = ''; } continue; }
    cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}
function normName(x) {
  return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, ' ').replace(/\b(1080p|720p|576p|540p|480p|360p|240p)\b/g, ' ')
    .replace(/[^a-z0-9+]+/g, ' ').trim();
}
function agentLocalReply(text) {
  const q = String(text || '').toLowerCase();
  const has = (...w) => w.some((x) => q.includes(x));
  if (has('canal+', 'canal +', 'canal plus', 'ciné+', 'cine+', 'planète+', 'canal j', 'canalj')) {
    return [
      "Canal+ : les chaînes du groupe ne diffusent en clair que leurs gratuites de la TNT (CNews, CStar), déjà au catalogue.",
      "Canal+ Premium, Ciné+, Canal J, Planète+ sont chiffrées (MyCanal/DRM) ou issues de sources piratées : OMNIX ne les référence pas.",
      "Voies légales : (1) demander la chaîne avec une URL licenciée que vous fournissez (« Demander une chaîne »),",
      "(2) importer votre propre playlist/abonnement dans l'onglet TV ▸ Ma playlist.",
    ].join('\n');
  }
  if (has('chaîne', 'chaine', 'tv', 'ajouter', 'flux')) {
    return "Pour ajouter une chaîne : `channels add \"Nom\" https://.../live.m3u8 Groupe`, puis `channels health <nom>` pour tester le flux. `catalog sync` réinjecte les chaînes du catalogue par défaut absentes de la base.";
  }
  if (has('statut', 'status', 'santé', 'état', 'situation')) {
    return "Tapez `status` pour l'état de la plateforme, `channels health` pour sonder tous les flux, `users list` pour les comptes.";
  }
  if (has('aide', 'help', 'commande')) {
    return "Tapez `help` pour la liste complète des commandes (channels, requests, catalog, broadcast, settings, vod, music, agent, inbox).";
  }
  return "Message enregistré pour l'agent OMNIX. Tapez `help` pour les commandes disponibles, ou `agent <message>` pour échanger.";
}
async function agentModelReply(text, context) {
  const url = process.env.AI_API_URL || '';
  const key = process.env.AI_API_KEY || '';
  if (!url || !key) return null;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    const r = await fetch(url, {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({
        model: process.env.AI_MODEL || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'Tu es l\'assistant super-admin d\'OMNIX (réseau social, TV en direct, VOD, musique). Réponds en français, court et concret. Contexte plateforme : ' + context },
          { role: 'user', content: String(text).slice(0, 2000) },
        ],
      }),
    });
    clearTimeout(timer);
    if (!r.ok) return null;
    const j = await r.json();
    const msg = j?.choices?.[0]?.message?.content || j?.content?.[0]?.text || null;
    return msg ? String(msg).slice(0, 4000) : null;
  } catch { return null; }
}
async function cmdHelp() {
  return [
    'OMNIX · Terminal CMD — langage naturel + commandes classiques',
    '',
    'PARLEZ NORMALEMENT (l’agent exécute réellement les actions) :',
    '  « combien de chaînes au catalogue ? »      « liste les chaînes Info »',
    '  « ajoute la chaîne "Ma TV" https://exemple.com/live.m3u8 Sport »',
    '  « active / désactive / supprime la chaîne TF1 »',
    '  « teste France 24 »                       « vérifie toutes les chaînes »',
    '  « trie les chaînes par ordre alphabétique »',
    '  « diffuse une annonce "Titre" "Message" »',
    '  « active les inscriptions » / « coupe la maintenance »',
    '  « approuve la demande <id|nom> [url] »     « refuse la demande <id|nom> »',
    '  « ajoute le film "Titre" archive:identifiant »   « liste la VOD »',
    '  « montre les utilisateurs »                « état de la plateforme »',
    '',
    'COMMANDES CLASSIQUES (raccourcis) :',
    '  help | status | whoami',
    '  channels list [filtre] | channels add "Nom" <url> [groupe]',
    '  channels on|off|rm <nom-ou-id> | channels health [nom-ou-id]',
    '  channels sort                      reclasse les chaînes A→Z',
    '  catalog sync                       ajoute les chaînes par défaut absentes de la base',
    '  requests list [pending|approved|rejected] | requests approve <id> [url] | requests reject <id>',
    '  broadcast "Titre" "Message" | settings show | settings set <clé> <on|off>',
    '  vod list [catégorie] | music list | users list',
    '  agent <message>                    passer par l’agent (langage naturel)',
    '  inbox [clear] | history',
  ].join('\n');
}
async function runAdminCmd(store, ctx, line) {
  const raw = String(line || '').trim();
  if (!raw) return { ok: true, output: '' };
  const t = cmdTokens(raw);
  const cmd = (t[0] || '').toLowerCase();
  const rest = t.slice(1);
  const has = (...names) => names.includes(cmd);

  if (has('help', '?', 'aide')) return { ok: true, output: await cmdHelp() };
  if (cmd === 'whoami') {
    const ids = (process.env.ADMIN_USER_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
    return { ok: true, output: `uid=${ctx.uid || '—'}\nrole=super-admin\nadmin_user_ids=${ids.length ? ids.length + ' configuré(s)' : 'ouvert (mode démo)'}` };
  }
  if (has('status', 'stats', 'etat', 'état')) {
    const st = await store.stats();
    const chs = await store.listChannels({ includeInactive: true });
    const byGroup = {}; const byHealth = {};
    for (const c of chs) { byGroup[c.group || 'Autres'] = (byGroup[c.group || 'Autres'] || 0) + 1; const h = c.health || 'unknown'; byHealth[h] = (byHealth[h] || 0) + 1; }
    const settings = await store.getSettings();
    return { ok: true, output: [
      `stockage      : ${st.storage || store.constructor.name}`,
      `clients       : ${st.users}   conversations : ${st.conversations}   messages : ${st.messages}`,
      `chaînes TV    : ${chs.length} (${chs.filter((c) => c.active !== false).length} actives)`,
      `par groupe    : ${Object.entries(byGroup).map(([k, v]) => `${k} ${v}`).join(' · ')}`,
      `santé TV      : ${Object.entries(byHealth).map(([k, v]) => `${k} ${v}`).join(' · ')}`,
      `catalogue     : v${CATALOG_VERSION} (${DEFAULT_CHANNELS.length} chaînes par défaut)`,
      `VOD           : ${st.vod ?? '—'}   musique : ${(await store.listMusic({ includeInactive: true })).length}`,
      `maintenance   : ${settings.maintenance ? 'OUI' : 'non'}   inscriptions : ${settings.signupOpen === false ? 'fermées' : 'ouvertes'}`,
    ].join('\n') };
  }
  if (cmd === 'channels' || cmd === 'chaine' || cmd === 'chaînes' || cmd === 'tv') {
    const sub = (rest[0] || 'list').toLowerCase();
    if (sub === 'sort' || sub === 'trie' || sub === 'trier' || sub === 'alpha' || sub === 'alphabetique') {
      const n = typeof store.sortChannelsAlphabetically === 'function' ? await store.sortChannelsAlphabetically() : (await store.listChannels({ includeInactive: true })).length;
      return { ok: true, output: `✓ ${n} chaîne(s) classée(s) par ordre alphabétique (A→Z).` };
    }
    if (sub === 'list' || sub === 'ls' || sub === 'search') {
      const f = rest.slice(1).join(' ');
      const all = await store.listChannels({ includeInactive: true });
      const t2 = normName(f);
      const items = t2 ? all.filter((c) => normName(c.name).includes(t2) || normName(c.group).includes(t2)) : all;
      if (!items.length) return { ok: true, output: `Aucune chaîne pour « ${f} ».` };
      return { ok: true, output: items.slice(0, 200).map((c) => `${c.id.slice(0, 8)}  ${c.active === false ? '○' : '●'}  [${c.group || 'Autres'}]  ${c.name}  —  ${c.playUrl}`).join('\n') + (items.length > 200 ? `\n… ${items.length - 200} de plus` : '') };
    }
    if (sub === 'add') {
      const name = rest[1] || '';
      const url = rest[2] || '';
      const group = rest[3] || 'Autres';
      if (!name || !url) return { ok: false, output: 'Usage : channels add "Nom" <url> [groupe]' };
      const ch = await store.createChannel(cleanChannelInput({ name, playUrl: url, group }));
      // Traitement des demandes en attente portant ce nom (même logique que l'API admin).
      try {
        const pending = (await store.listChannelRequests()).filter((r) => r.status === 'pending');
        for (const r of pending) { const a = normName(r.channel_name); const b = normName(ch.name); if (a && (a === b || (a.length >= 3 && b.startsWith(a)))) await store.setChannelRequestStatus(r.id, 'approved', { url: ch.playUrl }); }
      } catch {}
      return { ok: true, output: `✓ Chaîne ajoutée : ${ch.name} [${ch.group}] (${ch.id})\n  ${ch.playUrl}` };
    }
    if (sub === 'on' || sub === 'off' || sub === 'rm' || sub === 'delete' || sub === 'del') {
      const key = rest.slice(1).join(' ');
      if (!key) return { ok: false, output: `Usage : channels ${sub} <nom-ou-id>` };
      const all = await store.listChannels({ includeInactive: true });
      const k = normName(key);
      const target = all.find((c) => c.id === key || c.id.startsWith(key)) || all.find((c) => normName(c.name) === k)
        || all.filter((c) => normName(c.name).includes(k)).sort((a, b) => a.name.length - b.name.length)[0];
      if (!target) return { ok: false, output: `Chaîne introuvable : ${key}` };
      if (sub === 'rm' || sub === 'delete' || sub === 'del') { await store.deleteChannel(target.id); return { ok: true, output: `✓ Supprimée : ${target.name}` }; }
      const ch = await store.updateChannel(target.id, { active: sub === 'on' });
      return { ok: true, output: `✓ ${ch.active ? 'Activée' : 'Désactivée'} : ${ch.name}` };
    }
    if (sub === 'health' || sub === 'check' || sub === 'test') {
      const key = rest.slice(1).join(' ');
      if (key) {
        const all = await store.listChannels({ includeInactive: true });
        const k = normName(key);
        const target = all.find((c) => c.id === key || c.id.startsWith(key)) || all.find((c) => normName(c.name) === k) || all.find((c) => normName(c.name).includes(k));
        if (!target) return { ok: false, output: `Chaîne introuvable : ${key}` };
        const ch = await store.checkChannelHealth(target.id);
        return { ok: ch.health === 'working', output: `${ch.health === 'working' ? '✓' : '✗'} ${ch.name} → ${ch.health}${ch.lastError ? ' (' + ch.lastError + ')' : ''}` };
      }
      const sum = await store.checkAllChannelHealth();
      return { ok: true, output: `Sonde terminée : ${sum.checked} chaînes — working ${sum.working || 0} · broken ${sum.broken || 0}` };
    }
    return { ok: false, output: `Sous-commande inconnue : channels ${sub}. Voir help.` };
  }
  if (cmd === 'catalog') {
    const sub = (rest[0] || '').toLowerCase();
    if (sub === 'sync' || sub === 'resync' || sub === 'add') {
      const existing = await store.listChannels({ includeInactive: true });
      const have = new Set(existing.map((c) => c.playUrl));
      const missing = DEFAULT_CHANNELS.filter((c) => !have.has(c.playUrl));
      const added = await store.bulkCreateChannels(missing);
      return { ok: true, output: added ? `✓ ${added} chaîne(s) du catalogue par défaut ajoutée(s).` : 'Catalogue déjà complet.' };
    }
    return { ok: false, output: 'Usage : catalog sync' };
  }
  if (cmd === 'requests' || cmd === 'demandes') {
    const sub = (rest[0] || 'list').toLowerCase();
    if (sub === 'list' || sub === 'ls') {
      const f = (rest[1] || '').toLowerCase();
      const all = await store.listChannelRequests();
      const items = f ? all.filter((r) => String(r.status || 'pending').toLowerCase() === f) : all;
      if (!items.length) return { ok: true, output: 'Aucune demande.' };
      return { ok: true, output: items.slice(0, 100).map((r) => `${r.id}  [${r.status || 'pending'}]  ${r.channel_name || '—'}${r.requested_url ? '  ' + r.requested_url : ''}${r.requester_id ? '  (par ' + String(r.requester_id).slice(0, 8) + ')' : ''}`).join('\n') };
    }
    if (sub === 'approve' || sub === 'accept') {
      const id = rest[1] || '';
      if (!id) return { ok: false, output: 'Usage : requests approve <id> [url]' };
      const all = await store.listChannelRequests();
      const target = all.find((r) => r.id === id || r.id.startsWith(id));
      if (!target) return { ok: false, output: `Demande introuvable : ${id}` };
      const url = rest[2] || target.requested_url || null;
      if (url) assertPublicHost(url);
      const r = await store.setChannelRequestStatus(target.id, 'approved', url ? { url } : {});
      return { ok: true, output: `✓ Demande approuvée : ${r.channel_name || r.id}${url ? ' → ' + url : ''}` };
    }
    if (sub === 'reject' || sub === 'refuse') {
      const id = rest[1] || '';
      if (!id) return { ok: false, output: 'Usage : requests reject <id>' };
      const all = await store.listChannelRequests();
      const target = all.find((r) => r.id === id || r.id.startsWith(id));
      if (!target) return { ok: false, output: `Demande introuvable : ${id}` };
      await store.setChannelRequestStatus(target.id, 'rejected', {});
      return { ok: true, output: `✓ Demande refusée : ${target.channel_name || target.id}` };
    }
    return { ok: false, output: 'Usage : requests list [statut] | requests approve <id> [url] | requests reject <id>' };
  }
  if (cmd === 'broadcast' || cmd === 'annonce') {
    const title = rest[0] || ''; const body = rest.slice(1).join(' ');
    if (!title || !body) return { ok: false, output: 'Usage : broadcast "Titre" "Message"' };
    const id = await store.createBroadcast({ title, body, authorId: ctx.uid });
    return { ok: true, output: `✓ Annonce diffusée à tous les clients : « ${title} » (${id})` };
  }
  if (cmd === 'settings' || cmd === 'config') {
    const sub = (rest[0] || 'show').toLowerCase();
    if (sub === 'show' || sub === 'get') {
      const st = await store.getSettings();
      return { ok: true, output: Object.entries(st).map(([k, v]) => `${k} = ${typeof v === 'boolean' ? (v ? 'on' : 'off') : String(v)}`).join('\n') };
    }
    if (sub === 'set') {
      const k = rest[1] || ''; const v = String(rest[2] ?? '').toLowerCase();
      if (!['maintenance', 'signupOpen', 'broadcastBanner'].includes(k)) return { ok: false, output: 'Clés : maintenance | signupOpen | broadcastBanner' };
      if (!['on', 'off', 'true', 'false', '1', '0'].includes(v)) return { ok: false, output: 'Valeur : on | off' };
      const next = await store.setSettings({ [k]: v === 'on' || v === 'true' || v === '1' });
      return { ok: true, output: `✓ ${k} = ${next[k] ? 'on' : 'off'}` };
    }
    return { ok: false, output: 'Usage : settings show | settings set <clé> <on|off>' };
  }
  if (cmd === 'vod') {
    const sub = (rest[0] || 'list').toLowerCase();
    if (sub === 'list' || sub === 'ls') {
      const cat = rest.slice(1).join(' ');
      const items = await store.listVod({ includeInactive: true, category: cat || undefined });
      return { ok: true, output: items.length ? items.map((v) => `${v.active === false ? '○' : '●'}  [${v.category}]  ${v.title}${v.year ? ' (' + v.year + ')' : ''}  —  ${v.archiveId}`).join('\n') : 'Aucune œuvre.' };
    }
    return { ok: false, output: 'Usage : vod list [catégorie]' };
  }
  if (cmd === 'music' || cmd === 'musique') {
    const items = await store.listMusic({ includeInactive: true });
    return { ok: true, output: items.length ? items.map((m) => `${m.active === false ? '○' : '●'}  [${m.category}]  ${m.title}${m.artist ? ' — ' + m.artist : ''}  (${m.archiveId})`).join('\n') : 'Aucun album.' };
  }
  if (cmd === 'users' || cmd === 'clients') {
    const users = await store.listUsers();
    return { ok: true, output: users.length ? users.slice(0, 100).map((u) => `${String(u.id).slice(0, 8)}  ${[u.firstName, u.lastName].filter(Boolean).join(' ') || u.username || '—'}  (${u.conversations ?? 0} conv.)`).join('\n') + (users.length > 100 ? `\n… ${users.length - 100} de plus` : '') : 'Aucun client.' };
  }
  if (cmd === 'history') {
    const hist = await store.docList('admin_cmd');
    hist.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    return { ok: true, output: hist.slice(0, 25).reverse().map((h) => `${h.at || ''}  ${h.cmd}`).join('\n') || 'Aucun historique.' };
  }
  if (cmd === 'inbox') {
    if ((rest[0] || '').toLowerCase() === 'clear') {
      const docs = await store.docList('agent_inbox');
      for (const d of docs) await store.docDelete('agent_inbox', d.id);
      return { ok: true, output: `✓ Boîte agent vidée (${docs.length}).` };
    }
    const docs = await store.docList('agent_inbox');
    docs.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    return { ok: true, output: docs.length ? docs.slice(-30).map((d) => `${d.at || ''}  Vous : ${d.message}\n${d.reply ? '         Agent : ' + String(d.reply).split('\n').join('\n                 ') : ''}`).join('\n') : 'Aucun message à l\'agent.' };
  }
  // « agent <message> » ou texte libre en langage naturel → moteur d'agent (outils réels)
  const message = (cmd === 'agent' ? rest.join(' ') : raw).trim();
  const handled = await runAgentSafe(store, ctx, message);
  if (handled) return handled;
  // Aucune intention reconnue : boîte aux lettres + modèle externe si configuré.
  let st = {}; try { st = (await store.stats()) || {}; } catch { st = {}; }
  const context = `clients=${st.users ?? '?'}, chaînes=${st.channels ?? '?'}, catalogue v${CATALOG_VERSION}`;
  const reply = (await agentModelReply(enhancePrompt(message), context)) || agentLocalReply(message);
  await store.docPut('agent_inbox', `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, { message, reply, at: new Date().toISOString(), uid: ctx.uid || null });
  return { ok: true, output: reply };
}

/** Prompt modèle enrichi : l'agent doit pouvoir proposer des actions réelles. */
function enhancePrompt(message) {
  return message + '\n\n(Contexte : tu es dans le terminal super-admin OMNIX ; tu peux répondre, et indiquer une commande concrète quand une action est utile.)';
}

/** Appelle le moteur d'agent en lui fournissant les aides du routeur. */
async function runAgentSafe(store, ctx, message) {
  try {
    return await runAgent(store, ctx, message, {
      cleanChannelInput, assertPublicHost, cleanVodInput, normName,
      DEFAULT_CHANNELS, VOD_CATEGORIES,
    });
  } catch (e) {
    if (e instanceof ApiError) return { ok: false, output: e.message };
    return { ok: false, output: 'Erreur de l’agent : ' + (e?.message || String(e)) };
  }
}

async function adminRoute(method, path, ctx) {
  const store = await getStore();
  const sub = (path.replace(/^\/(api|omnix)\/admin/, '').replace(/\/+$/, '') || '/');
  const ADMIN_IDS = (process.env.ADMIN_USER_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
  // Mode démo (ADMIN_USER_IDS vide) = ouvert ; sinon l'uid doit figurer dans la liste.
  const isAdmin = ADMIN_IDS.length === 0 || ADMIN_IDS.includes(ctx.uid);

  // Soumission d'une demande de chaîne : ouvert à tout utilisateur connecté
  if (sub === '/channel-requests' && method === 'POST') {
    if (!ctx.uid) throw new ApiError(401, 'Authentification requise');
    const b = await json(ctx);
    const id = await store.createChannelRequest({ channelName: b.channelName || b.name, requestedUrl: b.requestedUrl || b.url, note: b.note, language: b.language || 'original', requesterId: ctx.uid || null });
    return { id };
  }

  if (!isAdmin) throw new ApiError(403, 'Accès super-admin refusé');

  // --- Console CMD super-admin -------------------------------------------------
  if (sub === '/cmd' && method === 'POST') {
    const b = await json(ctx);
    const line = String(b.cmd ?? b.command ?? b.message ?? '').slice(0, 8000);
    // Garde-fou : le terminal CMD ne doit jamais divulguer les secrets de configuration.
    // On n'examine que le PREMIER mot (le verbe) pour ne pas bloquer une chaîne nommée
    // « Keys » ou « Env » saisie comme argument d'une commande légitime.
    const verb = String(cmdTokens(line)[0] || '').toLowerCase();
    if (/^(env|printenv|export|setenv|getenv|process\.env|secrets?|keys?|vars?)$/.test(verb)) {
      return { ok: false, output: 'Refusé : le terminal CMD ne divulgue pas les variables d’environnement ni les secrets.' };
    }
    const res = await runAdminCmd(store, ctx, line);
    try {
      if (line.trim()) await store.docPut('admin_cmd', `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, { cmd: line.trim().slice(0, 2000), ok: !!res.ok, at: new Date().toISOString(), uid: ctx.uid || null });
    } catch {}
    return res;
  }
  if (sub === '/cmd/history' && method === 'GET') {
    const limit = Math.min(200, Math.max(1, Number(ctx.query?.limit) || 60));
    const docs = await store.docList('admin_cmd');
    docs.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    return docs.slice(0, limit).reverse().map((d) => ({ cmd: d.cmd, ok: d.ok !== false, at: d.at || d.createdAt || null }));
  }
  if (sub === '/cmd/inbox' && method === 'GET') {
    const docs = await store.docList('agent_inbox');
    docs.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    return docs.slice(-60).map((d) => ({ id: d.id, message: d.message, reply: d.reply || null, at: d.at || d.createdAt || null }));
  }

  if (sub === '/stats' && method === 'GET') return await store.stats();
  if (sub === '/users' && method === 'GET') return await store.listUsers();
  if (sub === '/broadcasts') {
    if (method === 'GET') return await store.listBroadcasts();
    if (method === 'POST') { const b = await json(ctx); const id = await store.createBroadcast({ title: b.title, body: b.body, authorId: ctx.uid }); return { id }; }
  }
  if (sub === '/settings') {
    if (method === 'GET') return await store.getSettings();
    if (method === 'PUT') { const b = await json(ctx); return await store.setSettings(b); }
  }
  // --- Chaînes TV (gestion) -------------------------------------------------
  if (sub === '/channels') {
    if (method === 'GET') { const items = await store.listChannels({ includeInactive: true }); return items.map((c) => channelView(c, { withPrivate: true })); }
    if (method === 'POST') {
      const ch = await store.createChannel(cleanChannelInput(await json(ctx)));
      // Traitement des demandes en attente : toute demande portant ce nom (ou cette URL) est acceptée.
      try {
        const pending = (await store.listChannelRequests()).filter((r) => r.status === 'pending');
        const norm = (x) => String(x || '').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
        for (const r of pending) {
          const a = norm(r.channel_name); const b = norm(ch.name);
          const sameName = !!a && (a === b || (a.length >= 3 && b.startsWith(a)));
          const sameUrl = r.requested_url && String(r.requested_url).trim() === ch.playUrl;
          if (sameName || sameUrl) await store.setChannelRequestStatus(r.id, 'approved', { url: ch.playUrl });
        }
      } catch {}
      return channelView(ch, { withPrivate: true });
    }
    if (method === 'DELETE') { const n = await store.clearChannels(); return { deleted: n }; }
  }
  // --- Sonde de lecture : teste un flux DEPUIS le serveur (statut, CORS, 1er extrait) ---
  // Retourne aussi une URL relais signée (/stream?u&e&s) pour vérifier le repli.
  // Placée AVANT le match /channels/:id (sinon « probe » serait pris pour un id).
  // Sonde par lots (budget ~7 s par appel) : si `remaining > 0`, le client rappelle avec
  // `offset` pour poursuivre. Permet de sonder 150+ chaînes malgré la limite de 10 s
  // par fonction serverless (sinon la requête était coupée et rien n'était enregistré).
  if (sub === '/channels/check-all' && method === 'POST') {
    const b = await json(ctx).catch(() => ({}));
    const ids = Array.isArray(b.ids) ? b.ids.map((x) => String(x)).slice(0, 40) : undefined;
    const offset = Math.max(0, Number(b.offset ?? ctx.query?.offset) || 0);
    const budgetMs = Math.min(8000, Math.max(1000, Number(b.budgetMs) || 7000));
    return await store.checkAllChannelHealth({ ids, offset, budgetMs });
  }
  // Variante GET pour les sondes unitaires groupées par identifiants (max 40 id/appel).
  if (sub === '/channels/check' && method === 'GET') {
    const ids = String(ctx.query?.ids || '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 40);
    return await store.checkAllChannelHealth({ ids, budgetMs: 7000 });
  }
  const hck = sub.match(/^\/channels\/([^/]+)\/check$/);
  if (hck && method === 'POST') return channelView(await store.checkChannelHealth(hck[1]), { withPrivate: true });
  if (sub === '/channels/probe' && method === 'GET') {
    const q = ctx.query || {};
    const url = String(q.url || '').trim();
    if (!validHttpUrl(url)) throw new ApiError(400, 'URL de flux invalide');
    const pu = assertPublicHost(url);
    // Refuse aussi les hôtes qui RÉSOLVENT vers une adresse privée (anti-SSRF DNS).
    try {
      const host = pu.hostname.replace(/^\[|\]$/g, '');
      if (!net.isIP(host)) {
        const recs = await dns.lookup(host, { all: true });
        if (!recs.length || recs.every((r) => isPrivateIp(r.address))) throw new ApiError(400, 'adresse refusée');
      }
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw new ApiError(400, 'hôte introuvable');
    }
    const relay = signedStreamPath(url);
    const out = { url, relay, via: 'server', region: process.env.VERCEL_REGION || null };
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 9000);
      const r = await fetch(url, {
        redirect: 'manual',
        signal: ctrl.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; OMNIX)', Accept: '*/*' },
      });
      clearTimeout(timer);
      out.status = r.status;
      out.contentType = r.headers.get('content-type');
      out.cors = r.headers.get('access-control-allow-origin');
      out.location = r.headers.get('location') || null;
      out.scheme = new URL(url).protocol;
      const buf = await r.arrayBuffer().catch(() => new ArrayBuffer(0));
      const txt = new TextDecoder().decode(new Uint8Array(buf.slice(0, 400)));
      out.bodyHead = txt.slice(0, 200);
      out.isM3U = txt.trimStart().startsWith('#EXTM3U');
      out.bytes = buf.byteLength;
    } catch (e) {
      out.error = e?.name === 'AbortError' ? 'timeout 9s' : (e?.message || String(e));
    }
    return out;
  }
  if (sub === '/channels/bulk' && method === 'POST') {
    const b = await json(ctx);
    let items = Array.isArray(b.items) ? b.items : (Array.isArray(b.channels) ? b.channels : null);
    if (!items && typeof b.m3u === 'string') items = parseM3U(b.m3u);
    if (!items) throw new ApiError(400, 'Liste de chaînes requise (items ou m3u)');
    const clean = [];
    for (const it of items) {
      try { clean.push(cleanChannelInput(it)); } catch { /* ignore les entrées invalides */ }
    }
    const added = await store.bulkCreateChannels(clean);
    return { added, total: clean.length };
  }
  const cm = sub.match(/^\/channels\/([^/]+)$/);
  if (cm) {
    const id = cm[1];
    if (method === 'PATCH' || method === 'PUT') {
      const b = await json(ctx);
      const patch = {};
      if (b.name !== undefined) patch.name = String(b.name).trim().slice(0, 160);
      if (b.group !== undefined) patch.group = String(b.group).trim().slice(0, 80) || 'Autres';
      if (b.logo !== undefined) patch.logo = b.logo ? String(b.logo).trim().slice(0, 500) : null;
      if (b.playUrl !== undefined) { if (!validHttpUrl(b.playUrl)) throw new ApiError(400, 'URL de flux invalide'); assertPublicHost(b.playUrl); patch.playUrl = String(b.playUrl).trim(); }
      if (b.active !== undefined) patch.active = !!b.active;
      if (b.sort !== undefined) patch.sort = Number(b.sort) || 0;
      const ch = await store.updateChannel(id, patch);
      if (!ch) throw new ApiError(404, 'Chaîne introuvable');
      return channelView(ch, { withPrivate: true });
    }
    if (method === 'DELETE') {
      const ok = await store.deleteChannel(id);
      if (!ok) throw new ApiError(404, 'Chaîne introuvable');
      return { ok: true };
    }
  }
  if (sub === '/activity' && method === 'GET') return await store.recentActivity(20);
  if (sub === '/metrics' && method === 'GET') return await store.metrics(14);

  // Catalogue « versions » (originale / française) — table `channels`.
  // Les chaînes TV lisibles en direct vivent dans `tv_channels` sous /admin/channels.
  if (sub === '/channel-catalog' && method === 'GET') return await store.listChannelCatalog();
  if (sub === '/channel-catalog' && method === 'POST') { const b = await json(ctx); return { id: await store.createChannelCatalog(b) }; }
  if (sub === '/channel-catalog/check-all' && method === 'POST') return await store.checkAllChannelCatalog();
  const cchk = sub.match(/^\/channel-catalog\/([^/]+)\/check$/);
  if (cchk && method === 'POST') return await store.checkChannelCatalog(cchk[1]);
  const ccm = sub.match(/^\/channel-catalog\/([^/]+)$/);
  if (ccm) {
    if (method === 'PUT') { const b = await json(ctx); return await store.updateChannelCatalog(ccm[1], b); }
    if (method === 'DELETE') { await store.deleteChannelCatalog(ccm[1]); return { ok: true }; }
  }
  // --- VOD (gestion) ---------------------------------------------------------
  if (sub === '/vod' && method === 'GET') {
    const items = await store.listVod({ includeInactive: true, category: ctx.query?.category || undefined });
    return items.map((v) => vodView(v));
  }
  if (sub === '/vod' && method === 'POST') {
    const v = await store.createVod(cleanVodInput(await json(ctx)));
    return vodView(v);
  }
  if (sub === '/vod/probe' && method === 'GET') {
    const id = String(ctx.query?.archiveId || '').trim();
    try { const best = await resolveArchiveBest(id); const list = await listArchivePlayable(id); return { archiveId: id, playable: !!best, best, count: list.length }; }
    catch (e) { if (e instanceof VodError) throw new ApiError(e.status, e.message); throw e; }
  }
  const vm = sub.match(/^\/vod\/([^/]+)$/);
  if (vm) {
    const id = vm[1];
    if (method === 'PATCH' || method === 'PUT') {
      const b = await json(ctx);
      const patch = {};
      if (b.title !== undefined) patch.title = String(b.title).trim().slice(0, 200);
      if (b.category !== undefined) patch.category = String(b.category).trim().slice(0, 60) || 'Films';
      if (b.kind !== undefined) patch.kind = b.kind;
      if (b.year !== undefined) patch.year = b.year ? Number(b.year) || null : null;
      if (b.license !== undefined) patch.license = b.license ? String(b.license).trim().slice(0, 200) : null;
      if (b.description !== undefined) patch.description = b.description ? String(b.description).trim().slice(0, 2000) : null;
      if (b.active !== undefined) patch.active = !!b.active;
      if (b.sort !== undefined) patch.sort = Number(b.sort) || 0;
      const v = await store.updateVod(id, patch);
      if (!v) throw new ApiError(404, 'Œuvre VOD introuvable');
      return vodView(v);
    }
    if (method === 'DELETE') {
      const ok = await store.deleteVod(id);
      if (!ok) throw new ApiError(404, 'Œuvre VOD introuvable');
      return { ok: true };
    }
  }

  // --- Musique (gestion) ---
  if (sub === '/music' && method === 'GET') {
    const items = await store.listMusic({ includeInactive: true, category: ctx.query?.category || undefined });
    return items.map((m) => ({ id: m.id, archiveId: m.archiveId, title: m.title, artist: m.artist || null, category: m.category, license: m.license || null, description: m.description || null, active: m.active !== false, sort: m.sort || 0, thumbnail: `https://archive.org/services/img/${encodeURIComponent(m.archiveId)}` }));
  }
  if (sub === '/music' && method === 'POST') {
    const b = await json(ctx);
    const archiveId = String(b.archiveId ?? '').trim();
    const title = String(b.title ?? '').trim().slice(0, 200);
    if (!/^[A-Za-z0-9._-]{2,160}$/.test(archiveId)) throw new ApiError(400, 'Identifiant archive.org invalide');
    if (!title) throw new ApiError(400, 'Titre requis');
    const m = await store.createMusic({ archiveId, title, artist: b.artist || null, category: b.category || 'Classique', license: b.license || null, description: b.description || null, active: b.active === undefined ? true : !!b.active, sort: Number(b.sort) || 0 });
    return { id: m.id, archiveId: m.archiveId, title: m.title, category: m.category };
  }
  const mmu = sub.match(/^\/music\/([^/]+)$/);
  if (mmu && method === 'DELETE') { const ok = await store.deleteMusic(mmu[1]); if (!ok) throw new ApiError(404, 'Album introuvable'); return { ok: true }; }
  if (sub === '/music/probe' && method === 'GET') {
    const id = String(ctx.query?.archiveId || '').trim();
    try { const tracks = await listArchiveAudio(id); return { archiveId: id, tracks: tracks.length, first: tracks[0] || null }; }
    catch (e) { if (e instanceof AudioError) throw new ApiError(e.status, e.message); throw e; }
  }

  // Demandes de chaînes : lecture + changement de statut (admin)
  if (sub === '/channel-requests' && method === 'GET') return await store.listChannelRequests();
  const rm = sub.match(/^\/channel-requests\/([^/]+)$/);
  if (rm) {
    if (method === 'PUT') {
      const b = await json(ctx);
      const extra = {};
      if (b.url !== undefined) extra.url = String(b.url).trim();
      if (b.note !== undefined) extra.note = b.note;
      return await store.setChannelRequestStatus(rm[1], b.status, extra);
    }
  }
  throw new ApiError(404, `Admin : ${method} ${path}`);
}

export async function routeApi(method, path, ctx) {
  if (path === '/api/health' || path === '/omnix/health') { const s = await getStore(); return { ok: true, store: s.constructor.name }; }
  // Diagnostic public : le service d'identité (API d'origine) est-il joignable depuis ce
  // déploiement ? Utile car les routes /omnix/* privées en dépendent désormais.
  if (path === '/omnix/identity/status' && method === 'GET') {
    const { identityHealth } = await import('./identity.mjs');
    return await identityHealth();
  }
  // Endpoint public : santé des chaînes TV (page « État du service », sans authentification)
  if ((path === '/omnix/tv/status' || path === '/omnix/channel-catalog') && method === 'GET') {
    const chs = await (await getStore()).listChannels();
    return chs.map((c) => ({
      id: c.id, name: c.name, category: c.group || null, status: c.health || 'unknown',
      logo: c.logo || null,
      playUrl: c.playUrl, active: c.active !== false, sort: c.sort || 0,
      last_error: c.lastError || null, checked_at: c.checkedAt || null,
    }));
  }
  // Endpoint public : inventaire musique (métadonnées seules, sans source).
  if (path === '/omnix/music/status' && method === 'GET') {
    const items = await (await getStore()).listMusic();
    const byCategory = {};
    for (const m of items) byCategory[m.category] = (byCategory[m.category] || 0) + 1;
    return { total: items.length, byCategory, categories: MUSIC_CATEGORIES, items: items.map((m) => ({ id: m.id, archiveId: m.archiveId, title: m.title, artist: m.artist || null, category: m.category })) };
  }
  // Endpoint public : inventaire VOD (métadonnées seules, sans source) pour vérifier le catalogue.
  if (path === '/omnix/vod/status' && method === 'GET') {
    const items = await (await getStore()).listVod();
    const byCat = {};
    for (const v of items) byCat[v.category] = (byCat[v.category] || 0) + 1;
    const out = { total: items.length, byCategory: byCat, items: items.map((v) => ({ id: v.id, archiveId: v.archiveId, title: v.title, category: v.category, kind: v.kind, year: v.year || null })) };
    // Diagnostic de lisibilité (optionnel) : /omnix/vod/status?check=<archiveId>
    const check = String(ctx.query?.check || '').trim();
    if (check) {
      try { const best = await resolveArchiveBest(check); out.check = { archiveId: check, playable: !!best, file: best ? best.name : null, url: best ? best.url : null }; }
      catch (e) { out.check = { archiveId: check, playable: false, error: e?.message || String(e) }; }
    }
    return out;
  }
  // Assistant public OMNIX AI (/ai) : questions en langage naturel, lecture seule
  // sur le catalogue réel (chaînes TV, VOD, musique) — aucune action d'admin.
  if ((path === '/omnix/ai/ask' || path === '/api/ai/ask') && method === 'POST') {
    const b = await json(ctx).catch(() => ({}));
    const msg = String(b.message ?? b.q ?? b.text ?? '').slice(0, 1200);
    const store = await getStore();
    const r = await runPublicAgent(store, msg);
    return r ? { ok: r.ok !== false, reply: r.output } : { ok: true, reply: null };
  }
  if (path.startsWith('/api/admin') || path.startsWith('/omnix/admin')) return await adminRoute(method, path, ctx);
  if (path.startsWith('/api/messages') || path.startsWith('/omnix/messages')) return await messagesRoute(method, path, ctx);
  if (path.startsWith('/api/tv') || path.startsWith('/omnix/tv')) return await tvRoute(method, path, ctx);
  if (path.startsWith('/api/vod') || path.startsWith('/omnix/vod')) return await vodRoute(method, path, ctx);
  if (path.startsWith('/api/music') || path.startsWith('/omnix/music')) return await musicRoute(method, path, ctx);
  if (path.startsWith('/api/news') || path.startsWith('/omnix/news')) return await newsRoute(method, path, ctx);
  if (path.startsWith('/api/market') || path.startsWith('/omnix/market')) return await marketRoute(method, path, ctx);
  if (path.startsWith('/api/communities') || path.startsWith('/omnix/communities')) return await communityRoute(method, path, ctx);
  if (path.startsWith('/api/files') || path.startsWith('/omnix/files')) return await filesRoute(method, path, ctx);
  if (path.startsWith('/api/calls') || path.startsWith('/omnix/calls')) return await callsRoute(method, path, ctx);
  throw new ApiError(404, 'Introuvable');
}

export { ApiError };
