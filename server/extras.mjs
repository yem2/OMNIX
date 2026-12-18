// OMNIX — routes additionnelles : streaming musical, actualités RSS, marketplace,
// communautés, stockage personnel et signalisation d'appels « sans WebSocket ».
//
// Tout est servi par le même routeur (`router.mjs`) et donc automatiquement par les
// route handlers Next `/omnix/*` (préfixe ajouté côté client dans `src/lib/api.ts`).
import { getStore, ApiError } from './store.mjs';
import { listArchiveAudio, AudioError } from './archive-audio.mjs';
import { MUSIC_CATEGORIES } from './music-default.mjs';

const uidOf = (ctx) => { if (!ctx.uid) throw new ApiError(401, 'Authentification requise'); return ctx.uid; };
const nowIso = () => new Date().toISOString();
const str = (v, max = 300) => String(v ?? '').trim().slice(0, max);

async function readJson(ctx) {
  const ct = ctx.contentType || '';
  if (!ct.includes('application/json')) return {};
  try { return JSON.parse(await ctx.text()); } catch { throw new ApiError(400, 'JSON invalide'); }
}

// --- MUSIQUE ----------------------------------------------------------------
function musicView(m) {
  return {
    id: m.id, archiveId: m.archiveId, title: m.title, artist: m.artist || null,
    category: m.category || 'Classique', license: m.license || null, description: m.description || null,
    active: m.active !== false, sort: m.sort || 0,
    createdAt: m.createdAt || null, updatedAt: m.updatedAt || null,
    thumbnail: `https://archive.org/services/img/${encodeURIComponent(m.archiveId)}`,
    cover: `https://archive.org/services/img/${encodeURIComponent(m.archiveId)}`,
  };
}

export async function musicRoute(method, path, ctx) {
  const store = await getStore();
  const uid = uidOf(ctx);
  const sub = path.replace(/^\/(api|omnix)\/music/, '').replace(/\/+$/, '') || '/';
  const q = ctx.query || {};

  if ((sub === '/' || sub === '/items' || sub === '/catalog') && method === 'GET') {
    const items = await store.listMusic({ category: q.category || undefined, q: q.q || undefined });
    return { categories: MUSIC_CATEGORIES, items: items.map(musicView), thumbs: true };
  }
  if (sub === '/categories' && method === 'GET') return { categories: MUSIC_CATEGORIES };

  const rt = sub.match(/^\/items\/([^/]+)\/tracks$/);
  if (rt && method === 'GET') {
    const m = await store.getMusic(rt[1]);
    if (!m) throw new ApiError(404, 'Album introuvable');
    try { const tracks = await listArchiveAudio(m.archiveId); return { item: musicView(m), tracks }; }
    catch (e) { if (e instanceof AudioError) throw new ApiError(e.status, e.message); throw e; }
  }
  const rr = sub.match(/^\/items\/([^/]+)\/resolve$/);
  if (rr && method === 'POST') {
    const m = await store.getMusic(rr[1]);
    if (!m) throw new ApiError(404, 'Album introuvable');
    const b = await readJson(ctx);
    try {
      const tracks = await listArchiveAudio(m.archiveId);
      if (!tracks.length) throw new ApiError(404, 'Aucune piste audio pour cet album');
      let chosen = tracks[0];
      if (b.track !== undefined && b.track !== null && b.track !== '') {
        const n = Number(b.track);
        if (Number.isFinite(n) && n >= 1 && n <= tracks.length) chosen = tracks[n - 1];
        else chosen = tracks.find((t) => t.name === String(b.track) || t.title === String(b.track)) || chosen;
      }
      await store.logMediaActivity(uid, 'music', m.id, `${m.title} — ${chosen.title}`);
      return { item: musicView(m), url: chosen.url, name: chosen.name, title: chosen.title, track: chosen.index, duration: chosen.duration, tracks };
    } catch (e) { if (e instanceof AudioError) throw new ApiError(e.status, e.message); throw e; }
  }
  const gt = sub.match(/^\/items\/([^/]+)$/);
  if (gt && method === 'GET') {
    const m = await store.getMusic(gt[1]);
    if (!m) throw new ApiError(404, 'Album introuvable');
    return musicView(m);
  }
  throw new ApiError(404, `Musique : ${method} ${path}`);
}

