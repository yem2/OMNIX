'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';

export default function Support() {
  const { user } = useRequireAuth();
  const [msgs, setMsgs] = useState<any[]>([]); const [text, setText] = useState(''); const [err, setErr] = useState(''); const end = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => { try { setMsgs(list<any>(await api<any>(E.supportMessages))); } catch (e: any) { setErr(e.message); } }, []);
  useEffect(() => { if (!user) return; api(E.supportOpen, { body: {} }).catch(() => {}).finally(load); const t = setInterval(load, 8000); return () => clearInterval(t); }, [user, load]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs.length]);
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); const content = text.trim(); if (!content) return; setText('');
    try { await api(E.supportMessages, { body: { content } }); load(); } catch (e: any) { setErr(e.message); setText(content); }
  };
  const attach = async (f?: File | null) => {
    if (!f) return; const fd = new FormData(); fd.append('file', f);
    try { await api(E.supportAttachment, { body: fd }); load(); } catch (e: any) { setErr(e.message); }
  };
  if (!user) return null;
  return (<>
    <h1>Support</h1>
    <div className="chat">
      {msgs.map((m, i) => { const mine = (m.senderId ?? m.sender?.id) === user.id || m.fromUser === true; return <div key={m.id ?? i} className={'bub' + (mine ? ' me' : '')}>{m.content}</div>; })}
      {msgs.length === 0 && !err && <p className="muted">Écrivez-nous, l’équipe vous répondra ici.</p>}
      {err && <p className="err muted">{err}</p>}<div ref={end} />
    </div>
    <form className="composer" onSubmit={send}>
      <label className="btn ghost" style={{ cursor: 'pointer' }}>📎<input type="file" hidden onChange={(e) => attach(e.target.files?.[0])} /></label>
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Votre message…" />
      <button className="btn" disabled={!text.trim()}>Envoyer</button>
    </form>
  </>);
}
