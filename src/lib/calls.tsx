'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { api, fullName, session } from './api';
import { E } from './endpoints';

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
  const supported = typeof window !== 'undefined' && 'RTCPeerConnection' in window && !!navigator.mediaDevices?.getUserMedia;

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const meRef = useRef<{ id: string; name: string }>({ id: '', name: '' });
  const incomingRef = useRef<{ from: { id: string; name: string }; kind: CallKind; callId: string; offer: RTCSessionDescriptionInit } | null>(null);
  const callIdRef = useRef('');

  useEffect(() => {
    if (!supported) return;
    const token = session.access();
    if (!token) return;
    const base = process.env.NEXT_PUBLIC_REALTIME_URL;
    if (!base) { setReady(false); return; }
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

  function send(o: unknown) { const ws = wsRef.current; if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(o)); }

  function newPC(): RTCPeerConnection {
    const pc = new RTCPeerConnection({ iceServers: iceServers() });
    pc.onicecandidate = (e) => { if (e.candidate && callIdRef.current) send({ type: 'ice', callId: callIdRef.current, candidate: e.candidate }); };
    pc.ontrack = (e) => setRemoteStream(e.streams[0] ?? new MediaStream([e.track]));
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') setCall((c) => ({ ...c, phase: 'active' }));
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') setCall((c) => (c.phase === 'active' || c.phase === 'connecting' ? { ...c, phase: 'ended', reason: 'connexion perdue' } : c));
    };
    return pc;
  }

  async function startCall(userId: string, name: string, kind: CallKind) {
    if (!ready || !wsRef.current) { setCall({ phase: 'ended', kind, peerName: name, peerId: userId, reason: 'signalisation indisponible' }); return; }
    const id = crypto.randomUUID();
    callIdRef.current = id;
    const pc = newPC(); pcRef.current = pc;
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: kind === 'video' }); setLocalStream(s); s.getTracks().forEach((t) => pc.addTrack(t, s)); } catch { /* réception seule */ }
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    setCall({ phase: 'calling', kind, peerName: name, peerId: userId, callId: id });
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
    const pc = newPC(); pcRef.current = pc;
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: inc.kind === 'video' }); setLocalStream(s); s.getTracks().forEach((t) => pc.addTrack(t, s)); } catch {}
    try { await pc.setRemoteDescription(inc.offer); } catch {}
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    setCall({ phase: 'connecting', kind: inc.kind, peerName: inc.from.name, peerId: inc.from.id, callId: inc.callId });
    send({ type: 'answer', callId: inc.callId, sdp: pc.localDescription });
  }

  function decline() { if (callIdRef.current) send({ type: 'decline', callId: callIdRef.current }); teardown('appel refusé'); }
  function hangUp() { if (callIdRef.current) send({ type: 'hangup', callId: callIdRef.current }); teardown('terminé'); }

  function teardown(reason?: string) {
    pcRef.current?.close(); pcRef.current = null;
    localStream?.getTracks().forEach((t) => t.stop());
    setLocalStream(null); setRemoteStream(null); setMuted(false); setCameraOff(false);
    incomingRef.current = null; callIdRef.current = '';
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
