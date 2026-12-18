'use client';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, fullName, list, media } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { useCalls } from '@/lib/calls';
import Icon from '@/components/Icons';
import { E } from '@/lib/endpoints';
import type { Conversation, Message } from '@/lib/types';

export default function Chat() {
  const { id } = useParams<{ id: string }>(); const { user } = useRequireAuth(); const router = useRouter();
  const calls = useCalls();
  const [msgs, setMsgs] = useState<Message[]>([]); const [text, setText] = useState(''); const [err, setErr] = useState('');
  const [conv, setConv] = useState<Conversation | null>(null); const [reply, setReply] = useState<Message | null>(null); const [menu, setMenu] = useState(false);
  const [expiresIn, setExpiresIn] = useState<number>(0); // > 0 : messages éphémères actifs (secondes)
  const end = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => {
    try {
      const r = await api<any>(E.conversation(id));
      const m = list<Message>(r?.messages ?? r);
      setMsgs([...m].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt)));
      if (r && !Array.isArray(r) && (r.conversation || r.isGroup !== undefined || r.isRequest !== undefined)) setConv(r.conversation ?? r);
      setExpiresIn(Number(r?.expiresInSeconds ?? r?.conversation?.ephemeralSeconds ?? 0) || 0);
    } catch (e: any) { setErr(e.message); }
  }, [id]);
  useEffect(() => { if (!user) return; load(); api(E.convRead(id), { body: {} }).catch(() => {}); const t = setInterval(load, 5000); return () => clearInterval(t); }, [user, load, id]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs.length]);
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); const content = text.trim(); if (!content) return; setText(''); const replyToId = reply?.id; setReply(null);
    try { await api(E.conversation(id), { body: { content, replyToId } }); load(); } catch (e: any) { setErr(e.message); setText(content); }
  };
  const attach = async (f?: File | null) => {
    if (!f) return; const fd = new FormData(); fd.append('file', f); if (reply) fd.append('replyToId', reply.id); setReply(null);
    try { await api(E.attachment(id), { body: fd }); load(); } catch (e: any) { setErr(e.message); }
  };
  const run = async (fn: () => Promise<unknown>, after?: () => void) => { setErr(''); setMenu(false); try { await fn(); after ? after() : load(); } catch (e: any) { setErr(e.message); } };
  const isReq = !!(conv as any)?.isRequest || !!(conv as any)?.pendingRequest;
  const ephemeral = () => { const v = prompt('Messages éphémères : durée en secondes (0 pour désactiver)', String(expiresIn || 86400)); if (v === null) return; const secs = Math.max(0, Math.round(Number(v) || 0)); run(() => api(E.convEphemeral(id), { method: 'PUT', body: { seconds: secs } }), () => { setExpiresIn(secs); load(); }); };
  const rename = () => { const v = prompt('Nouveau nom du groupe', conv?.name ?? ''); if (v?.trim()) run(() => api(E.convGroupName(id), { method: 'PATCH', body: { name: v.trim() } })); };
  const leave = () => { if (confirm('Quitter ce groupe ?')) run(() => api(E.convLeave(id), { body: {} }), () => router.replace('/messages')); };
  const att = (m: Message) => {
    if (!m.attachmentUrl) return null; const u = media(m.attachmentUrl); const mime = m.attachmentMime ?? '';
    return mime.startsWith('image/') ? <img src={u} alt="" style={{ maxWidth: '100%', borderRadius: 8 }} /> : mime.startsWith('video/') ? <video src={u} controls style={{ maxWidth: '100%', borderRadius: 8 }} /> : mime.startsWith('audio/') ? <audio src={u} controls /> : <a href={u} target="_blank" rel="noreferrer">📎 Pièce jointe</a>;
  };
  return (
    <>
      <div className="row" style={{ justifyContent: 'flex-end', position: 'relative', gap: 8 }}>
        {!conv?.isGroup && conv?.otherUser && (
          <>
            <button className="btn ghost" onClick={() => calls.startCall(conv.otherUser!.id, fullName(conv.otherUser), 'audio')} disabled={!calls.supported} title="Appel audio"><Icon n="phone" size={18} /></button>
            <button className="btn ghost" onClick={() => calls.startCall(conv.otherUser!.id, fullName(conv.otherUser), 'video')} disabled={!calls.supported} title="Appel vidéo"><Icon n="video" size={18} /></button>
          </>
        )}
        <button className="more3" aria-label="Options" onClick={() => setMenu((m) => !m)}>•••</button>
        {menu && <div className="pop" style={{ right: 0, top: '100%' }}>
          <button onClick={() => run(() => api(E.convArchive(id), { body: {} }), () => router.replace('/messages'))}>Archiver</button>
          <button onClick={() => run(() => api(E.convPin(id), { body: {} }))}>Épingler</button>
          <button onClick={ephemeral}>{expiresIn > 0 ? `Messages éphémères (${Math.round(expiresIn / 60) || 1} min)` : 'Messages éphémères'}</button>
          {conv?.isGroup && <button onClick={rename}>Renommer le groupe</button>}
          {conv?.isGroup && <button onClick={leave}>Quitter le groupe</button>}
        </div>}
      </div>
      {expiresIn > 0 && <div className="reqbar" title="Les messages disparaissent après cette durée"><span>⏱ Messages éphémères : disparition après {expiresIn >= 3600 ? `${Math.round(expiresIn / 3600)} h` : `${Math.round(expiresIn / 60) || 1} min`}</span></div>}
      {isReq && <div className="reqbar"><span>Demande de message</span><span style={{ display: 'flex', gap: 6 }}>
        <button className="btn" onClick={() => run(() => api(E.convAccept(id), { body: {} }))}>Accepter</button>
        <button className="btn ghost" onClick={() => run(() => api(E.convDecline(id), { body: {} }), () => router.replace('/messages'))}>Refuser</button></span></div>}
      <div className="chat">
        {msgs.map((m) => {
          const mine = (m.senderId ?? m.sender?.id) === user?.id; const parent = m.replyToId ? msgs.find((x) => x.id === m.replyToId) : null;
          return (
            <div key={m.id} className={'bub' + (mine ? ' me' : '')} onDoubleClick={() => setReply(m)} title="Double-clic pour répondre">
              {parent && <small style={{ display: 'block', opacity: .7, borderLeft: '3px solid currentColor', paddingLeft: 6, marginBottom: 4 }}>{parent.content || '📎'}</small>}
              {att(m)}{m.content}
            </div>
          );
        })}
        {err && <p className="err muted">{err}</p>}
        <div ref={end} />
      </div>
      {reply && <div className="reqbar"><small>Réponse à : {reply.content || '📎'}</small><button className="btn ghost" onClick={() => setReply(null)}>✕</button></div>}
      <form className="composer" onSubmit={send}>
        <label className="btn ghost" style={{ cursor: 'pointer' }} aria-label="Joindre un fichier">📎<input type="file" hidden onChange={(e) => { attach(e.target.files?.[0]); e.target.value = ''; }} /></label>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message…" />
        <button className="btn" disabled={!text.trim()}>Envoyer</button>
      </form>
    </>
  );
}
