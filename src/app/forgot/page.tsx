'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { E } from '@/lib/endpoints';

export default function Forgot() {
  const [step, setStep] = useState<'email' | 'code' | 'pw' | 'done'>('email');
  const [email, setEmail] = useState(''); const [code, setCode] = useState(''); const [pw, setPw] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const go = (fn: () => Promise<void>) => (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(''); fn().catch((x) => setErr(x.message || 'Erreur')).finally(() => setBusy(false)); };
  const dest = email.trim();
  return (
    <form className="login" onSubmit={
      step === 'email' ? go(async () => { await api(E.requestCode, { body: { destination: dest, purpose: 'PASSWORD_RESET' } }); setStep('code'); })
      : step === 'code' ? go(async () => { await api(E.checkResetCode, { body: { destination: dest, code: code.trim() } }); setStep('pw'); })
      : go(async () => { await api(E.resetCode, { body: { destination: dest, code: code.trim(), password: pw } }); setStep('done'); })}>
      <img src="/logo.svg" alt="OMNIX" />
      {step === 'email' && <><p className="muted" style={{ padding: 0 }}>Entre ton e-mail pour recevoir un code.</p><input type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} required /></>}
      {step === 'code' && <><p className="muted" style={{ padding: 0 }}>Code envoyé à {dest}</p><input inputMode="numeric" placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} required /></>}
      {step === 'pw' && <input type="password" autoComplete="new-password" minLength={8} placeholder="Nouveau mot de passe" value={pw} onChange={(e) => setPw(e.target.value)} required />}
      {step === 'done' ? <><p>Mot de passe modifié ✅</p><Link className="btn" href="/login" style={{ textAlign: 'center' }}>Se connecter</Link></>
        : <button className="btn" disabled={busy}>{busy ? '…' : 'Continuer'}</button>}
      {err && <p className="err">{err}</p>}
      <p className="muted" style={{ padding: 0 }}><Link href="/login">Retour</Link></p>
    </form>
  );
}
