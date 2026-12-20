'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, session } from './api';
import { E } from './endpoints';
import type { User } from './types';

type Ctx = {
  user: User | null; loading: boolean;
  login: (email: string, password: string) => Promise<{ mfaToken?: string }>;
  mfa: (mfaToken: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  register: (body: Record<string, unknown>) => Promise<{ verificationRequired?: boolean }>;
  verify: (email: string, code: string) => Promise<void>;
  reload: () => Promise<void>;
};
const C = createContext<Ctx>(null as unknown as Ctx);
export const useAuth = () => useContext(C);

export function useRequireAuth() {
  const a = useAuth(); const r = useRouter();
  useEffect(() => { if (!a.loading && !a.user) r.replace('/login'); }, [a.loading, a.user, r]);
  return a;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try { setUser(await api<User>(E.me)); } catch { setUser(null); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    session.clear();
    const expired = () => setUser(null);
    window.addEventListener('omnix:auth-expired', expired);
    void reload();
    return () => window.removeEventListener('omnix:auth-expired', expired);
  }, [reload]);
  const finish = async (r: any) => { session.save(r.accessToken, r.refreshToken); if (r.user) setUser(r.user); else await reload(); };
  const login = async (email: string, password: string) => {
    const r = await api<any>(E.login, { body: { email, password } });
    if (r.mfaRequired) return { mfaToken: r.mfaToken as string };
    await finish(r); return {};
  };
  const mfa = async (mfaToken: string, code: string) => { await finish(await api<any>(E.mfa, { body: { mfaToken, code } })); };
  const logout = async () => {
    try { await api(E.logout, { body: {} }); } catch {}
    session.clear(); setUser(null);
  };
  const register = async (body: Record<string, unknown>) => { const r = await api<any>(E.register, { body }); await finish(r); return { verificationRequired: !!r.verificationRequired }; };
  const verify = async (email: string, code: string) => { await api(E.confirmCode, { body: { destination: email, code } }); await reload(); };
  return <C.Provider value={{ user, loading, login, mfa, logout, register, verify, reload }}>{children}</C.Provider>;
}
