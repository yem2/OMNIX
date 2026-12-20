import { NextRequest, NextResponse } from 'next/server';
import { routeApi, ApiError as BackendError } from '../../../../server/router.mjs';
import {
  AuthError, cookieNames, cookieTokens, currentAccount, loginAccount, readJsonBody,
  refreshAccount, registerAccount, revokeAccountSession,
} from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const MAX_BACKEND_BODY = 24 * 1024 * 1024;

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store, private', Pragma: 'no-cache', Vary: 'Cookie' } });
}
function sameOrigin(req: NextRequest) {
  const source = req.headers.get('origin') || req.headers.get('referer');
  if (!source) return false;
  try { return new URL(source).origin === req.nextUrl.origin; } catch { return false; }
}
function setCookies(response: NextResponse, tokens: { accessToken: string; refreshToken: string; accessMaxAge: number; refreshMaxAge: number }, secure: boolean) {
  const names = cookieNames();
  const options = { httpOnly: true, secure, sameSite: 'strict' as const, path: '/', priority: 'high' as const };
  response.cookies.set(names.access, tokens.accessToken, { ...options, maxAge: tokens.accessMaxAge });
  response.cookies.set(names.refresh, tokens.refreshToken, { ...options, maxAge: tokens.refreshMaxAge });
}
function clearCookies(response: NextResponse, secure: boolean) {
  const names = cookieNames();
  const options = { httpOnly: true, secure, sameSite: 'strict' as const, path: '/', maxAge: 0 };
  response.cookies.set(names.access, '', options);
  response.cookies.set(names.refresh, '', options);
}
async function readRaw(req: NextRequest): Promise<Buffer> {
  const declared = Number(req.headers.get('content-length') || 0);
  if (declared > MAX_BACKEND_BODY) throw new AuthError(413, 'Requête trop volumineuse.');
  if (!req.body) return Buffer.alloc(0);
  const reader = req.body.getReader(); const chunks: Uint8Array[] = []; let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BACKEND_BODY) { await reader.cancel(); throw new AuthError(413, 'Requête trop volumineuse.'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}

async function handle(req: NextRequest) {
  const suffix = '/' + (req.nextUrl.pathname.split('/').slice(2).join('/') || '');
  const path = '/api' + suffix;
  const method = req.method.toUpperCase();
  try {
    const secure = process.env.NODE_ENV === 'production' || req.nextUrl.protocol === 'https:';
    if (method !== 'GET' && (!sameOrigin(req) || req.headers.get('x-omnix-csrf') !== 'same-origin')) {
      throw new AuthError(403, 'Origine de requête refusée.');
    }

    if (suffix === '/auth/register' && method === 'POST') {
      const result = await registerAccount(await readJsonBody(req), req);
      const response = json({ user: result.user, verificationRequired: false });
      setCookies(response, result.tokens, secure); return response;
    }
    if (suffix === '/auth/login' && method === 'POST') {
      const result = await loginAccount(await readJsonBody(req), req);
      const response = json({ user: result.user });
      setCookies(response, result.tokens, secure); return response;
    }
    if (suffix === '/auth/refresh' && method === 'POST') {
      const result = await refreshAccount(cookieTokens(req).refreshToken);
      const response = json({ user: result.user });
      setCookies(response, result.tokens, secure); return response;
    }
    if (suffix === '/auth/logout' && method === 'POST') {
      const tokens = cookieTokens(req);
      await revokeAccountSession(tokens.accessToken, tokens.refreshToken);
      const response = json({ ok: true }); clearCookies(response, secure); return response;
    }
    if (suffix === '/users/me' && method === 'GET') return json(await currentAccount(cookieTokens(req).accessToken));
    if (suffix.startsWith('/auth/')) throw new AuthError(503, 'Cette fonction d’authentification requiert une configuration OMNIX dédiée.');

    const user = await currentAccount(cookieTokens(req).accessToken);
    const raw = method === 'GET' || method === 'HEAD' ? Buffer.alloc(0) : await readRaw(req);
    const headers = req.headers;
    const result = await routeApi(method, path, {
      uid: user.id,
      name: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username || undefined,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      avatar: user.avatarUrl || undefined,
      query: Object.fromEntries(req.nextUrl.searchParams.entries()),
      contentType: headers.get('content-type') || '',
      async text() { return raw.toString('utf8'); },
      async raw() { return raw; },
    });
    return json(result);
  } catch (error: any) {
    const status = error instanceof AuthError ? error.status : error instanceof BackendError ? error.status : 500;
    if (status === 500) console.error('[api] request failed', error?.name || 'Error');
    const message = status === 500 ? 'Erreur serveur.' : error.message;
    return json({ error: message }, status);
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
