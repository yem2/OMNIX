// OMNIX — routeur HTTP partagé (messagerie + super-admin).
// Sert de cœur à la fois pour le serveur autonome (server/api.mjs) et pour les
// route handlers Next (src/app/api/messages, src/app/api/admin) déployés sur Vercel.
//
// `ctx` (contexte de requête) fourni par chaque intégration :
//   { uid, name, avatar, contentType, async json(), async raw(): Buffer, async text() }
import { createHmac, randomUUID } from 'node:crypto';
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
import { omnixPlusRoute } from './omnix-plus.mjs';
import { parseMultipart } from './multipart.mjs';
import { ACCOUNT_PATH, authRoute, isLocalAuth, getAccountsService } from './accounts.mjs';
import { SOCIAL_PATH, socialRoute } from './social.mjs';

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
    await store.logMediaActivity(ctx.uid, 'tv', ch.id, ch.name);
    // Lecture directe côté client (url) + repli relayé signé HMAC (/stream?u&e&s) si STREAM_SECRET est configuré.
    const relay = signedStreamPath(ch.playUrl);
    return { url: ch.playUrl, quality: b.quality || 'auto', id: ch.id, name: ch.name, ...(relay ? { relay } : {}) };
  }
  throw new ApiError(404, `TV : ${method} ${path}`);
}

