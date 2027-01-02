'use client';
import { useEffect, useState } from 'react';
import PostCard from '@/components/PostCard';
import { api, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Post } from '@/lib/types';

export default function Saved() {
  const { user } = useRequireAuth(); const [tab, setTab] = useState<'saved' | 'liked'>('saved');
  const [posts, setPosts] = useState<Post[] | null>(null); const [err, setErr] = useState('');
  useEffect(() => {
    if (!user) return; setPosts(null); setErr('');
    api<any>(tab === 'saved' ? E.postsSaved : E.postsLiked, { query: { page: 1, limit: 30 } }).then((r) => setPosts(list<Post>(r?.posts ?? r))).catch((e) => { setErr(e.message); setPosts([]); });
  }, [user, tab]);
  if (!user) return null;
  return (<>
    <h1>Mes publications</h1>
    <div className="tabs"><button className={tab === 'saved' ? 'on' : ''} onClick={() => setTab('saved')}>Enregistrées</button><button className={tab === 'liked' ? 'on' : ''} onClick={() => setTab('liked')}>Aimées</button></div>
    {posts === null && <p className="muted">Chargement…</p>}
    {posts?.map((p) => <PostCard key={p.id} post={p} onDeleted={(id) => setPosts((l) => l?.filter((x) => x.id !== id) ?? null)} />)}
    {posts?.length === 0 && <p className="muted">{err || (tab === 'saved' ? 'Aucune publication enregistrée.' : 'Aucune publication aimée.')}</p>}
  </>);
}
