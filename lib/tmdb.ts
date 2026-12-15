export type MediaType = 'movie' | 'tv';

export type TmdbItem = {
  id: number;
  media_type?: MediaType;
  title?: string; name?: string; // movie vs tv
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  release_date?: string; first_air_date?: string;
};

export type Provider = { provider_id: number; provider_name: string; logo_path: string };

async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const qs = new URLSearchParams(params).toString();
  const r = await fetch(`/api/tmdb/${path}${qs ? `?${qs}` : ''}`);
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || `TMDB HTTP ${r.status}`);
  return r.json();
}

export const poster = (path: string | null, size: 'w342' | 'w500' | 'original' = 'w342') =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : null;

export const title = (it: TmdbItem) => it.title || it.name || '';
export const year = (it: TmdbItem) => (it.release_date || it.first_air_date || '').slice(0, 4);

export const trending = (type: MediaType | 'all' = 'all', window: 'day' | 'week' = 'week') =>
  tmdb<{ results: TmdbItem[] }>(`trending/${type}/${window}`).then((r) => r.results);

export const search = (type: MediaType, query: string, page = 1) =>
  tmdb<{ results: TmdbItem[]; total_pages: number }>(`search/${type}`, { query, page: String(page) });

export const details = (type: MediaType, id: number) =>
  tmdb<TmdbItem & { genres: { id: number; name: string }[]; runtime?: number; number_of_seasons?: number }>(`${type}/${id}`);

/** Plateformes légales où regarder (par région), fourni par TMDB/JustWatch. */
export const watchProviders = (type: MediaType, id: number, region = 'FR') =>
  tmdb<{ results: Record<string, { link: string; flatrate?: Provider[]; rent?: Provider[]; buy?: Provider[] }> }>(`${type}/${id}/watch/providers`)
    .then((r) => r.results[region] ?? null);
