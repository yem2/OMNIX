'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ago, api, fullName, handle, media } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Post } from '@/lib/types';
import Avatar from './Avatar';
import Comments from './Comments';
import Icon from './Icons';
import RichText from './RichText';
import { reportItem } from './report';

export default function PostCard({ post, onDeleted }: { post: Post; onDeleted?: (id: string) => void }) {
  const { user } = useAuth();
  const reelId = (post as any).__reelId as string | undefined; // présent si c'est un Reel fusionné dans le fil Vidéo
  const [liked, setLiked] = useState(!!post.likedByMe);
  const [n, setN] = useState(post.likeCount ?? 0);
  const [saved, setSaved] = useState(!!post.savedByMe);
  const [nc, setNc] = useState(post.commentCount ?? 0); const [open, setOpen] = useState(false); const [gone, setGone] = useState(false);
  const [menu, setMenu] = useState(false); const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const f = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f);
  }, [menu]);
  const like = async () => {
    const next = !liked; setLiked(next); setN((c) => Math.max(0, c + (next ? 1 : -1)));
    try { const ep = reelId ? E.reelLike(reelId) : E.postLike(post.id); const r = await api<any>(ep, { method: next ? 'POST' : 'DELETE' }); if (typeof r?.likeCount === 'number') setN(r.likeCount); }
    catch { setLiked(!next); setN((c) => Math.max(0, c + (next ? -1 : 1))); }
  };
  const save = async () => {
    const next = !saved; setSaved(next); setMenu(false);
    try { const ep = reelId ? E.reelSave(reelId) : E.postSave(post.id); await api(ep, { method: next ? 'POST' : 'DELETE' }); } catch { setSaved(!next); }
  };
  const del = async () => {
    if (reelId) return; // les Reels ne se suppriment pas depuis le fil
    setMenu(false); if (!confirm('Supprimer cette publication ?')) return;
    try { await api(E.post(post.id), { method: 'DELETE' }); setGone(true); onDeleted?.(post.id); } catch (e: any) { alert(e.message); }
  };
  const share = async () => {
    const url = `${location.origin}/profile/${post.author?.id}`; setMenu(false);
    try { if (navigator.share) await navigator.share({ text: post.content ?? '', url }); else { await navigator.clipboard.writeText(url); alert('Lien copié'); } } catch {}
  };
  const copy = () => { navigator.clipboard?.writeText(post.content ?? '').catch(() => {}); setMenu(false); };
  const href = `/profile/${post.author?.id}`; const mine = !!user && post.author?.id === user.id;
  if (gone) return null;
  return (
    <article className="card post">
      <div className="hd row">
        <Link href={href}><Avatar user={post.author} size={38} /></Link>
        <div><Link href={href}><b>{fullName(post.author)}</b>{post.author?.verified && <i className="vf">✓</i>}</Link><small>{handle(post.author)} · {ago(post.createdAt)}</small></div>
        <div className="more" ref={box}>
          <button className="more3" aria-label="Plus d’options" onClick={() => setMenu((m) => !m)}>•••</button>
          {menu && <div className="pop">
            <Link href={href} onClick={() => setMenu(false)}>Voir le profil</Link>
            <button onClick={save}>{saved ? 'Retirer des enregistrés' : 'Enregistrer'}</button>
            <button onClick={share}>Partager</button>
            {post.content && <button onClick={copy}>Copier le texte</button>}
            {mine ? <button onClick={del}>Supprimer</button> : <button onClick={() => { setMenu(false); reportItem(reelId ? 'reel' : 'post', reelId ?? post.id); }}>Signaler</button>}
          </div>}
        </div>
      </div>
      {post.content && <p><RichText text={post.content} /></p>}
      {post.videoUrl ? <video className="media" src={media(post.videoUrl)} poster={media(post.thumbnailUrl)} controls autoPlay muted loop playsInline preload="metadata" />
        : post.imageUrl ? <img className="media" src={media(post.imageUrl)} alt="" loading="lazy" /> : null}
      <div className="counts">
        <span>{n > 0 && <><span className="lk"><Icon n="like" size={11} /></span> {n}</>}</span>
        <span>{nc} commentaire{nc > 1 ? 's' : ''}</span>
      </div>
      <div className="bar2">
        <button className={liked ? 'on' : ''} onClick={like}><Icon n="like" size={20} /> J’aime</button>
        {!reelId && <button className={open ? 'on' : ''} onClick={() => setOpen((o) => !o)}><Icon n="comment" size={20} /> Commenter</button>}
        <button className={saved ? 'on' : ''} onClick={save}><Icon n="bookmark" size={20} /> {saved ? 'Enregistré' : 'Enregistrer'}</button>
      </div>
      {open && !reelId && <Comments kind="post" id={post.id} onCount={setNc} />}
    </article>
  );
}
