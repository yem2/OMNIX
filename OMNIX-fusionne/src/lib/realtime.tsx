'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { session } from './api';

/**
 * Temps réel — l'app native parle Socket.IO (chemins /socket.io, /engine.io
 * relevés dans le dex) pour les messages, notifications et la présence.
 * Nécessite `socket.io-client` (`npm i socket.io-client`).
 * À vérifier avec ton backend : le nom exact des events (`message`,
 * `notification`, `presence`, …) est déduit, pas confirmé par le dex.
 */

export type RealtimeStatus = 'connecting' | 'live' | 'offline';
type Listener = (payload: unknown) => void;

class Realtime {
  private socket: import('socket.io-client').Socket | null = null;
  private listeners = new Map<string, Set<Listener>>();
  private statusListeners = new Set<(s: RealtimeStatus) => void>();
  status: RealtimeStatus = 'offline';

  async connect() {
    const token = session.access();
    const url = process.env.NEXT_PUBLIC_REALTIME_URL || '';
    // Sans URL configurée, on ne se connecte pas : Vercel n'héberge pas de WebSocket, la tentative sur le même domaine échouerait en boucle.
    if (!token || !url || this.socket) return;
    const { io } = await import('socket.io-client');
    this.setStatus('connecting');
    this.socket = io(url, { path: '/socket.io', transports: ['websocket'], auth: { token }, reconnectionAttempts: 5, reconnectionDelayMax: 30000 });
    this.socket.on('connect', () => this.setStatus('live'));
    this.socket.on('disconnect', () => this.setStatus('offline'));
    this.socket.on('connect_error', () => this.setStatus('offline'));
    this.socket.onAny((event, payload) => this.listeners.get(event)?.forEach((l) => l(payload)));
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
    this.setStatus('offline');
  }

  on(event: string, cb: Listener) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(cb);
    return () => { this.listeners.get(event)?.delete(cb); };
  }

  emit(event: string, payload?: unknown) { this.socket?.emit(event, payload); }

  onStatus(cb: (s: RealtimeStatus) => void) { this.statusListeners.add(cb); return () => { this.statusListeners.delete(cb); }; }
  private setStatus(s: RealtimeStatus) { this.status = s; this.statusListeners.forEach((l) => l(s)); }
}

export const realtime = new Realtime();

const StatusContext = createContext<RealtimeStatus>('offline');
export const useRealtimeStatus = () => useContext(StatusContext);

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<RealtimeStatus>('offline');
  useEffect(() => {
    if (!session.access()) return;
    realtime.connect();
    const off = realtime.onStatus(setStatus);
    return () => { off(); realtime.disconnect(); };
  }, []);
  return <StatusContext.Provider value={status}>{children}</StatusContext.Provider>;
}

/** S'abonne à un événement temps réel tant que le composant est monté. */
export function useRealtimeEvent<T = unknown>(event: string, handler: (payload: T) => void) {
  const ref = useRef(handler); ref.current = handler;
  useEffect(() => realtime.on(event, (p) => ref.current(p as T)), [event]);
}
