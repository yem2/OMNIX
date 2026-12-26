// OMNIX — résolveur VOD pour les œuvres du domaine public hébergées sur Internet Archive.
//
// Un item archive.org ne contient pas toujours un fichier lisible par le navigateur
// (parfois seulement MPEG2/OGV, parfois un item « dark » ou verrouillé), et le nom du
// fichier MP4 varie d’un item à l’autre. Ce module interroge /metadata/<id> et choisit
// le meilleur fichier réellement lisible (MP4/H.264 de préférence), avec cache mémoire.

export class VodError extends Error { constructor(status, message) { super(message); this.status = status; } }

const UA = 'OMNIX-VOD/1.0 (+https://omnix-web-chi.vercel.app)';
const CACHE_TTL_MS = 6 * 3600 * 1000;

/** @type {Map<string, { at: number, items: any[] }>} */
const cache = new Map();

/** Formate une durée en secondes ISO-8601 ou "MM:SS"/"HH:MM:SS" en secondes. */
function parseLength(v) {
  if (v === undefined || v === null || v === '') return null;
  const s = String(v).trim();
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s));
  const m = s.match(/^(\d+):(\d{1,2}):(\d{1,2})(\.\d+)?$/);
  if (m) return Math.round(Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]));
  const m2 = s.match(/^(\d{1,3}):(\d{1,2})(\.\d+)?$/);
  if (m2) return Math.round(Number(m2[1]) * 60 + Number(m2[2]));
  return null;
}

/** Score un fichier : MP4/H.264 lisible par <video> (hors DRM) mieux noté que OGV/MPEG2. */
function fileScore(f) {
  const name = String(f.name || '').toLowerCase();
  const fmt = String(f.format || '').toLowerCase();
  if (!/\.(mp4|m4v|webm)$/.test(name)) return -1;
  let score = 0;
  if (name.endsWith('.mp4') || name.endsWith('.m4v')) score += 50;
  if (fmt.includes('h.264') || fmt.includes('mpeg4') || fmt.includes('mp4')) score += 30;
  if (fmt.includes('512kb')) score += 5;              // dérivé léger, démarre vite
  if (/\.(ogv|ogg)$/.test(name)) score -= 40;         // Ogg = support navigateur inégal
  if (fmt.includes('webm')) score += 10;
  // On privilégie une taille raisonnable (pas un master de plusieurs Go).
  const size = Number(f.size) || 0;
  if (size > 0 && size < 2.2e9) score += 8;
  if (size > 6e9) score -= 15;
  if (f.length && parseLength(f.length) > 60) score += 3;
  return score;
}

function pickPlayable(files) {
  const cands = (files || [])
    .map((f) => ({ f, s: fileScore(f) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => b.s - a.s || (Number(a.f.size) || 0) - (Number(b.f.size) || 0));
  return cands.length ? cands[0].f : null;
}

/**
 * Liste les fichiers lisibles d’un item archive.org (avec cache).
 * Retourne `[]` si l’item est dark/verrouillé ou ne contient aucun fichier lisible.
 */
export async function listArchivePlayable(archiveId) {
  const id = String(archiveId || '').trim();
  if (!/^[A-Za-z0-9._-]{2,160}$/.test(id)) throw new VodError(400, 'Identifiant archive.org invalide');
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.items;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  let res;
  try {
    res = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}`, {
      signal: ctrl.signal, headers: { 'User-Agent': UA, Accept: 'application/json' },
    });
  } catch (e) {
    clearTimeout(timer);
    throw new VodError(502, e?.name === 'AbortError' ? 'archive.org : délai dépassé' : 'archive.org injoignable');
  }
  clearTimeout(timer);
  if (res.status === 404) throw new VodError(404, 'Œuvre introuvable sur archive.org');
  if (!res.ok) throw new VodError(502, `archive.org : HTTP ${res.status}`);
  const data = await res.json().catch(() => null);
  if (!data || data.is_dark) throw new VodError(404, 'Œuvre non disponible (retirée ou restreinte)');

  const files = Array.isArray(data.files) ? data.files : [];
  const playable = [];
  for (const f of files) {
    if (fileScore(f) < 0) continue;
    const size = Number(f.size) || 0;
    if (size > 0 && size > 8e9) continue; // masters trop lourds pour le streaming web
    playable.push({
      name: f.name,
      format: f.format || null,
      size: size || null,
      duration: parseLength(f.length),
      score: fileScore(f),
      url: `https://archive.org/download/${encodeURIComponent(id)}/${f.name.split('/').map(encodeURIComponent).join('/')}`,
    });
  }
  // Trie : MP4/H.264 d’abord (score), puis par taille croissante (démarrage plus rapide).
  playable.sort((a, b) => {
    const A = popScore(a), B = popScore(b);
    return B - A || (a.size || 0) - (b.size || 0);
  });
  const meta = data.metadata || {};
  const out = playable.map((p) => ({
    ...p,
    archiveId: id,
    license: meta.licenseurl || meta.rights || null,
    thumbnail: `https://archive.org/services/img/${encodeURIComponent(id)}`,
  }));
  cache.set(id, { at: Date.now(), items: out });
  return out;
}

