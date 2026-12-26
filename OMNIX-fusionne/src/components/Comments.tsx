'use client';
import { useCallback, useEffect, useState } from 'react';
import { ago, api, fullName, list } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Comment } from '@/lib/types';
import Avatar from './Avatar';
import { reportItem } from './report';

/** Commentaires d'une publication (kind="post") ou d'un reel (kind="reel"). */
export default function Comments({ kind, id, onCount }: { kind: 'post' | 'reel'; id: string; onCount?: (n: number) => void }) {
  const { user } = useAuth();
  const url = kind === 'post' ? E.postComments(id) : E.reelComments(id);
  const [items, setItems] = useState<Comment[] | null>(null); const [text, setText] = useState(''); const [err, setErr] = useState('');
  const load = useCallback(async () => {
    try { const l = list<Comment>(await api<any>(url, { query: { page: 1, limit: 50 } })); setItems(l); onCount?.(l.length); } catch (e: any) { setErr(e.message); setItems([]); }
  }, [url, onCount]);
  useEffect(() => { load(); }, [load]);
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); const content = text.trim(); if (!content) return; setText(''); setErr('');
    try { await api(url, { body: { content } }); load(); } catch (e: any) { setErr(e.message); setText(content); }
  };
  const like = async (c: Comment) => {
    const next = !c.likedByMe;
    setItems((l) => l?.map((x) => x.id === c.id ? { ...x, likedByMe: next, likeCount: Math.max(0, (x.likeCount ?? 0) + (next ? 1 : -1)) } : x) ?? null);
    try { await api(E.commentLike(c.id), { method: next ? 'POST' : 'DELETE' }); } catch { load(); }
  };
  const del = async (c: Comment) => { if (!confirm('Supprimer ce commentaire ?')) return; try { await api(E.comment(c.id), { method: 'DELETE' }); load(); } catch (e: any) { setErr(e.message); } };
  return (
    <div className="cmts">
      {items === null && <p className="muted">Chargement…</p>}
      {items?.length === 0 && !err && <p className="muted">Aucun commentaire.</p>}
      {items?.map((c) => {
        const a = c.author ?? c.user;
        return (
          <div key={c.id} className="cmt">
            <Avatar user={a} size={30} />
            <div><b>{fullName(a)}</b> <small>{ago(c.createdAt)}</small><p>{c.content}</p>
              <small className="acts2">
                <button onClick={() => like(c)} className={c.likedByMe ? 'on' : ''}>J’aime{c.likeCount ? ` · ${c.likeCount}` : ''}</button>
                {a?.id === user?.id ? <button onClick={() => del(c)}>Supprimer</button> : <button onClick={() => reportItem('comment', c.id)}>Signaler</button>}
              </small>
            </div>
          </div>
        );
      })}
      {err && <p className="err muted">{err}</p>}
      <form className="composer" onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Écrire un commentaire…" maxLength={1000} />
        <button className="btn" disabled={!text.trim()}>Publier</button>
      </form>
    </div>
  );
}
