'use client';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, list, media } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Message } from '@/lib/types';

export default function Chat() {
  const { id } = useParams<{ id: string }>(); const { user } = useRequireAuth();
  const [msgs, setMsgs] = useState<Message[]>([]); const [text, setText] = useState(''); const [err, setErr] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => {
    try {
      const r = await api<any>(E.conversation(id));
      const m = list<Message>(r?.messages ?? r);
      setMsgs([...m].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt)));
    } catch (e: any) { setErr(e.message); }
  }, [id]);
  useEffect(() => { if (!user) return; load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, [user, load]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs.length]);
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); const content = text.trim(); if (!content) return; setText('');
    try { await api(E.conversation(id), { body: { content } }); load(); } catch (e: any) { setErr(e.message); setText(content); }
  };
  return (
    <>
      <div className="chat">
        {msgs.map((m) => {
          const mine = (m.senderId ?? m.sender?.id) === user?.id;
          return (
            <div key={m.id} className={'bub' + (mine ? ' me' : '')}>
              {m.content}
            </div>
          );
        })}
        {err && <p className="err muted">{err}</p>}
        <div ref={end} />
      </div>
      <form className="composer" onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message…" />
        <button className="btn" disabled={!text.trim()}>Envoyer</button>
      </form>
    </>
  );
}
