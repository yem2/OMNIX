'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';

export default function Certification() {
  const { user } = useRequireAuth(); const [st, setSt] = useState<any>(null); const [msg, setMsg] = useState(''); const [reason, setReason] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (user) api<any>(E.certStatus).then(setSt).catch((e) => setMsg(e.message)); }, [user]);
  const send = async () => {
    setBusy(true); setMsg('');
    try { await api(E.certRequest, { body: { reason: reason.trim() } }); setMsg('Demande envoyée.'); setSt(await api<any>(E.certStatus)); } catch (e: any) { setMsg(e.message); }
    setBusy(false);
  };
  if (!user) return null;
  const status = st?.status ?? (st?.verified ? 'APPROVED' : '');
  return (<>
    <h1>Certification du compte</h1>
    <section className="card" style={{ padding: 16, display: 'grid', gap: 10 }}>
      <p>{status ? <>Statut actuel : <b>{String(status)}</b></> : 'Demandez le badge de certification pour votre profil.'}</p>
      {status !== 'APPROVED' && status !== 'PENDING' && <>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Pourquoi demandez-vous la certification ?" rows={4} />
        <button className="btn" disabled={busy} onClick={send}>{busy ? 'Envoi…' : 'Envoyer la demande'}</button>
      </>}
      {msg && <p className="muted">{msg}</p>}
    </section>
  </>);
}
