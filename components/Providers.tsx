'use client';
import { useEffect } from 'react';
import { AuthProvider } from '@/lib/auth';
import { I18nProvider } from '@/lib/i18n';
import { RealtimeProvider } from '@/lib/realtime';
import { CallsProvider } from '@/lib/calls';
import IncomingCallBanner from './IncomingCallBanner';

export default function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => { if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {}); }, []);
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