// OMNIX IPTV : formules, abonnement courant et appareils. Volontairement
// sans paiement branché (voir iptv_subscriptions.status, toujours 'pending'
// tant qu'aucun prestataire n'est intégré) — lecture seule pour l'instant.
async function iptvRoute(method, path, ctx) {
  const sub = path.replace(/^\/(api|omnix)\/iptv/, '') || '/';
  if (sub === '/plans' && method === 'GET') {
    return { items: await store.listIptvPackages() };
  }
  if (sub === '/me' && method === 'GET') {
    if (!ctx.uid) throw new ApiError(401, 'Non authentifié');
    const [subscription, devices] = await Promise.all([
      store.getIptvSubscription(ctx.uid),
      store.listIptvDevices(ctx.uid),
    ]);
    return { subscription, devices };
  }
  throw new ApiError(404, `IPTV : ${method} ${path}`);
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
    createdAt: v.createdAt || null, updatedAt: v.updatedAt || null,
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
        await store.logMediaActivity(ctx.uid, 'vod', item.id, `${item.title} — ${chosen.name}`);
        return { id: item.id, title: item.title, url: chosen.url, name: chosen.name, episode: chosen.index, episodes: list, kind: item.kind };
      }
      const best = await resolveArchiveBest(item.archiveId);
      if (!best) throw new ApiError(404, 'Aucun fichier lisible pour cette œuvre');
      await store.logMediaActivity(ctx.uid, 'vod', item.id, item.title);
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
function normName(x) {
  return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, ' ').replace(/\b(1080p|720p|576p|540p|480p|360p|240p)\b/g, ' ')
    .replace(/[^a-z0-9+]+/g, ' ').trim();
}
const AGENT_GENERIC_REPLY = "Message enregistré pour l'agent OMNIX. Tapez `help` pour les commandes disponibles, ou `agent <message>` pour échanger.";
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
  return AGENT_GENERIC_REPLY;
}
/** Prépare la demande de la console CMD pour le modèle : langue et rôle explicites. */
function enhancePrompt(message) {
  return `Demande du super-admin OMNIX (répondre en français, de façon courte et concrète) : ${String(message).slice(0, 2000)}`;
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
  // Fail closed : aucune identité n'est super-admin tant que la liste n'est
  // pas explicitement configurée. Évite qu'un déploiement oublié en mode démo
  // donne l'accès à la console d'administration à tous les comptes connectés.
  const isAdmin = ADMIN_IDS.length > 0 && !!ctx.uid && ADMIN_IDS.includes(ctx.uid);

  // Soumission d'une demande de chaîne : ouvert à tout utilisateur connecté
  if (sub === '/channel-requests' && method === 'POST') {
    if (!ctx.uid) throw new ApiError(401, 'Authentification requise');
    const b = await json(ctx);
    const id = await store.createChannelRequest({ channelName: b.channelName || b.name, requestedUrl: b.requestedUrl || b.url, note: b.note, language: b.language || 'original', requesterId: ctx.uid || null });
    return { id };
  }

  if (!isAdmin) throw new ApiError(403, 'Accès super-admin refusé');
  if (sub === '/access' && method === 'GET') return { isAdmin: true };
  if (sub === '/plans' && method === 'GET') return (await store.docGet('site_config', 'plans')) || { items: [] };
  if (sub === '/plans' && method === 'PUT') {
    const b = await json(ctx);
    const terms = { monthly: { duration: '1 mois', billingMode: 'monthly' }, annual: { duration: '12 mois', billingMode: 'annual' }, lifetime: { duration: 'Accès à vie', billingMode: 'one-time' } };
    const allowed = new Set(Object.keys(terms));
    const submittedIds = Array.isArray(b.items) ? b.items.map((p) => String(p?.id)) : [];
    if (submittedIds.length !== allowed.size || new Set(submittedIds).size !== allowed.size || submittedIds.some((id) => !allowed.has(id))) {
      throw new ApiError(400, 'Catalogue OMNIX+ invalide');
    }
    const items = b.items.map((p) => ({
      id: String(p.id),
      name: String(p.name || '').trim().slice(0, 48),
      featured: !!p.featured,
      active: !!p.active,
      description: String(p.description || '').trim().slice(0, 180),
      duration: terms[String(p.id)].duration,
      billingMode: terms[String(p.id)].billingMode,
      renewal: String(p.renewal || '').trim().slice(0, 180),
      cancellation: String(p.cancellation || '').trim().slice(0, 180),
      benefits: Array.isArray(p.benefits) ? p.benefits.slice(0, 20).map((s) => String(s).trim().slice(0, 120)).filter(Boolean) : [],
      priceLabel: String(p.priceLabel || 'Prix et devise à confirmer').trim().slice(0, 64),
    }));
    if (items.some((p) => !p.name || !p.duration || !p.renewal || !p.cancellation || p.benefits.length === 0)) throw new ApiError(400, 'Chaque formule doit avoir une durée, des modalités et au moins un avantage');
    await store.docPut('site_config', 'plans', { items, updatedAt: new Date().toISOString(), updatedBy: ctx.uid });
    return { items };
  }

  // --- Console CMD super-admin -------------------------------------------------
  if (sub === '/cmd' && method === 'POST') {
    const b = await json(ctx);
    const message = String(b.message ?? b.cmd ?? b.command ?? '').slice(0, 8000).trim();
    if (!message) return { ok: true, output: 'Écris ta demande en langage naturel pour continuer.' };
    // La zone CMD est un assistant graphique : le texte passe par l’agent,
    // jamais par l’interpréteur de commandes CLI.
    let res = await runAgentSafe(store, ctx, message);
    if (!res) {
      let st = {}; try { st = (await store.stats()) || {}; } catch { st = {}; }
      const context = `clients=${st.users ?? '?'}, chaînes=${st.channels ?? '?'}, catalogue v${CATALOG_VERSION}`;
      // Tout message libre est pris en compte : modèle externe si configuré, sinon
      // réponse locale par thème ou, à défaut, l'état réel de la plateforme.
      const local = agentLocalReply(message);
      let accounts = st.users ?? '?';
      if (isLocalAuth()) { try { accounts = await (await getAccountsService()).countAccounts(); } catch {} }
      const snapshot = `État réel : ${accounts} comptes, ${st.channels ?? '?'} chaînes, catalogue v${CATALOG_VERSION}.`;
      const output = (await agentModelReply(enhancePrompt(message), context))
        || (local !== AGENT_GENERIC_REPLY ? local : `${snapshot} Votre demande a été enregistrée dans la boîte agent (onglet Inbox). Tapez \`help\` pour les commandes précises, ou configurez AI_API_URL et AI_API_KEY pour des réponses libres.`);
      res = { ok: true, output };
      try { await store.docPut('agent_inbox', `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, { message, reply: output, at: new Date().toISOString(), uid: ctx.uid || null }); } catch {}
    }
    try {
      await store.docPut('admin_cmd', `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, { cmd: message.slice(0, 2000), ok: !!res.ok, at: new Date().toISOString(), uid: ctx.uid || null });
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
  if (sub === '/payments' && method === 'GET') return await store.listPlusPayments();
  if (sub === '/users' && method === 'GET') {
    await store.docPut('admin_audit', `users-list-${Date.now()}-${Math.random().toString(36).slice(2,6)}`, { actorId:ctx.uid, action:'list_users', at:new Date().toISOString() });
    return await store.listUsers();
  }
  const userDetail = sub.match(/^\/users\/([^/]+)$/);
  if (userDetail && method === 'GET') {
    await store.docPut('admin_audit', `user-detail-${Date.now()}-${Math.random().toString(36).slice(2,6)}`, { actorId:ctx.uid, targetId:userDetail[1], action:'view_user_diagnostic', at:new Date().toISOString() });
    const result = await store.getAdminUserDetail(userDetail[1]);
    if (!result) throw new ApiError(404, 'Compte utilisateur OMNIX introuvable');
    return result;
  }
  const userControl = sub.match(/^\/users\/([^/]+)\/control$/);
  if (userControl && method === 'PUT') {
    const targetId = userControl[1];
    if (ADMIN_IDS.includes(targetId)) throw new ApiError(400, 'Un compte super-administrateur ne peut pas être suspendu depuis cette console');
    const b = await json(ctx);
    const suspended = !!b.suspended;
    const reason = String(b.reason || '').trim().slice(0, 500);
    let until = null;
    if (suspended && b.until) { const t=Date.parse(b.until); if (!Number.isFinite(t) || t <= Date.now()) throw new ApiError(400, 'Date de fin de suspension invalide'); until = new Date(t).toISOString(); }
    if (suspended && !reason) throw new ApiError(400, 'Un motif est requis pour suspendre un compte');
    const control = await store.setAccountControl(targetId, { suspended, reason, until }, ctx.uid);
    await store.docPut('admin_user_audit', `${Date.now()}-${Math.random().toString(36).slice(2,8)}`, { targetId, suspended, reason: control.reason, until, actorId: ctx.uid, at: new Date().toISOString() });
    return control;
  }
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
  // --- IPTV (admin) : formules et droits de diffusion — voir iptv_packages/iptv_licenses.
  // Aucun paiement ici : seule l'édition des formules et le suivi des droits.
  if (sub === '/iptv/packages' && method === 'GET') return { items: await store.listIptvPackages({ includeInactive: true }) };
  const patchPkg = sub.match(/^\/iptv\/packages\/([^/]+)$/);
  if (patchPkg && method === 'PATCH') {
    const updated = await store.updateIptvPackage(patchPkg[1], await json(ctx));
    if (!updated) throw new ApiError(404, 'Formule introuvable');
    return updated;
  }
  if (sub === '/iptv/licenses') {
    if (method === 'GET') return { items: await store.listIptvLicenses() };
    if (method === 'POST') return await store.upsertIptvLicense(await json(ctx));
  }
  const patchLic = sub.match(/^\/iptv\/licenses\/([^/]+)$/);
  if (patchLic && method === 'PATCH') return await store.upsertIptvLicense({ ...(await json(ctx)), id: patchLic[1] });
  if (patchLic && method === 'DELETE') { await store.deleteIptvLicense(patchLic[1]); return { deleted: true }; }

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

async function supportRoute(method, path, ctx) {
  requireUid(ctx);
  const store = await getStore();
  const threadId = String(ctx.uid);
  const thread = async () => (await store.docGet('support_threads', threadId)) || { userId: threadId, messages: [], status: 'open' };
  if (path.endsWith('/thread/open') && method === 'POST') {
    const t = await thread();
    if (!t.id) await store.docPut('support_threads', threadId, t);
    return { ok: true, id: threadId };
  }
  if (path.endsWith('/thread/messages') && method === 'GET') return { messages: (await thread()).messages || [] };
  if (path.endsWith('/thread/messages') && method === 'POST') {
    const b = await json(ctx);
    const content = String(b.content || '').trim();
    if (!content || content.length > 5000) throw new ApiError(400, 'Le message doit contenir entre 1 et 5000 caractères');
    const t = await thread();
    const message = { id: randomUUID(), senderId: threadId, fromUser: true, content, createdAt: new Date().toISOString() };
    t.messages = [...(t.messages || []), message].slice(-500);
    await store.docPut('support_threads', threadId, t);
    return message;
  }
  if (path.endsWith('/thread/attachment') && method === 'POST') {
    const raw = await readRawFrom(ctx);
    if (raw.length > 8 * 1024 * 1024) throw new ApiError(413, 'La pièce jointe ne doit pas dépasser 8 Mo');
    const { file } = parseMultipart(raw, ctx.contentType);
    if (!file) throw new ApiError(400, 'Aucun fichier reçu');
    if (!/^image\/(jpeg|png|webp)|application\/pdf|text\/plain$/i.test(file.mime)) throw new ApiError(415, 'Format non pris en charge (JPG, PNG, WebP, PDF ou texte)');
    const t = await thread();
    const message = { id: randomUUID(), senderId: threadId, fromUser: true, content: `Pièce jointe : ${file.name.slice(0, 160)}`, attachment: { name: file.name.slice(0, 160), mime: file.mime, data: `data:${file.mime};base64,${file.buffer.toString('base64')}` }, createdAt: new Date().toISOString() };
    t.messages = [...(t.messages || []), message].slice(-500);
    await store.docPut('support_threads', threadId, t);
    return { ok: true, id: message.id };
  }
  throw new ApiError(404, `Support : ${method} ${path}`);
}

async function accountRoute(method, path, ctx) {
  requireUid(ctx);
  if (path.endsWith('/device-heartbeat') && method === 'POST') {
    const id = String(ctx.deviceId || '');
    if (!/^[a-f0-9-]{30,40}$/i.test(id)) throw new ApiError(400, 'Identifiant d’appareil invalide');
    const store = await getStore();
    if (ctx.name || ctx.avatar || ctx.username || ctx.firstName) await store.upsertUser({ id: ctx.uid, username: ctx.username, firstName: ctx.firstName ?? ctx.name, lastName: ctx.lastName, avatarUrl: ctx.avatar });
    await store.touchDevice(ctx.uid, id, ctx.deviceName);
    return { ok: true, seenAt: new Date().toISOString() };
  }
  throw new ApiError(404, `Compte : ${method} ${path}`);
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
  if (path === '/omnix/plans' && method === 'GET') {
    const cfg = await (await getStore()).docGet('site_config', 'plans');
    return { items: Array.isArray(cfg?.items) ? cfg.items : [] };
  }
  const adminIds = (process.env.ADMIN_USER_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const isSuperAdmin = !!ctx.uid && adminIds.includes(ctx.uid);
  if (ctx.uid && !isSuperAdmin && (path.startsWith('/omnix/') || path.startsWith('/api/'))) {
    const control = await (await getStore()).getAccountControl(ctx.uid);
    if (control?.suspended && (!control.until || new Date(control.until).getTime() > Date.now())) {
      throw new ApiError(403, control.reason ? `Accès OMNIX suspendu : ${control.reason}` : 'Accès OMNIX suspendu temporairement');
    }
  }
  if (isLocalAuth() && SOCIAL_PATH.test(path)) return await socialRoute(method, path, ctx);
  if (isLocalAuth() && ACCOUNT_PATH.test(path)) return await authRoute(method, path, ctx);
  if (path.startsWith('/api/account') || path.startsWith('/omnix/account')) return await accountRoute(method, path, ctx);
  if (path.startsWith('/api/plus') || path.startsWith('/omnix/plus')) return await omnixPlusRoute(method, path, ctx);
  if (path.startsWith('/api/support') || path.startsWith('/omnix/support')) return await supportRoute(method, path, ctx);
  if (path.startsWith('/api/admin') || path.startsWith('/omnix/admin')) return await adminRoute(method, path, ctx);
  if (path.startsWith('/api/messages') || path.startsWith('/omnix/messages')) return await messagesRoute(method, path, ctx);
  if (path.startsWith('/api/tv') || path.startsWith('/omnix/tv')) return await tvRoute(method, path, ctx);
  if (path.startsWith('/api/iptv') || path.startsWith('/omnix/iptv')) return await iptvRoute(method, path, ctx);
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