const popScore = (x) => x.score ?? 0;

/** Racine d’un nom de fichier sans extension ni suffixe de variante (512kb, ipod, hd…). */
const baseName = (name) => String(name || '').replace(/\.[a-z0-9]+$/i, '').replace(/_(512kb|64kb|256kb|ia|hd|sd|ipod|mobile|small|large|restored|colorized)$/i, '').replace(/\s+/g, ' ').trim();

/** Choisit l’unique meilleur fichier lisible pour un item (film principal = la plus longue durée), ou null. */
export async function resolveArchiveBest(archiveId) {
  const list = await listArchivePlayable(archiveId);
  if (!list.length) return null;
  const mp4 = list.filter((x) => /\.(mp4|m4v|webm)$/i.test(x.name));
  const pool = mp4.length ? mp4 : list;
  // Le film principal est celui qui dure le plus longtemps ; à durée égale, le meilleur score
  // (dérivé 512Kb/H.264 léger d’abord). Évite de choisir une bande-annonce ou un extrait.
  const withDur = pool.filter((x) => x.duration);
  const cands = withDur.length ? withDur : pool;
  const maxDur = Math.max(...cands.map((x) => x.duration || 0));
  const main = cands.filter((x) => !x.duration || x.duration >= maxDur * 0.9);
  main.sort((a, b) => popScore(b) - popScore(a) || (a.size || 0) - (b.size || 0));
  return main[0];
}

/**
 * Résout une playlist multi-épisodes (séries) : tous les fichiers lisibles de l’item,
 * dédupliqués (un seul fichier par épisode, la variante la mieux notée), triés par nom,
 * éventuellement filtrés par `episode` (index 1-based ou nom exact).
 */
export async function resolveArchiveEpisodes(archiveId, episode) {
  const list = await listArchivePlayable(archiveId);
  const byBase = new Map();
  for (const x of list) {
    if (!/\.(mp4|m4v|webm)$/i.test(x.name)) continue;
    const k = baseName(x.name).toLowerCase();
    const cur = byBase.get(k);
    if (!cur || popScore(x) > popScore(cur)) byBase.set(k, x);
  }
  const uniq = [...byBase.values()].sort((a, b) =>
    String(baseName(a.name)).localeCompare(String(baseName(b.name)), 'fr', { numeric: true }));
  const eps = uniq.slice(0, 300).map((x, i) => ({
    index: i + 1,
    name: baseName(x.name),
    url: x.url,
    size: x.size,
    duration: x.duration,
    format: x.format,
  }));
  let chosen = null;
  if (episode !== undefined && episode !== null && episode !== '') {
    const asNum = Number(episode);
    if (Number.isFinite(asNum) && asNum >= 1 && asNum <= eps.length) chosen = eps[asNum - 1];
    else chosen = eps.find((e) => e.name === String(episode) || e.name.toLowerCase() === String(episode).toLowerCase()) || null;
    if (!chosen) throw new VodError(404, 'Épisode introuvable');
  }
  return { episodes: eps, chosen };
}
