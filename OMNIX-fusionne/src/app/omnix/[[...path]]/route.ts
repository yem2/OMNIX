// OMNIX — routes additionnelles (musique, actualités, marketplace, communautés,
// stockage, signalisation d'appels). Même principe que /omnix/vod : délégué au
// routeur partagé, servi nativement par Next (jamais /api/*).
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
    ip: (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || '',
    name: who.name,
    avatar: who.avatar,
    username: (who as any).username,
    firstName: (who as any).firstName,
    lastName: (who as any).lastName,
    identityError: !!who.upstreamError,
    contentType: h.get('content-type') || '',
    stripeSignature: h.get('stripe-signature') || '',
    deviceId: h.get('x-omnix-device-id') || '',
    deviceName: h.get('x-omnix-device-name') || 'Web',
    query: Object.fromEntries(req.nextUrl.searchParams.entries()),
    async text() { return await req.text(); },
    async raw() { return Buffer.from(await req.arrayBuffer()); },
  };
  const path = req.nextUrl.pathname;
  try {
    const data: any = await routeApi(req.method, path, ctx as any);
    // Réponse binaire (ex. photos des comptes locaux, GET /omnix/media/:id).
    if (data && data.__raw) {
      return new NextResponse(data.body, { headers: { 'Content-Type': data.contentType, 'Cache-Control': data.cacheControl || 'no-store', 'X-Content-Type-Options': 'nosniff' } });
    }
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
