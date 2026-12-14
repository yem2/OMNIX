'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ago, api, fullName, media } from '@/lib/api';
import { E } from '@/lib/endpoints';
import type { Post } from '@/lib/types';
import Avatar from './Avatar';
import Icon from './Icons';

export default function PostCard({ post }: { post: Post }) {
  const [liked, setLiked] = useState(!!post.likedByMe);
  const [n, setN] = useState(post.likeCount ?? 0);
  const like = async () => {
    const next = !liked; setLiked(next); setN((c) => Math.max(0, c + (next ? 1 : -1)));
    try { const r = await api<any>(E.postLike(post.id), { method: next ? 'POST' : 'DELETE' }); if (typeof r?.likeCount === 'number') setN(r.likeCount); }
    catch { setLiked(!next); setN((c) => Math.max(0, c + (next ? -1 : 1))); }
  };
  const href = `/profile/${post.author?.id}`;
  return (
    <article className="card post">
      <div className="hd row">
        <Link href={href}><Avatar user={post.author} size={40} /></Link>
        <div><Link href={href}><b>{fullName(post.author)}</b>{post.author?.verified && <i className="vf">✓</i>}</Link><small>{ago(post.createdAt)}</small></div>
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
