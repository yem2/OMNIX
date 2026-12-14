'use client';
import { useEffect } from 'react';
import { AuthProvider } from '@/lib/auth';
export default function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => { if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {}); }, []);
  return <AuthProvider>{children}</AuthProvider>;
}
