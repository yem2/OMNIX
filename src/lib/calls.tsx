'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { api, fullName, session } from './api';
import { E } from './endpoints';

// Repli « polling » quand aucun serveur de signalisation WebSocket n'est configuré
// (NEXT_PUBLIC_REALTIME_URL absent — cas de Vercel, 100 % serverless) : les messages
// de signalisation (offer / answer / ICE / fin d'appel) transitent par /omnix/calls/*.

export type CallKind = 'audio' | 'video';
export type CallPhase = 'idle' | 'calling' | 'incoming' | 'connecting' | 'active' | 'ended';
export interface CallInfo {
  phase: CallPhase;
  kind: CallKind;
  peerName: string;
  peerId: string;
  callId?: string;
  reason?: string;
}

type Ctx = {
  call: CallInfo;
  supported: boolean;
  ready: boolean;
  startCall: (userId: string, name: string, kind: CallKind) => void;
  accept: () => void;
  decline: () => void;
  hangUp: () => void;
  toggleMute: () => void;
  toggleCamera: () => void;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  muted: boolean;
  cameraOff: boolean;
};

const DEFAULT: Ctx = {
  call: { phase: 'idle', kind: 'audio', peerName: '', peerId: '' },
  supported: false, ready: false,
  startCall: () => {}, accept: () => {}, decline: () => {}, hangUp: () => {},
  toggleMute: () => {}, toggleCamera: () => {},
  localStream: null, remoteStream: null, muted: false, cameraOff: false,
};

const CallsContext = createContext<Ctx>(DEFAULT);
export const useCalls = () => useContext(CallsContext);

