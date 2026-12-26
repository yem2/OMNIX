'use client';
import { api } from './api';
import { E } from './endpoints';

/**
 * Notifications push (Firebase Cloud Messaging, Web Push).
 * Nécessite `firebase` en dépendance (`npm i firebase`) et les variables
 * NEXT_PUBLIC_FIREBASE_* + NEXT_PUBLIC_FIREBASE_VAPID_KEY dans .env.local
 * (voir .env.example — remplace les identifiants par ceux de TON projet
 * Firebase avant toute mise en prod, voir la note dans .env.example).
 *
 * Reste volontairement chargé à la demande (import() dynamique) : la plupart
 * des visiteurs n'auront pas Firebase installé tant qu'ils n'ont pas appelé
 * enablePush(), donc rien ne casse si la dépendance n'est pas encore posée.
 */

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export type PushState = 'unsupported' | 'denied' | 'enabled' | 'disabled';

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator && !!config.apiKey;
}

/** Demande la permission, récupère le jeton FCM et le pousse au backend (users/me/notification-preferences). */
export async function enablePush(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return 'denied';
  const [{ initializeApp, getApps }, { getMessaging, getToken, onMessage }] = await Promise.all([
    import('firebase/app'),
    import('firebase/messaging'),
  ]);
  const app = getApps()[0] ?? initializeApp(config);
  const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const messaging = getMessaging(app);
  const token = await getToken(messaging, { vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY, serviceWorkerRegistration: reg });
  if (token) await api(E.notifPrefs, { method: 'PATCH', body: { pushToken: token, platform: 'web' } }).catch(() => {});
  onMessage(messaging, (payload) => {
    const title = payload.notification?.title ?? 'OMNIX';
    const body = payload.notification?.body ?? '';
    if (Notification.permission === 'granted') new Notification(title, { body, icon: '/icons/icon-192.png' });
  });
  return 'enabled';
}

export function currentPushState(): PushState {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.permission === 'granted' ? 'enabled' : 'disabled';
}
