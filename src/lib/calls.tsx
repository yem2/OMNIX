'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { session } from './api';

/**
 * Appels audio/vidéo — scaffold minimal, PAS une implémentation complète.
 * Le dex référence `/ws/calls/` + `CallService`/`CallActionReceiver`, ce qui
 * indique une signalisation WebSocket dédiée (pas Socket.IO, un canal brut)
 * pour échanger offer/answer/ICE candidates WebRTC. Le format exact des
 * messages (noms de champs, types d'événements) n'est pas visible dans les
 * chaînes extraites : à confirmer avec ton backend avant d'aller plus loin
 * (ex. capturer le trafic avec un proxy MITM pendant un appel sur l'app native).
 *
 * Ce module pose la structure (connexion, état d'appel entrant/sortant,
 * PeerConnection) pour qu'il soit simple de brancher les vrais noms d'events
 * une fois confirmés, plutôt que de livrer une UI vidéo complète sur une
 * hypothèse de protocole.
 */

export type CallState =
  | { phase: 'idle' }
  | { phase: 'incoming'; from: { id: string; name: string } }
  | { phase: 'connecting' }
  | { phase: 'active' }
  | { phase: 'ended'; reason?: string };

type Ctx = { state: CallState; accept: () => void; decline: () => void; hangUp: () => void; supported: boolean };
const CallsContext = createContext<Ctx>({ state: { phase: 'idle' }, accept: () => {}, decline: () => {}, hangUp: () => {}, supported: false });
export const useCalls = () => useContext(CallsContext);

export function CallsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CallState>({ phase: 'idle' });
  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const supported = typeof window !== 'undefined' && 'RTCPeerConnection' in window;

  useEffect(() => {
    if (!supported) return;
    const token = session.access();
    if (!token) return;
    const base = process.env.NEXT_PUBLIC_REALTIME_URL || '';
    if (!base) return; // pas de serveur d'appels configuré : on ne tente pas de connexion
    const url = base.replace(/^http/, 'ws') + '/ws/calls/?token=' + encodeURIComponent(token);
    let ws: WebSocket;
    try { ws = new WebSocket(url); } catch { return; }
    wsRef.current = ws;
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        // Noms d'events à confirmer (TODO) — placeholders raisonnables ci-dessous.
        if (msg.type === 'incoming') setState({ phase: 'incoming', from: msg.from });
        else if (msg.type === 'ended') setState({ phase: 'ended', reason: msg.reason });
        else if (msg.type === 'answer' && pcRef.current) pcRef.current.setRemoteDescription(msg.sdp);
        else if (msg.type === 'ice-candidate' && pcRef.current) pcRef.current.addIceCandidate(msg.candidate);
      } catch {}
    };
    return () => ws.close();
  }, [supported]);

  const send = (payload: unknown) => wsRef.current?.readyState === WebSocket.OPEN && wsRef.current.send(JSON.stringify(payload));

  const accept = async () => {
    if (state.phase !== 'incoming') return;
    setState({ phase: 'connecting' });
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    pcRef.current = pc;
    pc.onicecandidate = (e) => { if (e.candidate) send({ type: 'ice-candidate', candidate: e.candidate }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'connected') setState({ phase: 'active' }); };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    } catch { /* micro refusé : on continue en réception seule */ }
    send({ type: 'accept' });
  };

  const decline = () => { send({ type: 'decline' }); setState({ phase: 'idle' }); };
  const hangUp = () => { send({ type: 'hangup' }); pcRef.current?.close(); pcRef.current = null; setState({ phase: 'idle' }); };

  return <CallsContext.Provider value={{ state, accept, decline, hangUp, supported }}>{children}</CallsContext.Provider>;
}
