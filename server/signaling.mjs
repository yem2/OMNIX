// OMNIX — Serveur de signalisation pour les appels audio/vidéo (WebRTC).
//
// Pourquoi : les appels WebRTC nécessitent un canal pour échanger offer/answer/ICE
// entre les deux participants. Ce petit serveur WebSocket fait le relay (aucune
// logique métier) et tient en continu — contrairement aux fonctions serverless Vercel.
//
// Usage :
//   npm i ws
//   node server/signaling.mjs          # écoute sur :3002
//   PORT=8080 node server/signaling.mjs
// Côté OMNIX (variable d'env de build) : NEXT_PUBLIC_REALTIME_URL=https://votre-signal.example.com
//   (le client ajoute /ws/calls?token=… automatiquement)
//
// Protocole (JSON, sur /ws/calls?token=…) :
//   -> {type:'hello', userId, name}
//   <- {type:'ready'}
//   -> {type:'call', to, kind:'audio'|'video', callId, name, offer}   (appelant)
//   <- {type:'ringing', callId}                                      (appelant)
//   <- {type:'incoming', from:{id,name}, kind, callId, offer}         (destinataire)
//   -> {type:'answer', callId, sdp}                                   (destinataire, après accept)
//   <- {type:'answer', sdp}                                           (appelant)
//   -> {type:'ice', callId, candidate}                                (les deux)
//   <- {type:'ice', candidate}                                        (les deux)
//   -> {type:'decline'|'hangup', callId}                              (les deux)
//   <- {type:'hangup', reason}                                        (l'autre pair)
//   <- {type:'unreachable', callId}                                   (si le destinataire n'est pas connecté)

import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 3002);
const API_ORIGIN = (process.env.API_ORIGIN || 'https://unie.space').replace(/\/+$/, '');
const TRUST_HELLO = process.env.OMNIX_TRUST_HELLO === '1' || process.env.OMNIX_TRUST_USER_HEADER === '1';

// Vérifie le jeton `?token=` auprès de l'API d'origine : sans cela, n'importe qui
// pouvait annoncer `hello.userId = <victime>` et recevoir ses appels / messages SDP.
async function verifyToken(token) {
  if (!token) return null;
  try {
    const r = await fetch(API_ORIGIN + '/api/users/me', {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) return null;
    const u = await r.json().catch(() => null);
    const id = u && (u.id ?? u.userId ?? u.user?.id);
    return id ? String(id) : null;
  } catch { return null; }
}

const server = http.createServer((req, res) => {
  if (req.url === '/health') return res.writeHead(200).end('ok');
  res.writeHead(426).end('upgrade required');
});

const wss = new WebSocketServer({ server, path: '/ws/calls' });

/** userId -> ws (un seul appareil par utilisateur dans cette implémentation simple) */
const clients = new Map();
/** callId -> { a, b } (les deux sockets de l'appel en cours) */
const calls = new Map();

function send(ws, obj) { if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj)); }
function peerOf(callId, self) { const c = calls.get(callId); if (!c) return null; return self === c.a ? c.b : self === c.b ? c.a : null; }

wss.on('connection', (ws, req) => {
  ws.userId = null;
  ws.callId = null;
  const connUrl = new URL(req?.url || '/ws/calls', 'http://localhost');
  ws.token = connUrl.searchParams.get('token') || '';
  ws.authChecked = false;
  ws.authUid = null;

  ws.on('message', async (data) => {
    let m; try { m = JSON.parse(data.toString()); } catch { return; }
    if (!m || typeof m.type !== 'string') return;

    if (m.type === 'hello') {
      // L'identité est imposée par le jeton vérifié, pas par le champ `userId` envoyé
      // par le client (usurpation sinon). En mode développement explicite seulement,
      // `hello.userId` est accepté tel quel.
      if (!ws.authChecked) {
        ws.authChecked = true;
        ws.authUid = TRUST_HELLO ? String(m.userId || '') || null : await verifyToken(ws.token);
        if (!ws.authUid) { send(ws, { type: 'error', reason: 'unauthorized' }); try { ws.close(4401, 'unauthorized'); } catch {} return; }
      }
      const uid = ws.authUid;
      if (ws.userId && ws.userId !== uid) {
        const prev = clients.get(ws.userId);
        if (prev === ws) clients.delete(ws.userId);
      }
      ws.userId = uid;
      clients.set(uid, ws);
      return send(ws, { type: 'ready' });
    }

    if (m.type === 'call') {
      if (!ws.userId) return send(ws, { type: 'error', reason: 'unauthorized' });
      if (String(m.to || '') === ws.userId) return send(ws, { type: 'unreachable', callId: m.callId });
      const callee = m.to ? clients.get(String(m.to)) : null;
      if (!callee) return send(ws, { type: 'unreachable', callId: m.callId });
      const callId = m.callId || randomUUID();
      calls.set(callId, { a: ws, b: callee });
      ws.callId = callId; callee.callId = callId;
      send(callee, { type: 'incoming', from: { id: ws.userId, name: m.name || '' }, kind: m.kind, callId, offer: m.offer });
      return send(ws, { type: 'ringing', callId });
    }

    const peer = peerOf(m.callId, ws);
    if (!peer) return;

    switch (m.type) {
      case 'answer':
        return send(peer, { type: 'answer', callId: m.callId, sdp: m.sdp });
      case 'ice':
        return send(peer, { type: 'ice', callId: m.callId, candidate: m.candidate });
      case 'hangup':
      case 'decline':
        send(peer, { type: 'hangup', callId: m.callId, reason: m.type === 'decline' ? 'declined' : 'hungup' });
        calls.delete(m.callId);
        return;
      default:
        return;
    }
  });

  ws.on('close', () => {
    if (ws.userId) clients.delete(ws.userId);
    if (ws.callId) {
      const peer = peerOf(ws.callId, ws);
      if (peer) send(peer, { type: 'hangup', callId: ws.callId, reason: 'disconnected' });
      calls.delete(ws.callId);
    }
  });
});

server.listen(PORT, () => console.log('[omnix-signaling] écoute sur http://localhost:' + PORT + ' (WS /ws/calls)'));
