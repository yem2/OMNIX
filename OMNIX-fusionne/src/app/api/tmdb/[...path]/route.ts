import { NextRequest, NextResponse } from 'next/server';

/**
 * Proxy serveur vers l'API publique de The Movie Database (TMDB).
 * Source 100% légale de métadonnées (affiches, synopsis, casting, plateformes
 * de diffusion légales) - PAS un lecteur vidéo : aucun flux de film/série
 * n'est servi ici, voir README « Volontairement laissé de côté ».
 *
 * Nécessite une clé gratuite sur https://www.themoviedb.org/settings/api,
 * gardée côté serveur (TMDB_API_KEY, sans préfixe NEXT_PUBLIC_) pour ne
 * jamais apparaître dans le bundle envoyé au navigateur.
 *
 * Ce fichier est servi par le système de fichiers Next (app/api/...), donc
 * il passe AVANT la règle de réécriture générique '/api/:path*' → API_ORIGIN
 * définie dans next.config.mjs (comportement par défaut de Next.js : les
 * routes du projet sont résolues avant les rewrites "afterFiles").
 */

const TMDB = 'https://api.themoviedb.org/3';

export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const key = process.env.TMDB_API_KEY;
  if (!key) return NextResponse.json({ error: 'TMDB_API_KEY manquante côté serveur (.env.local)' }, { status: 501 });

  const path = (await params).path.join('/');
  const qs = new URLSearchParams(req.nextUrl.searchParams);
  qs.set('api_key', key);
  if (!qs.get('language')) qs.set('language', 'fr-FR');

  const r = await fetch(`${TMDB}/${path}?${qs.toString()}`, { next: { revalidate: 300 } });
  const body = await r.text();
  return new NextResponse(body, { status: r.status, headers: { 'Content-Type': 'application/json' } });
}
