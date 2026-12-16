// OMNIX — résolveur audio pour le streaming musical (fichiers MP3 hébergés sur Internet Archive).
//
// Fonction sœur de server/vod-archive.mjs (qui ne garde que MP4/M4V/WEBM). Ici on garde
// uniquement les fichiers .mp3 (ou .m4a/.ogg en dernier recours), avec cache mémoire 6 h.
// Aucun DRM : Musopen (classique), Live Music Archive (concerts autorisés), LibriVox.

export class AudioError extends Error { constructor(status, message) { super(message); this.status = status; } }

const UA = 'OMNIX-Music/1.0 (+https://omnix-web-chi.vercel.app)';
const CACHE_TTL_MS = 6 * 3600 * 1000;
/** @type {Map<string, { at: number, items: any[] }>} */
const cache = new Map();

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

function audioScore(f) {
  const name = String(f.name || '').toLowerCase();
  if (!/\.(mp3|m4a|ogg|opus)$/.test(name)) return -1;
  let score = 0;
  if (name.endsWith('.mp3')) score += 50;
  if (name.endsWith('.m4a')) score += 20;
  if (name.includes('_64kb')) score -= 5;        // dérivé très compressé : OK mais moins bon
  if (name.includes('_128kb')) score += 5;
  if (name.includes('_vbr')) score += 3;
  const size = Number(f.size) || 0;
  if (size > 0 && size < 60000) return -1;       // vignettes / faux fichiers
  return score;
}

const popScore = (x) => x.score ?? 0;
const trackTitle = (name) => String(name || '').replace(/\.[a-z0-9]+$/i, '').replace(/_(64kb|128kb|vbr|hq)$/i, '').replace(/[_]+/g, ' ').trim();

export async function listArchiveAudio(archiveId) {
  const id = String(archiveId || '').trim();
  if (!/^[A-Za-z0-9._-]{2,160}$/.test(id)) throw new AudioError(400, 'Identifiant archive.org invalide');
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
    throw new AudioError(502, e?.name === 'AbortError' ? 'archive.org : délai dépassé' : 'archive.org injoignable');
  }
  clearTimeout(timer);
  if (res.status === 404) throw new AudioError(404, 'Album introuvable sur archive.org');
  if (!res.ok) throw new AudioError(502, `archive.org : HTTP ${res.status}`);
  const data = await res.json().catch(() => null);
  if (!data || data.is_dark) throw new AudioError(404, 'Album non disponible');

  const files = Array.isArray(data.files) ? data.files : [];
  const byBase = new Map();
  for (const f of files) {
    const sc = audioScore(f);
    if (sc < 0) continue;
    const size = Number(f.size) || 0;
    if (size > 1.5e9) continue;
    const base = trackTitle(f.name).toLowerCase();
    const cur = byBase.get(base);
    if (!cur || sc > cur.score) {
      byBase.set(base, {
        name: f.name, title: trackTitle(f.name), format: f.format || null, size: size || null,
        duration: parseLength(f.length), score: sc,
        url: `https://archive.org/download/${encodeURIComponent(id)}/${f.name.split('/').map(encodeURIComponent).join('/')}`,
      });
    }
  }
  const items = [...byBase.values()].sort((a, b) => String(a.title).localeCompare(String(b.title), 'fr', { numeric: true })).slice(0, 400);
  const meta = data.metadata || {};
  const out = items.map((p, i) => ({
    ...p, index: i + 1, archiveId: id,
    license: meta.licenseurl || meta.rights || null,
    thumbnail: `https://archive.org/services/img/${encodeURIComponent(id)}`,
  }));
  cache.set(id, { at: Date.now(), items: out });
  return out;
}
