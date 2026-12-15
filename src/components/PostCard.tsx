'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ago, api, fullName, handle, media } from '@/lib/api';
import { E } from '@/lib/endpoints';
import type { Post } from '@/lib/types';
import Avatar from './Avatar';
import Icon from './Icons';

export default function PostCard({ post }: { post: Post }) {
  const [liked, setLiked] = useState(!!post.likedByMe);
  const [n, setN] = useState(post.likeCount ?? 0);
  const [menu, setMenu] = useState(false); const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const f = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f);
  }, [menu]);
  const like = async () => {
    const next = !liked; setLiked(next); setN((c) => Math.max(0, c + (next ? 1 : -1)));
    try { const r = await api<any>(E.postLike(post.id), { method: next ? 'POST' : 'DELETE' }); if (typeof r?.likeCount === 'number') setN(r.likeCount); }
    catch { setLiked(!next); setN((c) => Math.max(0, c + (next ? -1 : 1))); }
  };
  const copy = () => { navigator.clipboard?.writeText(post.content ?? '').catch(() => {}); setMenu(false); };
  const href = `/profile/${post.author?.id}`;
  return (
    <article className="card post">
      <div className="hd row">
        <Link href={href}><Avatar user={post.author} size={38} /></Link>
        <div><Link href={href}><b>{fullName(post.author)}</b>{post.author?.verified && <i className="vf">✓</i>}</Link><small>{handle(post.author)} · {ago(post.createdAt)}</small></div>
        <div className="more" ref={box}>
          <button className="more3" aria-label="Plus d’options" onClick={() => setMenu((m) => !m)}>•••</button>
          {menu && <div className="pop"><Link href={href} onClick={() => setMenu(false)}>Voir le profil</Link>{post.content && <button onClick={copy}>Copier le texte</button>}</div>}
        </div>
      </div>
      {post.content && <p>{post.content}</p>}
      {post.videoUrl ? <video className="media" src={media(post.videoUrl)} poster={media(post.thumbnailUrl)} controls playsInline preload="metadata" />
        : post.imageUrl ? <img className="media" src={media(post.imageUrl)} alt="" loading="lazy" /> : null}
      <div className="counts">
        <span>{n > 0 && <><span className="lk"><Icon n="like" size={11} /></span> {n}</>}</span>
        <span>{post.commentCount ?? 0} commentaire{(post.commentCount ?? 0) > 1 ? 's' : ''}</span>
      </div>
      <div className="bar2"><button className={liked ? 'on' : ''} onClick={like}><Icon n="like" size={20} /> J’aime</button></div>
    </article>
  );
}
