'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icons';
import PostCard from '@/components/PostCard';
import { api, fullName, list, media } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCalls } from '@/lib/calls';
import { E } from '@/lib/endpoints';
import type { Post, User } from '@/lib/types';
import type { PublicProfile } from '@/lib/public-profile';

export default function Profile({ initialProfile }: { initialProfile: PublicProfile | null }) {
  const { id } = useParams<{ id: string }>(); const { user, loading, logout } = useAuth(); const router = useRouter();
  const calls = useCalls();
  const uid = id === 'me' ? user?.id : id; const mine = !!user && uid === user.id;
  const [u, setU] = useState<User | null>(initialProfile as User | null); const [posts, setPosts] = useState<Post[]>([]); const [fol, setFol] = useState(false); const [err, setErr] = useState('');
  useEffect(() => {
    if (!uid) return;
    api<User>(E.user(uid)).then((x) => { setU(x); setFol(!!(x.followedByMe ?? x.isFollowing)); }).catch((e) => setErr(e.message));
    api<any>(E.userPosts(uid)).then((r) => setPosts(list<Post>(r))).catch(() => {});
  }, [uid]);
  const toggle = async () => { const n = !fol; setFol(n); try { await api(E.follow(uid!), { method: n ? 'POST' : 'DELETE' }); } catch { setFol(!n); } };
  const startConv = async (uid: string) => {
    try { const r: any = await api(E.conversations, { method: 'POST', body: { memberIds: [uid], members: [{ id: u?.id, firstName: u?.firstName, lastName: u?.lastName, username: u?.username, avatarUrl: u?.avatarUrl }] } }); const cid = r?.id ?? r?.conversation?.id ?? r?.data?.id; if (cid) router.push(`/messages/${cid}`); } catch (e: any) { setErr(e.message); }
  };;
  if (id === 'me' && !user && !loading) return <p className="muted">Connecte-toi pour voir ton profil. <Link href="/login">Connexion</Link></p>;
  if (err) return <p className="err muted">{err}</p>;
  if (!u) return <p className="muted">Chargement…</p>;
  return (
    <>
      <div className="cover" style={u.coverUrl ? { backgroundImage: `url(${media(u.coverUrl)})` } : undefined} />
      <div className="pf">
        <Avatar user={u} size={84} />
        <h1 style={{ margin: 0 }}>{fullName(u)}{u.verified ? ' ✔' : ''}</h1>
        {u.bio && <p>{u.bio}</p>}
        <small className="row" style={{ gap: 16 }}><span><b>{u.followersCount ?? 0}</b> abonnés</span><span><b>{u.followingCount ?? 0}</b> abonnements</span></small>
        {mine ? <div className="row"><Link className="btn ghost" href="/settings">⚙️ Paramètres</Link><button className="btn ghost" onClick={async () => { await logout(); router.replace('/login'); }}>Se déconnecter</button></div>
          : user ? <div className="row" style={{ gap: 8 }}>
            <button className={fol ? 'btn ghost' : 'btn'} onClick={toggle}>{fol ? 'Abonné' : 'Suivre'}</button>
            <button className="btn ghost" onClick={() => startConv(uid!)}><Icon n="chat" size={18} /> Message</button>
            <button className="btn ghost" onClick={() => calls.startCall(uid!, fullName(u), 'audio')} disabled={!calls.supported} title="Appel audio"><Icon n="phone" size={18} /></button>
            <button className="btn ghost" onClick={() => calls.startCall(uid!, fullName(u), 'video')} disabled={!calls.supported} title="Appel vidéo"><Icon n="video" size={18} /></button>
          </div> : <Link className="btn ghost" href="/login">Se connecter pour interagir</Link>}
      </div>
      {posts.map((p) => <PostCard key={p.id} post={p} />)}
    </>
  );
}
