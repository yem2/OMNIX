// OMNIX — chaînes TV (route handler Vercel, préfixe /api/tv/*).
// Existe pour que l'ancienne page src/app/iptv/page.tsx (qui appelle
// 'tv/live/channels' via l'helper api()) atteigne le vrai catalogue Postgres
// au lieu de tomber dans le proxy générique /api/:path* -> unie.space.
// Même routeur partagé que /omnix/tv/*, voir ce fichier pour le détail.
import { routeApi, ApiError } from '@root/server/router.mjs';
import { NextResponse, type NextRequest } from 'next/server';
import { resolveIdentity } from '@root/server/identity.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handle(req: NextRequest) {
  const h = req.headers;
  // Identité VÉRIFIÉE auprès de l'API d'origine (jeton Bearer) : les en-têtes
  // X-User-Id / X-User-Name ne sont plus acceptés tels quels (usurpation sinon).
  const who = await resolveIdentity(req);
  const ctx = {
    uid: who.uid,
    name: who.name,
    avatar: who.avatar,
    username: (who as any).username,
    firstName: (who as any).firstName,
    lastName: (who as any).lastName,
    identityError: !!who.upstreamError,
    contentType: h.get('content-type') || '',
    query: Object.fromEntries(req.nextUrl.searchParams.entries()),
    async text() { return await req.text(); },
    async raw() { return Buffer.from(await req.arrayBuffer()); },
  };
  const path = req.nextUrl.pathname;
  try {
    const data = await routeApi(req.method, path, ctx as any);
    return NextResponse.json(data ?? null);
  } catch (e: any) {
    const status = e instanceof ApiError ? e.status : 500;
    if (!(e instanceof ApiError)) console.error(e);
    return NextResponse.json({ error: e?.message || 'Erreur serveur' }, { status });
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
