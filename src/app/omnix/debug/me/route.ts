// TEMPORAIRE — route de debug pour récupérer l'ID OMNIX de l'utilisateur connecté.
// À SUPPRIMER après configuration de ADMIN_USER_IDS. Ne révèle que l'identité du
// demandeur (décodage de son propre token), sans risque de fuite.
import { NextResponse, type NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function decodeJwt(token?: string) {
  if (!token) return null;
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const json = JSON.parse(Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    return json;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const h = req.headers;
  const auth = h.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : auth;
  const claims = decodeJwt(token);
  const uid = h.get('x-user-id') || claims?.sub || claims?.id || claims?.user_id || null;
  return NextResponse.json({
    uid,
    name: h.get('x-user-name') || claims?.name || claims?.preferred_username || null,
    email: claims?.email || null,
    // Référence brute si besoin de trouver un autre champ d'ID
    claims,
  });
}
