'use client';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import PostCard from '@/components/PostCard';
import { api, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Post } from '@/lib/types';

export default function Tag() {
  const { tag } = useParams<{ tag: string }>(); const { user } = useRequireAuth(); const t = decodeURIComponent(tag);
  const [posts, setPosts] = useState<Post[] | null>(null); const [err, setErr] = useState('');
  useEffect(() => { if (user) api<any>(E.hashtag(t), { query: { page: 1, limit: 30 } }).then((r) => setPosts(list<Post>(r?.posts ?? r))).catch((e) => { setErr(e.message); setPosts([]); }); }, [user, t]);
  if (!user) return null;
  return (<>
    <h1>#{t}</h1>
    {posts === null && <p className="muted">Chargement…</p>}
    {posts?.map((p) => <PostCard key={p.id} post={p} />)}
    {posts?.length === 0 && <p className="muted">{err || 'Aucune publication pour ce hashtag.'}</p>}
  </>);
}