// --- ACTUALITÉS (flux RSS/Atom publics, agrégés et mis en cache) -----------
const FEEDS = [
  { id: 'crtv', nom: 'CRTV', url: 'https://crtv.cm/cont/rss/feedNouvellesCrtv.xml', langue: 'fr', rubrique: 'Cameroun', kind: 'article' },
  { id: 'journalducameroun', nom: 'Journal du Cameroun', url: 'https://fr.journalducameroun.com/feed/', langue: 'fr', rubrique: 'Cameroun', kind: 'article' },
  { id: 'africanews', nom: 'Africanews', url: 'https://www.africanews.com/feed/rss', langue: 'fr', rubrique: 'Afrique', kind: 'article' },
  { id: 'rfi-afrique', nom: 'RFI Afrique', url: 'https://www.rfi.fr/fr/afrique/rss', langue: 'fr', rubrique: 'Afrique', kind: 'article' },
  { id: 'france24', nom: 'France 24', url: 'https://www.france24.com/fr/rss', langue: 'fr', rubrique: 'International', kind: 'article' },
  { id: 'bbc-afrique', nom: 'BBC Afrique', url: 'https://feeds.bbci.co.uk/afrique/rss.xml', langue: 'fr', rubrique: 'Afrique', kind: 'article' },
  { id: 'equinoxe-youtube', nom: 'Équinoxe TV', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCXriNfPc0bkHIp0G9YTwYEw', langue: 'fr', rubrique: 'Cameroun', kind: 'video' },
  { id: 'canal2-youtube', nom: 'Canal 2 International', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCli7mxfNrS0BBtlo5DwCt8Q', langue: 'fr', rubrique: 'Cameroun', kind: 'video' },
  { id: 'vision4-youtube', nom: 'Vision 4', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCsn8TRCZtOQxfMlQKgH0biw', langue: 'fr', rubrique: 'Cameroun', kind: 'video' },
  { id: 'nzuimanto-telegram', nom: 'N’Zui Manto · Telegram (à recouper)', url: 'https://t.me/s/NZUIMANTO1', langue: 'fr', rubrique: 'Cameroun', kind: 'telegram' },
];
const NEWS_TTL_MS = 5 * 60 * 1000;
/** @type {Map<string, { at: number, items: any[] }>} */
const newsCache = new Map();

function decodeEntities(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}
function tag(block, name) {
  const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, 'i');
  const m = block.match(re); return m ? decodeEntities(m[1]) : '';
}
function linkOf(block) {
  const links = [...String(block || '').matchAll(/<link\b([^>]*)\/?\s*>/gi)];
  const alternate = links.find((m) => /\brel=["']alternate["']/i.test(m[1]));
  const match = alternate || links.find((m) => /\bhref=["']/i.test(m[1]));
  const href = match?.[1]?.match(/\bhref=["']([^"']+)["']/i)?.[1];
  if (href) return decodeEntities(href);
  return tag(block, 'link');
}
function parseFeed(xml, feed) {
  const out = [];
  // Groupe NON capturant : sinon `split` renvoie le délimiteur (« item ») dans le
  // tableau et tous les blocs sont décalés -> aucun article n'était extrait.
  const blocks = String(xml || '').split(/<(?:item|entry)[\s>]/i).slice(1);
  for (const b of blocks) {
    if (!b) continue;
    const title = tag(b, 'title');
    const videoId = tag(b, 'yt:videoId');
    const rawLink = linkOf(b);
    const link = videoId ? `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}` : rawLink;
    if (!title || !link || !/^https:\/\//i.test(link)) continue;
    const imgM = b.match(/<enclosure[^>]+url="([^"]+)"[^>]*type="image/i) || b.match(/<media:content[^>]+url="([^"]+)"/i) || b.match(/<media:thumbnail[^>]+url="([^"]+)"/i);
    out.push({
      id: `${feed.id}:${videoId || tag(b, 'guid') || link}`.slice(0, 300), videoId: videoId || null,
      type: videoId ? 'video' : 'article',
      titre: title, resume: tag(b, 'description') || tag(b, 'summary') || tag(b, 'content:encoded') || tag(b, 'content') || tag(b, 'media:description'),
      source: feed.nom, sourceId: feed.id, rubrique: feed.rubrique, langue: feed.langue, url: link,
      image: imgM ? decodeEntities(imgM[1]) : videoId ? `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg` : null,
      publie: tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date') || null,
    });
    if (out.length >= 60) break;
  }
  return out;
}
function parseTelegram(xml, feed) {
  const out = [];
  const blocks = String(xml || '').split(/tgme_widget_message_wrap/).slice(1);
  for (const block of blocks) {
    const link = block.match(/href=["'](https?:\/\/t\.me\/NZUIMANTO1\/\d+)["']/i)?.[1];
    const content = block.match(/class=["'][^"']*tgme_widget_message_text[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1];
    if (!link || !content) continue;
    const text = decodeEntities(content.replace(/<br\s*\/?\s*>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (text.length < 24) continue;
    const published = block.match(/<time[^>]+datetime=["']([^"']+)["']/i)?.[1] || null;
    out.push({ id: `${feed.id}:${link.split('/').pop()}`, videoId: null, type: 'article', titre: text.slice(0, 140), resume: text, source: feed.nom, sourceId: feed.id, rubrique: feed.rubrique, langue: feed.langue, url: link, image: null, publie: published });
    if (out.length >= 40) break;
  }
  return out;
}

async function loadNews(feed) {
  const hit = newsCache.get(feed.id);
  if (hit && Date.now() - hit.at < NEWS_TTL_MS) return hit.items;
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(feed.url, { signal: ctrl.signal, headers: { 'User-Agent': 'OMNIX-News/1.0 (+https://omnix-web-chi.vercel.app)', Accept: 'application/rss+xml, application/xml, text/xml, text/html, */*' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const xml = await res.text();
    const items = feed.kind === 'telegram' ? parseTelegram(xml, feed) : parseFeed(xml, feed);
    newsCache.set(feed.id, { at: Date.now(), items });
    return items;
  } catch (e) {
    if (hit) return hit.items; // on garde le dernier bon résultat plutôt qu'une page vide
    return [];
  } finally { clearTimeout(timer); }
}

export async function newsRoute(method, path, ctx) {
  uidOf(ctx);
  const sub = path.replace(/^\/(api|omnix)\/news/, '').replace(/\/+$/, '') || '/';
  const q = ctx.query || {};
  if ((sub === '/' || sub === '/items' || sub === '/articles') && method === 'GET') {
    const lists = await Promise.all(FEEDS.map((f) => loadNews(f)));
    let items = lists.flat();
    if (q.rubrique) items = items.filter((i) => i.rubrique === q.rubrique);
    if (q.source) items = items.filter((i) => i.sourceId === q.source || i.source === q.source || i.id.startsWith(q.source + ':'));
    if (q.media === 'video') items = items.filter((i) => i.type === 'video');
    if (q.media === 'article') items = items.filter((i) => i.type !== 'video');
    if (q.q) { const t = String(q.q).toLowerCase(); items = items.filter((i) => `${i.titre} ${i.resume || ''}`.toLowerCase().includes(t)); }
    items.sort((a, b) => new Date(b.publie || 0).getTime() - new Date(a.publie || 0).getTime());
    return { fetchedAt: nowIso(), sources: FEEDS.map((f) => ({ id: f.id, nom: f.nom, rubrique: f.rubrique, kind: f.kind })), rubriques: [...new Set(FEEDS.map((f) => f.rubrique))], items: items.slice(0, 300) };
  }
  if (sub === '/sources' && method === 'GET') return { sources: FEEDS.map((f) => ({ id: f.id, nom: f.nom, rubrique: f.rubrique, kind: f.kind })) };
  throw new ApiError(404, `Actualités : ${method} ${path}`);
}

// --- MARKETPLACE ------------------------------------------------------------
function listingView(l) {
  return {
    id: l.id, title: l.title, description: l.description || null, price: l.price || 0, currency: l.currency || 'FCFA',
    category: l.category || 'Divers', city: l.city || null, condition: l.condition || null, photoUrl: l.photoUrl || null,
    sellerId: l.sellerId || null, sellerName: l.sellerName || null, status: l.status || 'active',
    createdAt: l.createdAt || null, updatedAt: l.updatedAt || null,
  };
}
export async function marketRoute(method, path, ctx) {
  const store = await getStore();
  const uid = uidOf(ctx);
  const sub = path.replace(/^\/(api|omnix)\/market/, '').replace(/\/+$/, '') || '/';
  const q = ctx.query || {};

  if ((sub === '/' || sub === '/listings') && method === 'GET') {
    let items = await store.docList('market');
    // Seuls les annonces actifs + les annonces du vendeur lui-même.
    items = items.filter((l) => l.status !== 'removed' && (l.status !== 'sold' || l.sellerId === uid));
    if (q.category) items = items.filter((l) => l.category === q.category);
    if (q.q) { const t = String(q.q).toLowerCase(); items = items.filter((l) => `${l.title} ${l.description || ''}`.toLowerCase().includes(t)); }
    items.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    return { items: items.map((l) => ({ ...listingView(l), mine: l.sellerId === uid })) };
  }
  if ((sub === '/' || sub === '/listings') && method === 'POST') {
    const b = await readJson(ctx);
    const title = str(b.title, 140); if (!title) throw new ApiError(400, 'Titre requis');
    const price = Math.max(0, Math.round(Number(b.price) || 0));
    const id = crypto.randomUUID();
    const doc = await store.docPut('market', id, {
      title, description: str(b.description, 3000) || null, price, currency: str(b.currency || 'FCFA', 10),
      category: str(b.category || 'Divers', 60), city: str(b.city, 80) || null, condition: str(b.condition, 40) || null,
      photoUrl: str(b.photoUrl, 800) || null, status: 'active',
      sellerId: uid, sellerName: str(ctx.name || 'Vendeur', 120),
    });
    return { ...listingView(doc), mine: true };
  }
  const lm = sub.match(/^\/listings\/([^/]+)$/);
  if (lm) {
    const id = lm[1]; const cur = await store.docGet('market', id);
    if (!cur) throw new ApiError(404, 'Annonce introuvable');
    if (method === 'GET') return { ...listingView(cur), mine: cur.sellerId === uid };
    if (method === 'DELETE' || method === 'PUT' || method === 'PATCH') {
      if (cur.sellerId !== uid) throw new ApiError(403, 'Seul le vendeur peut modifier cette annonce');
      if (method === 'DELETE') { await store.docDelete('market', id); return { ok: true }; }
      const b = await readJson(ctx);
      const patch = {};
      if (b.title !== undefined) patch.title = str(b.title, 140) || cur.title;
      if (b.description !== undefined) patch.description = str(b.description, 3000);
      if (b.price !== undefined) patch.price = Math.max(0, Math.round(Number(b.price) || 0));
      if (b.currency !== undefined) patch.currency = str(b.currency, 10) || 'FCFA';
      if (b.category !== undefined) patch.category = str(b.category, 60);
      if (b.city !== undefined) patch.city = str(b.city, 80) || null;
      if (b.condition !== undefined) patch.condition = str(b.condition, 40) || null;
      if (b.photoUrl !== undefined) patch.photoUrl = str(b.photoUrl, 800) || null;
      if (b.status !== undefined && ['active', 'sold'].includes(b.status)) patch.status = b.status;
      return { ...listingView(await store.docPut('market', id, patch)), mine: true };
    }
  }
  throw new ApiError(404, `Marketplace : ${method} ${path}`);
}

// --- COMMUNAUTÉS (groupes thématiques) --------------------------------------
export async function communityRoute(method, path, ctx) {
  const store = await getStore();
  const uid = uidOf(ctx);
  const sub = path.replace(/^\/(api|omnix)\/communities/, '').replace(/\/+$/, '') || '/';

  if ((sub === '/' || sub === '/items') && method === 'GET') {
    const items = await store.docList('community');
    return { items: items.map((c) => ({ ...c, membersCount: (c.members || []).length, joined: (c.members || []).includes(uid) })) };
  }
  if ((sub === '/' || sub === '/items') && method === 'POST') {
    const b = await readJson(ctx);
    const name = str(b.name, 80); if (!name) throw new ApiError(400, 'Nom de la communauté requis');
    const id = crypto.randomUUID();
    const doc = await store.docPut('community', id, {
      name, description: str(b.description, 1000) || null, theme: str(b.theme || 'Général', 60),
      creatorId: uid, creatorName: str(ctx.name || 'Membre', 120), members: [uid],
    });
    return { ...doc, membersCount: 1, joined: true };
  }
  const cm = sub.match(/^\/items\/([^/]+)(\/join|\/posts)?(?:\/([^/]+))?(?:\/(vote|rsvp))?$/);
  if (cm) {
    const id = cm[1]; const action = cm[2] || ''; const subId = cm[3] || ''; const postAction = cm[4] || '';
    const cur = await store.docGet('community', id);
    if (!cur) throw new ApiError(404, 'Communauté introuvable');
    if (!action && method === 'GET') return { ...cur, membersCount: (cur.members || []).length, joined: (cur.members || []).includes(uid) };
    if (!action && method === 'DELETE') {
      if (cur.creatorId !== uid) throw new ApiError(403, 'Seul le créateur peut supprimer la communauté');
      await store.docDelete('community', id);
      return { ok: true };
    }
    if (action === '/join') {
      if (method !== 'POST' && method !== 'DELETE') throw new ApiError(405, 'Méthode non autorisée');
      const members = new Set(cur.members || []);
      if (method === 'DELETE') members.delete(uid); else members.add(uid);
      const doc = await store.docPut('community', id, { members: [...members] });
      return { ...doc, membersCount: members.size, joined: members.has(uid) };
    }
    if (action === '/posts') {
      const posts = Array.isArray(cur.posts) ? cur.posts : [];
      const viewPost = (post) => {
        if (post.kind === 'poll') {
          const counts = (post.options || []).map((option, index) => ({ index, label: option, votes: Object.values(post.votes || {}).filter((vote) => vote === index).length }));
          return { ...post, votes: undefined, voteCounts: counts, myVote: post.votes?.[uid] ?? null };
        }
        if (post.kind === 'event') { const rsvps = post.rsvps || []; return { ...post, rsvps: undefined, rsvpCount: rsvps.length, attending: rsvps.includes(uid) }; }
        return post;
      };
      if (!subId && method === 'GET') return { items: posts.map(viewPost) };
      if (!subId && method === 'POST') {
        const b = await readJson(ctx);
        if (!(cur.members || []).includes(uid)) throw new ApiError(403, 'Rejoignez la communauté pour publier');
        const kind = ['poll', 'event'].includes(b.kind) ? b.kind : 'post';
        const content = str(b.content, 2000);
        const title = str(b.title, 140);
        if (kind === 'post' && !content) throw new ApiError(400, 'Message requis');
        if (kind === 'poll' && (!title || !Array.isArray(b.options) || b.options.map((x) => str(x, 100)).filter(Boolean).length < 2)) throw new ApiError(400, 'Un sondage nécessite une question et au moins deux choix');
        if (kind === 'event' && (!title || !b.startsAt || !Number.isFinite(Date.parse(b.startsAt)))) throw new ApiError(400, 'Un événement nécessite un titre et une date valides');
        const post = { id: crypto.randomUUID(), kind, authorId: uid, authorName: str(ctx.name || 'Membre', 120), content, createdAt: nowIso() };
        if (kind === 'poll') { post.title = title; post.options = b.options.map((x) => str(x, 100)).filter(Boolean).slice(0, 8); post.votes = {}; }
        if (kind === 'event') { post.title = title; post.startsAt = new Date(b.startsAt).toISOString(); post.location = str(b.location, 160) || null; post.rsvps = []; }
        const doc = await store.docPut('community', id, { posts: [post, ...posts].slice(0, 200) });
        return { items: doc.posts.map(viewPost) };
      }
      if (subId && postAction === 'vote' && method === 'POST') {
        const target = posts.find((p) => p.id === subId);
        if (!target || target.kind !== 'poll') throw new ApiError(404, 'Sondage introuvable');
        if (!(cur.members || []).includes(uid)) throw new ApiError(403, 'Rejoignez la communauté pour voter');
        const b = await readJson(ctx); const option = Number(b.option);
        if (!Number.isInteger(option) || option < 0 || option >= target.options.length) throw new ApiError(400, 'Choix invalide');
        const updated = { ...target, votes: { ...(target.votes || {}), [uid]: option } };
        const doc = await store.docPut('community', id, { posts: posts.map((p) => p.id === subId ? updated : p) });
        return { item: viewPost(doc.posts.find((p) => p.id === subId)) };
      }
      if (subId && postAction === 'rsvp' && method === 'POST') {
        const target = posts.find((p) => p.id === subId);
        if (!target || target.kind !== 'event') throw new ApiError(404, 'Événement introuvable');
        if (!(cur.members || []).includes(uid)) throw new ApiError(403, 'Rejoignez la communauté pour répondre');
        const b = await readJson(ctx); const attending = b.attending !== false;
        const rsvps = new Set(target.rsvps || []); attending ? rsvps.add(uid) : rsvps.delete(uid);
        const updated = { ...target, rsvps: [...rsvps] };
        const doc = await store.docPut('community', id, { posts: posts.map((p) => p.id === subId ? updated : p) });
        return { item: { ...doc.posts.find((p) => p.id === subId), rsvpCount: rsvps.size, attending: rsvps.has(uid), rsvps: undefined } };
      }
      // Suppression d'un message : auteur du message ou créateur de la communauté.
      if (subId && method === 'DELETE') {
        const target = posts.find((p) => p.id === subId);
        if (!target) throw new ApiError(404, 'Message introuvable');
        if (target.authorId !== uid && cur.creatorId !== uid) throw new ApiError(403, 'Suppression non autorisée');
        const doc = await store.docPut('community', id, { posts: posts.filter((p) => p.id !== subId) });
        return { items: doc.posts || [] };
      }
    }
  }
  throw new ApiError(404, `Communautés : ${method} ${path}`);
}

// --- STOCKAGE (fichiers personnels : métadonnées + contenu base64) ----------
const MAX_FILE_BYTES = 1.5 * 1024 * 1024; // 1,5 Mo par fichier (limite corps serverless Vercel)
const FILES_QUOTA_BYTES = 20 * 1024 * 1024; // 20 Mo par compte (total des fichiers)
function fileView(f, withData = false) {
  const v = { id: f.id, name: f.name, mime: f.mime || 'application/octet-stream', size: Number(f.size) || 0, folder: f.folder || 'Général', createdAt: f.createdAt || null, updatedAt: f.updatedAt || null };
  if (withData) v.dataUrl = f.dataUrl || null;
  return v;
}
export async function filesRoute(method, path, ctx) {
  const store = await getStore();
  const uid = uidOf(ctx);
  const sub = path.replace(/^\/(api|omnix)\/files/, '').replace(/\/+$/, '') || '/';

  if ((sub === '/' || sub === '/items') && method === 'GET') {
    const all = await store.docList('files').then((l) => l.filter((f) => f.ownerId === uid));
    all.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    const used = all.reduce((n, f) => n + (Number(f.size) || 0), 0);
    return { items: all.map((f) => fileView(f)), quota: { used, limit: FILES_QUOTA_BYTES, files: all.length } };
  }
  if ((sub === '/' || sub === '/items') && method === 'POST') {
    const b = await readJson(ctx);
    const name = str(b.name, 200); if (!name) throw new ApiError(400, 'Nom du fichier requis');
    const dataUrl = String(b.dataUrl || '');
    if (!/^data:[^;]+;base64,/i.test(dataUrl) && !/^[A-Za-z0-9+/=\s]+$/.test(dataUrl)) throw new ApiError(400, 'Contenu du fichier invalide (base64 attendu)');
    const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    const size = Math.floor(Buffer.from(b64, 'base64').length);
    if (size > MAX_FILE_BYTES) throw new ApiError(413, 'Fichier trop volumineux (1,5 Mo max par fichier)');
    // Quota global de 20 Mo par compte (le quota annoncé par GET /files doit être appliqué).
    const mineFiles = await store.docList('files').then((l) => l.filter((f) => f.ownerId === uid));
    const usedBytes = mineFiles.reduce((n, f) => n + (Number(f.size) || 0), 0);
    if (usedBytes + size > FILES_QUOTA_BYTES) throw new ApiError(413, 'Espace de stockage plein (20 Mo max par compte)');
    const mime = (dataUrl.match(/^data:([^;]+);/i)?.[1] || b.mime || 'application/octet-stream').slice(0, 120);
    const id = crypto.randomUUID();
    const doc = await store.docPut('files', id, {
      ownerId: uid, name, mime, size, folder: str(b.folder || 'Général', 80),
      dataUrl: dataUrl.startsWith('data:') ? dataUrl : `data:${mime};base64,${b64.replace(/\s+/g, '')}`,
    });
    return fileView(doc);
  }
  const fm = sub.match(/^\/items\/([^/]+)(\/download)?$/);
  if (fm) {
    const id = fm[1]; const cur = await store.docGet('files', id);
    if (!cur || cur.ownerId !== uid) throw new ApiError(404, 'Fichier introuvable');
    if (method === 'GET') return fileView(cur, !!fm[2]);
    if (method === 'DELETE') { await store.docDelete('files', id); return { ok: true }; }
    if (method === 'PUT' || method === 'PATCH') {
      const b = await readJson(ctx);
      return fileView(await store.docPut('files', id, { name: b.name !== undefined ? str(b.name, 200) || cur.name : cur.name, folder: b.folder !== undefined ? str(b.folder, 80) : cur.folder }));
    }
  }
  throw new ApiError(404, `Stockage : ${method} ${path}`);
}

// --- SIGNALISATION D'APPELS SANS WEBSOCKET (relais par polling) -------------
// Utilise les documents génériques (collection `calls`). Permet aux appels audio/
// vidéo de fonctionner derrière un hébergement 100 % serverless (Vercel) quand
// NEXT_PUBLIC_REALTIME_URL n'est pas configuré : chaque participant dépose ses
// messages (offer/answer/ice/bye) et relit ceux de l'autre toutes les ~1,2 s.
export async function callsRoute(method, path, ctx) {
  const store = await getStore();
  const uid = uidOf(ctx);
  const sub = path.replace(/^\/(api|omnix)\/calls/, '').replace(/\/+$/, '') || '/';

  if (sub === '/start' && method === 'POST') {
    const b = await readJson(ctx);
    const to = str(b.to, 80); const kind = b.kind === 'video' ? 'video' : 'audio';
    if (!to) throw new ApiError(400, 'Destinataire requis');
    if (to === uid) throw new ApiError(400, 'Impossible de s’appeler soi-même');
    if (!b.offer) throw new ApiError(400, 'Offre SDP requise');
    const id = crypto.randomUUID();
    await store.docPut('calls', id, {
      from: uid, fromName: str(ctx.name || b.name || 'Appelant', 120), to, kind, status: 'ringing',
      seq: 1, createdAt: nowIso(), updatedAt: nowIso(),
      offer: b.offer, answer: null, callerIce: [], calleeIce: [], ended: false, endedBy: null, endedReason: null,
    });
    return { callId: id, status: 'ringing' };
  }

  // Mes appels entrants (destinataire = moi) encore en sonnerie / récents.
  if (sub === '/incoming' && method === 'GET') {
    const all = await store.docList('calls');
    const items = all.filter((c) => c.to === uid && c.status === 'ringing' && !c.ended && Date.now() - new Date(c.createdAt).getTime() < 60000)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 3)
      .map((c) => ({ callId: c.id, from: { id: c.from, name: c.fromName }, kind: c.kind, offer: c.offer, createdAt: c.createdAt }));
    return { items };
  }
  // État d'un appel (les deux participants) : utilisé en polling par le client.
  const cm = sub.match(/^\/([^/]+)(?:\/(answer|ice|accept|decline|hangup))?$/);
  if (cm) {
    const id = cm[1]; const action = cm[2] || '';
    const cur = await store.docGet('calls', id);
    if (!cur) throw new ApiError(404, 'Appel introuvable');
    if (cur.from !== uid && cur.to !== uid) throw new ApiError(403, 'Appel non autorisé');
    if (!action && method === 'GET') {
      // Ne divulgue à chacun que ce qui le concerne.
      const isCaller = cur.from === uid;
      return {
        callId: cur.id, kind: cur.kind, status: cur.status, seq: cur.seq || 0,
        from: { id: cur.from, name: cur.fromName }, to: cur.to,
        offer: isCaller ? null : cur.offer, answer: isCaller ? cur.answer : null,
        ice: isCaller ? (cur.calleeIce || []) : (cur.callerIce || []),
        ended: !!cur.ended, endedReason: cur.endedReason || null,
      };
    }
    if (!action && method === 'DELETE') {
      // N'efface que l'historique d'un appel TERMINÉ (sinon un participant pouvait
      // supprimer l'appel en cours de l'autre).
      if (!cur.ended) throw new ApiError(409, 'Appel en cours : raccrochez avant de supprimer');
      await store.docDelete('calls', id); return { ok: true };
    }
    if (action === 'accept' && method === 'POST') {
      if (cur.to !== uid) throw new ApiError(403, 'Seul le destinataire peut accepter');
      const doc = await store.docPut('calls', id, { status: 'accepted', seq: (cur.seq || 0) + 1 });
      return { callId: doc.id, status: doc.status, seq: doc.seq };
    }
    if (action === 'answer' && method === 'POST') {
      const b = await readJson(ctx);
      if (cur.to !== uid) throw new ApiError(403, 'Seul le destinataire peut répondre');
      if (!b.answer) throw new ApiError(400, 'Réponse SDP requise');
      const doc = await store.docPut('calls', id, { answer: b.answer, status: 'accepted', seq: (cur.seq || 0) + 1 });
      return { callId: doc.id, status: doc.status, seq: doc.seq };
    }
    if (action === 'ice' && method === 'POST') {
      if (cur.ended) throw new ApiError(409, 'Appel terminé');
      const b = await readJson(ctx);
      if (!b.candidate) throw new ApiError(400, 'Candidat ICE requis');
      const isCaller = cur.from === uid;
      const key = isCaller ? 'callerIce' : 'calleeIce';
      const list = Array.isArray(cur[key]) ? [...cur[key], b.candidate].slice(-40) : [b.candidate];
      const doc = await store.docPut('calls', id, { [key]: list, seq: (cur.seq || 0) + 1 });
      return { callId: doc.id, seq: doc.seq };
    }
    if (action === 'decline' && method === 'POST') {
      if (cur.to !== uid) throw new ApiError(403, 'Seul le destinataire peut refuser');
      const doc = await store.docPut('calls', id, { status: 'declined', ended: true, endedBy: uid, endedReason: 'declined', seq: (cur.seq || 0) + 1 });
      return { callId: doc.id, status: doc.status, seq: doc.seq };
    }
    if (action === 'hangup' && method === 'POST') {
      const doc = await store.docPut('calls', id, { status: 'ended', ended: true, endedBy: uid, endedReason: 'hangup', seq: (cur.seq || 0) + 1 });
      return { callId: doc.id, status: doc.status, seq: doc.seq };
    }
  }
  throw new ApiError(404, `Appels : ${method} ${path}`);
}
