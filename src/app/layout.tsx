import type { Viewport } from 'next';
import './globals.css';
import './extra.css';
import { AuthProvider } from '@/lib/auth';

export const metadata = { title: 'Chaînes TV' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="fr"><body><AuthProvider><main>{children}</main></AuthProvider></body></html>;
}