function iceServers(): RTCIceServer[] {
  try { const e = process.env.NEXT_PUBLIC_ICE_SERVERS; if (e) return JSON.parse(e); } catch {}
  return [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
}

export function CallsProvider({ children }: { children: React.ReactNode }) {
  const [call, setCall] = useState<CallInfo>(DEFAULT.call);
  const [ready, setReady] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const localStreamRef = useRef<MediaStream | null>(null);
  // Candidats ICE produits avant que l'identifiant serveur de l'appel soit connu
  // (le POST /calls/start est asynchrone) : mis en file et envoyés dès qu'il arrive.
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const startingRef = useRef(false);
  const supported = typeof window !== 'undefined' && 'RTCPeerConnection' in window && !!navigator.mediaDevices?.getUserMedia;

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const meRef = useRef<{ id: string; name: string }>({ id: '', name: '' });
  const incomingRef = useRef<{ from: { id: string; name: string }; kind: CallKind; callId: string; offer: RTCSessionDescriptionInit } | null>(null);
  const callIdRef = useRef('');
  // Mode « polling » (sans WebSocket) : utilisé si NEXT_PUBLIC_REALTIME_URL est absent.
  const pollRef = useRef(false);
  const seqRef = useRef(0);
  const seenIncomingRef = useRef<Set<string>>(new Set());
  const pollBusyRef = useRef(false);
  const roleRef = useRef<'caller' | 'callee' | ''>('');

  useEffect(() => {
    if (!supported) return;
    const token = session.access();
    if (!token) return;
    const base = process.env.NEXT_PUBLIC_REALTIME_URL;
    if (!base) {
      // Aucun serveur WebSocket configuré : repli sur la signalisation par polling HTTP.
      pollRef.current = true;
      api<any>(E.me).then((me) => { meRef.current = { id: me.id, name: fullName(me) }; }).catch(() => {}).finally(() => setReady(true));
      return;
    }
    let cancelled = false;
    (async () => {
      try { const me = await api<any>(E.me); meRef.current = { id: me.id, name: fullName(me) }; } catch {}
      if (cancelled) return;
      const url = base.replace(/^http/, 'ws') + '/ws/calls?token=' + encodeURIComponent(token);
      let ws: WebSocket;
      try { ws = new WebSocket(url); } catch { return; }
      wsRef.current = ws;
      ws.onopen = () => ws.send(JSON.stringify({ type: 'hello', userId: meRef.current.id, name: meRef.current.name }));
      ws.onmessage = (ev) => { try { handle(JSON.parse(ev.data)); } catch {} };
      ws.onclose = () => setReady(false);
      ws.onerror = () => {};
    })();
    return () => { cancelled = true; wsRef.current?.close(); wsRef.current = null; };
  }, [supported]);

  function send(o: any) {
    if (pollRef.current) { void sendPoll(o); return; }
    const ws = wsRef.current; if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(o));
  }

  // --- Signalisation par polling (repli sans WebSocket) ---------------------------------
  async function sendPoll(o: any) {
    const id = callIdRef.current || o?.callId;
    if (!id) return;
    try {
      if (o.type === 'ice') await api(E.callIce(id), { method: 'POST', body: { candidate: o.candidate } });
      else if (o.type === 'answer') await api(E.callAnswer(id), { method: 'POST', body: { answer: o.sdp } });
      else if (o.type === 'decline') await api(E.callDecline(id), { method: 'POST', body: {} });
      else if (o.type === 'hangup') await api(E.callHangup(id), { method: 'POST', body: {} });
    } catch { /* réseau : le polling suivant rattrape l'état */ }
  }

  // Boucle de polling : appels entrants + état de l'appel en cours (answer, ICE, fin).
  useEffect(() => {
    if (!supported || !pollRef.current) return;
    let stopped = false;
    const tick = async () => {
      const token = session.access(); if (!token || stopped) return;
      if (pollBusyRef.current) return; pollBusyRef.current = true;
      try {
        // 1) Appels entrants (sonnerie en cours)
        if (!callIdRef.current) {
          const r = await api<any>(E.callsIncoming).catch(() => null);
          const list = Array.isArray(r?.items) ? r.items : [];
          const inc = list.find((x: any) => !seenIncomingRef.current.has(x.callId));
          if (inc && !stopped && !callIdRef.current) {
            seenIncomingRef.current.add(inc.callId);
            incomingRef.current = { from: inc.from, kind: inc.kind, callId: inc.callId, offer: inc.offer };
            setCall({ phase: 'incoming', kind: inc.kind, peerName: inc.from?.name || 'Appel entrant', peerId: inc.from?.id || '', callId: inc.callId });
          }
        }
        // 2) État de l'appel en cours
        const id = callIdRef.current;
        if (id) {
          const st = await api<any>(E.call(id)).catch(() => null);
          if (!st) return;
          const seq = Number(st.seq) || 0;
          if (seq === seqRef.current) {
            if (!st.ended) return;
          }
          seqRef.current = seq;
          const pc = pcRef.current;
          if (st.ended) {
            teardown(st.endedReason === 'declined' ? 'appel refusé' : st.endedReason || 'terminé');
            return;
          }
          if (roleRef.current === 'caller' && st.answer && pc && !(pc as any).__remoteSet) {
            (pc as any).__remoteSet = true;
            pc.setRemoteDescription(st.answer).catch(() => {});
            setCall((c) => (c.phase === 'calling' ? { ...c, phase: 'connecting' } : c));
          }
          if (Array.isArray(st.ice) && pc) {
            const seen = ((pc as any).__iceSeen = (pc as any).__iceSeen || { n: 0 });
            for (let i = seen.n; i < st.ice.length; i++) pc.addIceCandidate(st.ice[i]).catch(() => {});
            seen.n = Math.max(seen.n, st.ice.length);
          }
        }
      } catch { /* réseau momentanément indisponible */ }
      finally { pollBusyRef.current = false; }
    };
    const t = setInterval(tick, 1200);
    tick();
    return () => { stopped = true; clearInterval(t); };
  }, [supported, ready]);

  // L'écran d'appel restait affiché indéfiniment après la fin (phase « ended » jamais
  // remise à « idle ») : on referme automatiquement l'overlay après 3 s.
  useEffect(() => {
    if (call.phase !== 'ended') return;
    const t = setTimeout(() => setCall((c) => (c.phase === 'ended' ? { phase: 'idle', kind: 'audio', peerName: '', peerId: '' } : c)), 3000);
    return () => clearTimeout(t);
  }, [call.phase]);

  function newPC(): RTCPeerConnection {
    const pc = new RTCPeerConnection({ iceServers: iceServers() });
    pc.onicecandidate = (e) => {
      if (!e.candidate) return;
      if (pollRef.current && (!callIdRef.current || startingRef.current)) {
        // En polling, l'appel n'a pas encore d'identifiant serveur : on met de côté.
        pendingIceRef.current.push((e.candidate.toJSON ? e.candidate.toJSON() : e.candidate) as RTCIceCandidateInit);
        return;
      }
      if (callIdRef.current) send({ type: 'ice', callId: callIdRef.current, candidate: e.candidate });
    };
    pc.ontrack = (e) => setRemoteStream(e.streams[0] ?? new MediaStream([e.track]));
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') setCall((c) => ({ ...c, phase: 'active' }));
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') setCall((c) => (c.phase === 'active' || c.phase === 'connecting' ? { ...c, phase: 'ended', reason: 'connexion perdue' } : c));
    };
    return pc;
  }

  async function startCall(userId: string, name: string, kind: CallKind) {
    if (!ready || (!wsRef.current && !pollRef.current)) { setCall({ phase: 'ended', kind, peerName: name, peerId: userId, reason: 'signalisation indisponible' }); return; }
    const id = crypto.randomUUID();
    pendingIceRef.current = [];
    callIdRef.current = id;
    roleRef.current = 'caller';
    seqRef.current = -1; // force une première lecture d'état (candidats ICE déjà déposés)
    const pc = newPC(); pcRef.current = pc;
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: kind === 'video' }); localStreamRef.current = s; setLocalStream(s); s.getTracks().forEach((t) => pc.addTrack(t, s)); } catch { /* réception seule */ }
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    setCall({ phase: 'calling', kind, peerName: name, peerId: userId, callId: id });
    if (pollRef.current) {
      startingRef.current = true;
      try {
        const r = await api<any>(E.callsStart, { method: 'POST', body: { to: userId, kind, name: name, offer: pc.localDescription } });
        if (r?.callId) {
          callIdRef.current = r.callId; setCall((c) => ({ ...c, callId: r.callId }));
          startingRef.current = false;
          // Envoie les candidats ICE recueillis pendant l'aller-retour /calls/start.
          const queued = pendingIceRef.current; pendingIceRef.current = [];
          for (const cand of queued) await api(E.callIce(r.callId), { method: 'POST', body: { candidate: cand } }).catch(() => {});
        }
      } catch { startingRef.current = false; teardown('signalisation indisponible'); }
      finally { startingRef.current = false; }
      return;
    }
    send({ type: 'call', to: userId, kind, callId: id, name: meRef.current.name, offer: pc.localDescription });
  }

  function handle(m: any) {
    switch (m?.type) {
      case 'ready': case 'ringing': setReady(true); break;
      case 'incoming':
        incomingRef.current = { from: m.from, kind: m.kind, callId: m.callId, offer: m.offer };
        setCall({ phase: 'incoming', kind: m.kind, peerName: m.from.name, peerId: m.from.id, callId: m.callId });
        break;
      case 'answer':
        pcRef.current?.setRemoteDescription(m.sdp).catch(() => {});
        break;
      case 'ice':
        if (m.candidate) pcRef.current?.addIceCandidate(m.candidate).catch(() => {});
        break;
      case 'unreachable':
        teardown('utilisateur indisponible');
        break;
      case 'hangup':
        teardown(m.reason === 'declined' ? 'appel refusé' : m.reason || 'terminé');
        break;
      default: break;
    }
  }

  async function accept() {
    const inc = incomingRef.current; if (!inc) return;
    callIdRef.current = inc.callId;
    roleRef.current = 'callee';
    seqRef.current = -1;
    if (pollRef.current) { try { await api(E.callAccept(inc.callId), { method: 'POST', body: {} }); } catch {} }
    const pc = newPC(); pcRef.current = pc;
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: inc.kind === 'video' }); localStreamRef.current = s; setLocalStream(s); s.getTracks().forEach((t) => pc.addTrack(t, s)); } catch {}
    try { await pc.setRemoteDescription(inc.offer); } catch {}
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    setCall({ phase: 'connecting', kind: inc.kind, peerName: inc.from.name, peerId: inc.from.id, callId: inc.callId });
    send({ type: 'answer', callId: inc.callId, sdp: pc.localDescription });
  }

  function decline() {
    // Avant accept(), callIdRef est vide : l'identifiant de l'appel entrant est dans incomingRef.
    const id = callIdRef.current || incomingRef.current?.callId || '';
    if (id) send({ type: 'decline', callId: id });
    teardown('appel refusé');
  }
  function hangUp() { if (callIdRef.current) send({ type: 'hangup', callId: callIdRef.current }); teardown('terminé'); }

  function teardown(reason?: string) {
    pcRef.current?.close(); pcRef.current = null;
    // Libère micro/caméra via la ref : `localStream` capturé par l'intervalle de polling
    // restait à null et les pistes n'étaient jamais arrêtées.
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    pendingIceRef.current = []; startingRef.current = false;
    setLocalStream(null); setRemoteStream(null); setMuted(false); setCameraOff(false);
    incomingRef.current = null; callIdRef.current = ''; roleRef.current = ''; seqRef.current = 0;
    setCall((c) => ({ ...c, phase: 'ended', reason: reason ?? c.reason }));
  }

  function toggleMute() { setMuted((m) => { const nm = !m; localStream?.getAudioTracks().forEach((t) => (t.enabled = !nm)); return nm; }); }
  function toggleCamera() { setCameraOff((c) => { const nc = !c; localStream?.getVideoTracks().forEach((t) => (t.enabled = !nc)); return nc; }); }

  return (
    <CallsContext.Provider value={{ call, supported, ready, startCall, accept, decline, hangUp, toggleMute, toggleCamera, localStream, remoteStream, muted, cameraOff }}>
      {children}
    </CallsContext.Provider>
  );
}
