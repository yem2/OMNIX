'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { E } from '@/lib/endpoints';

export default function SuperAdminLogin() {
  const { user, loading, login, mfa } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [mfaToken, setMfaToken] = useState(''); const [code, setCode] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const verifyRoleAndContinue = async () => { await api(E.adminAccess); router.replace('/admin'); };
  useEffect(() => { if (!loading && user) verifyRoleAndContinue().catch(() => {}); }, [loading, user]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (mfaToken) { await mfa(mfaToken, code); await verifyRoleAndContinue(); }
      else { const result = await login(email.trim(), password); if (result.mfaToken) setMfaToken(result.mfaToken); else await verifyRoleAndContinue(); }
    } catch (e: any) { setError(e?.status === 403 ? 'Ce compte n’est pas autorisé à ouvrir la console super-administrateur.' : e?.message || 'Connexion super-admin impossible.'); }
    finally { setBusy(false); }
  };
  return <main className="admin-login-wrap"><form className="login admin-login" onSubmit={submit}>
    <span className="plans-eyebrow">CONSOLE SÉCURISÉE</span><h1>Connexion super-admin</h1>
    <p className="muted">Accès réservé aux identifiants autorisés côté serveur. Cette page n’accorde aucun privilège à elle seule.</p>
    {mfaToken ? <input inputMode="numeric" autoComplete="one-time-code" placeholder="Code à 6 chiffres" value={code} onChange={(e) => setCode(e.target.value)} required /> : <>
      <input type="email" autoComplete="username" placeholder="E-mail administrateur" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input type="password" autoComplete="current-password" placeholder="Mot de passe" value={password} onChange={(e) => setPassword(e.target.value)} required />
    </>}
    {error && <p className="err" role="alert">{error}</p>}
    <button className="btn" disabled={busy}>{busy ? 'Vérification…' : mfaToken ? 'Valider le code et vérifier le rôle' : 'Vérifier et ouvrir la console'}</button>
    <Link href="/login">Connexion utilisateur OMNIX</Link>
  </form></main>;
}
