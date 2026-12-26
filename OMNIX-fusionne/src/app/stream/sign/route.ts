import { NextRequest, NextResponse } from 'next/server';
import { assertPublic } from '@/lib/ssrf';
import { signedPath } from '@/lib/sign';
import { getPlaybackCookie } from '@/lib/playbackGrant';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Signe une URL de flux pour l'utilisateur connecté (le jeton est vérifié auprès du backend). */
export async function POST(req: NextRequest) {
  if (!process.env.STREAM_SECRET) return NextResponse.json({ error: 'not configured' }, { status: 503 });
  const auth = req.headers.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return NextResponse.json({ error: 'auth' }, { status: 401 });
  const origin = process.env.API_ORIGIN || 'https://unie.space';
  const fwd: Record<string, string> = { Authorization: auth, Accept: 'application/json' };
  for (const k of ['user-agent', 'accept-language', 'origin', 'referer']) { const v = req.headers.get(k); if (v) fwd[k] = v; }
  const me = await fetch(origin + '/api/users/me', { headers: fwd, cache: 'no-store' }).catch((e) => { console.error('sign: users/me injoignable', e?.message); return null; });
  if (!me || !me.ok) { console.error('sign: users/me statut', me?.status); return NextResponse.json({ error: 'auth', upstream: me?.status ?? 0 }, { status: 401 }); }
  try {
    const { url } = await req.json();
    const resolved = await assertPublic(url);
    // Les flux hébergés directement sur unie.space exigent le cookie de session
    // "unie_tvplay" posé par tv/playback-grant (sans lui, lecture refusée) ;
    // voir playbackGrant.ts. Les autres hôtes (CDN tiers) n'en ont pas besoin.
    const cookie = resolved.url.hostname === 'unie.space' ? (await getPlaybackCookie(auth)) ?? '' : '';
    return NextResponse.json({ url: signedPath(url, cookie) });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'url invalide' }, { status: 400 });
  }
}
