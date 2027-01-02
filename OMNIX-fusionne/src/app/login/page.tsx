'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import AuthLanding from '@/components/auth/AuthLanding';
import styles from './login.module.css';

export default function Login() {
  const { login, mfa } = useAuth(); const router = useRouter();
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const [mfaToken, setMfaToken] = useState(''); const [code, setCode] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      if (mfaToken) { await mfa(mfaToken, code); router.replace('/'); }
      else { const r = await login(email.trim(), pw); if (r.mfaToken) setMfaToken(r.mfaToken); else router.replace('/'); }
    } catch (e: any) { setErr(e.message || 'Échec de connexion'); }
    setBusy(false);
  };
  return (
    <div className={styles.authPage}>
    <AuthLanding />
    <section style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 24px' }}>
    <form className="login" onSubmit={submit}>
      <img src="/logo.svg" alt="OMNIX" />
      {mfaToken ? (
        <input inputMode="numeric" autoComplete="one-time-code" placeholder="Code à 6 chiffres" value={code} onChange={(e) => setCode(e.target.value)} />
      ) : (<>
        <input type="email" autoComplete="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" autoComplete="current-password" placeholder="Mot de passe" value={pw} onChange={(e) => setPw(e.target.value)} required />
      </>)}
      {err && <p className="err">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? '…' : mfaToken ? 'Valider' : 'Se connecter'}</button>
      {!mfaToken && <p className="muted" style={{ padding: 0 }}><Link href="/forgot">Mot de passe oublié ?</Link> · <Link href="/register">Créer un compte</Link></p>}
    </form>
    </section>
    </div>
  );
}
