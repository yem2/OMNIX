'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';

export default function Register() {
  const { register, verify } = useAuth(); const router = useRouter();
  const [f, setF] = useState({ firstName: '', lastName: '', email: '', password: '', birthDate: '', gender: '', phone: '' });
  const [terms, setTerms] = useState(false); const [step, setStep] = useState<'form' | 'code'>('form');
  const [code, setCode] = useState(''); const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); try { await fn(); } catch (e: any) { setErr(e.message || 'Erreur'); } setBusy(false); };

  const submit = (e: React.FormEvent) => { e.preventDefault(); run(async () => {
    if (!terms) throw new Error('Accepte les conditions d’utilisation.');
    const body: Record<string, unknown> = { ...f, email: f.email.trim(), termsAccepted: true };
    Object.keys(body).forEach((k) => body[k] === '' && delete body[k]);
    const r = await register(body);
    if (r.verificationRequired) setStep('code'); else router.replace('/');
  }); };
  const confirm = (e: React.FormEvent) => { e.preventDefault(); run(async () => { await verify(f.email.trim(), code.trim()); router.replace('/'); }); };
  const resend = () => run(async () => { await api(E.requestCode, { body: { destination: f.email.trim(), purpose: 'VERIFY_EMAIL' } }); setInfo('Code renvoyé.'); });

  if (step === 'code') return (
    <form className="login" onSubmit={confirm}>
      <img src="/logo.svg" alt="OMNIX" />
      <p className="muted" style={{ padding: 0 }}>Entre le code envoyé à {f.email}</p>
      <input inputMode="numeric" autoComplete="one-time-code" placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} />
      {err && <p className="err">{err}</p>}{info && <p className="muted" style={{ padding: 0 }}>{info}</p>}
      <button className="btn" disabled={busy}>Valider</button>
      <button type="button" className="btn ghost" disabled={busy} onClick={resend}>Renvoyer le code</button>
    </form>
  );
  return (
    <form className="login" onSubmit={submit}>
      <img src="/logo.svg" alt="OMNIX" />
      <input placeholder="Prénom" value={f.firstName} onChange={set('firstName')} required />
      <input placeholder="Nom" value={f.lastName} onChange={set('lastName')} required />
      <input type="email" autoComplete="email" placeholder="E-mail" value={f.email} onChange={set('email')} required />
      <input type="password" autoComplete="new-password" minLength={8} placeholder="Mot de passe (8+ caractères)" value={f.password} onChange={set('password')} required />
      <input type="date" aria-label="Date de naissance" value={f.birthDate} onChange={set('birthDate')} required />
      <select value={f.gender} onChange={set('gender')} aria-label="Genre"><option value="">Genre (facultatif)</option><option value="homme">Homme</option><option value="femme">Femme</option></select>
      <input type="tel" placeholder="Téléphone (facultatif)" value={f.phone} onChange={set('phone')} />
      <label className="row"><input type="checkbox" style={{ width: 'auto' }} checked={terms} onChange={(e) => setTerms(e.target.checked)} /> <span>J’accepte les <Link href="/terms" target="_blank" rel="noopener noreferrer">conditions d’utilisation</Link> et j’ai lu la <Link href="/privacy" target="_blank">politique de confidentialité</Link>.</span></label>
      {err && <p className="err">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? '…' : 'Créer mon compte'}</button>
      <p className="muted" style={{ padding: 0 }}><Link href="/login">J’ai déjà un compte</Link></p>
    </form>
  );
}
