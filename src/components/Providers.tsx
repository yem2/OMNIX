'use client';
import { useEffect } from 'react';
import { api, session } from '@/lib/api';
import { AuthProvider } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import { I18nProvider } from '@/lib/i18n';
import { RealtimeProvider } from '@/lib/realtime';
import { CallsProvider } from '@/lib/calls';
import IncomingCallBanner from './IncomingCallBanner';

export default function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    // Retire any previously installed worker tied to the former Firebase project.
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.filter((registration) => [registration.active, registration.waiting, registration.installing]
        .some((worker) => worker?.scriptURL.endsWith('/firebase-messaging-sw.js')))
        .forEach((registration) => { void registration.unregister(); });
    }).catch(() => {});
    if (location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  // Présence en ligne : ping périodique (chemin users/me/heartbeat vu dans l'APK ; verbe déduit)
  useEffect(() => {
    const ping = () => { if (session.access() && document.visibilityState === 'visible') api(E.heartbeat, { method: 'POST', body: {} }).catch(() => {}); };
    ping(); const t = setInterval(ping, 60000); return () => clearInterval(t);
  }, []);
  return (
    <I18nProvider>
      <AuthProvider>
        <RealtimeProvider>
          <CallsProvider>
            <IncomingCallBanner />
            {children}
          </CallsProvider>
        </RealtimeProvider>
      </AuthProvider>
    </I18nProvider>
  );
}
