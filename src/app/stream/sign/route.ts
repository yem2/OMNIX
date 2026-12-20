import { NextRequest, NextResponse } from 'next/server';
import { assertPublic } from '@/lib/ssrf';
import { signedPath } from '@/lib/sign';
import { cookieNames, currentAccount } from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!process.env.STREAM_SECRET) return NextResponse.json({ error: 'not configured' }, { status: 503 });
  const source = req.headers.get('origin') || req.headers.get('referer');
  try {
    if (!source || new URL(source).origin !== req.nextUrl.origin || req.headers.get('x-omnix-csrf') !== 'same-origin') {
      return NextResponse.json({ error: 'origin' }, { status: 403 });
    }
  } catch { return NextResponse.json({ error: 'origin' }, { status: 403 }); }
  try {
    await currentAccount(req.cookies.get(cookieNames().access)?.value);
    const { url } = await req.json();
    await assertPublic(url);
    return NextResponse.json({ url: signedPath(url) }, { headers: { 'Cache-Control': 'no-store, private' } });
  } catch (error: any) {
    const status = Number.isInteger(error?.status) ? error.status : error?.name === 'AuthError' ? 401 : 400;
    return NextResponse.json({ error: status === 401 ? 'auth' : error?.message || 'url invalide' }, { status });
  }
}
