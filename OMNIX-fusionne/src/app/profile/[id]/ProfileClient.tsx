'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState, type ChangeEvent } from 'react';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icons';
import PostCard from '@/components/PostCard';
import { api, fullName, list, media } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCalls } from '@/lib/calls';
import { E } from '@/lib/endpoints';
import { isImageCandidate, uploadProfileImage } from '@/lib/image-upload';
import type { Post, User } from '@/lib/types';
import type { PublicProfile } from '@/lib/public-profile';
import { reportItem } from '@/components/report';

export default function Profile({ initialProfile }: { initialProfile: PublicProfile | null }) {
  const { id } = useParams<{ id: string }>(); const { user, loading, logout, reload } = useAuth(); const router = useRouter();
  const calls = useCalls();
  const uid = id === 'me' ? user?.id : id; const mine = !!user && uid === user.id;
  const [u, setU] = useState<User | null>(initialProfile as User | null); const [posts, setPosts] = useState<Post[]>([]); const [fol, setFol] = useState(false); const [err, setErr] = useState('');
  const [photoError, setPhotoError] = useState(''); const [photoBusy, setPhotoBusy] = useState(false);
  const [blocked, setBlocked] = useState(false); const [blockBusy, setBlockBusy] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(''); const [coverPreview, setCoverPreview] = useState('');
  useEffect(() => {
    if (!uid) return;
    api<User>(E.user(uid)).then((x) => { setU((current) => ({ ...(current || {}), ...x } as User)); setFol(!!(x.followedByMe ?? x.isFollowing)); }).catch((e) => { setErr((current) => current || (!u ? e.message : '')); });
    api<any>(E.userPosts(uid)).then((r) => setPosts(list<Post>(r))).catch(() => {});
    if (user && uid !== user.id) api<any>(E.blocked).then((r) => setBlocked(list<User>(r).some((blockedUser) => blockedUser.id === uid))).catch(() => {});
  }, [uid, user?.id]);
  const uploadPhoto = async (kind: 'avatar' | 'cover', event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file || !uid || !mine) return;
    setPhotoError('');
    if (!isImageCandidate(file)) { setPhotoError('Choisis un fichier image (JPG, PNG, WebP ou HEIC).'); return; }
    if (file.size > 20 * 1024 * 1024) { setPhotoError('La photo d’origine ne doit pas dépasser 20 Mo.'); return; }
    const preview = URL.createObjectURL(file);
    if (kind === 'avatar') setAvatarPreview(preview); else setCoverPreview(preview);
    setPhotoBusy(true);
    try {
      await uploadProfileImage(kind, file, kind === 'avatar' ? E.avatar : E.cover);
    } catch (e: any) {
      if (kind === 'avatar') setAvatarPreview(''); else setCoverPreview('');
      URL.revokeObjectURL(preview);
      setPhotoError(e?.message || 'La photo n’a pas pu être importée. Réessaie.');
      setPhotoBusy(false);
      return;
    }
    // L'envoi a réussi : le rafraîchissement ne doit plus être présenté comme un échec.
    if (kind === 'avatar') setAvatarPreview(''); else setCoverPreview('');
    URL.revokeObjectURL(preview);
    try {
      const fresh = await api<User>(E.user(uid));
      setU(fresh); setFol(!!(fresh.followedByMe ?? fresh.isFollowing));
      await reload();
    } catch { /* photo enregistrée : l'affichage se mettra à jour au prochain chargement */ }
    finally { setPhotoBusy(false); }
  };
  const toggle = async () => { const n = !fol; setFol(n); try { await api(E.follow(uid!), { method: n ? 'POST' : 'DELETE' }); } catch (e: any) { setFol(!n); setErr(e.message || 'Impossible de modifier l’abonnement.'); } };
  const toggleBlock = async () => {
    if (!uid || blockBusy) return;
    if (!blocked && !window.confirm(`Bloquer ${fullName(u!)} ? Cette personne ne pourra plus interagir normalement avec ton compte.`)) return;
    setBlockBusy(true); setErr('');
    try { await api(E.unblock(uid), { method: blocked ? 'DELETE' : 'POST' }); setBlocked(!blocked); setFol(false); }
    catch (e: any) { setErr(e.message || 'Impossible de modifier le blocage.'); }
    finally { setBlockBusy(false); }
  };
  const startConv = async (uid: string) => {
    try { const r: any = await api(E.conversations, { method: 'POST', body: { memberIds: [uid], members: [{ id: u?.id, firstName: u?.firstName, lastName: u?.lastName, username: u?.username, avatarUrl: u?.avatarUrl }] } }); const cid = r?.id ?? r?.conversation?.id ?? r?.data?.id; if (cid) router.push(`/messages/${cid}`); } catch (e: any) { setErr(e.message); }
  };;
  if (id === 'me' && !user && !loading) return <p className="muted">Connecte-toi pour voir ton profil. <Link href="/login">Connexion</Link></p>;
  if (err) return <p className="err muted">{err}</p>;
  if (!u) return <p className="muted">Chargement…</p>;
  return (
    <>
      <div className="cover" style={(coverPreview || u.coverUrl) ? { backgroundImage: `url(${coverPreview || media(u.coverUrl)})` } : undefined}>
        {mine && <label className="profile-photo-button cover-photo-button">{photoBusy ? 'Import…' : 'Changer la couverture'}<input type="file" accept="image/*,.heic,.heif" hidden disabled={photoBusy} onChange={(e) => uploadPhoto('cover', e)} /></label>}
      </div>
      <div className="pf">
        {mine ? <label className="profile-avatar-upload" title="Importer une photo de profil"><Avatar user={avatarPreview ? { ...u, avatarUrl: avatarPreview } : u} size={84} /><span className="sr-only">Importer une photo de profil</span><input type="file" accept="image/*,.heic,.heif" hidden disabled={photoBusy} onChange={(e) => uploadPhoto('avatar', e)} /></label> : <Avatar user={u} size={84} />}
        <h1 style={{ margin: 0 }}>{fullName(u)}{u.verified ? ' ✔' : ''}</h1>
        {photoError && <small className="err" role="alert">{photoError}</small>}
        {u.bio && <p>{u.bio}</p>}
        <small className="row" style={{ gap: 16 }}><span><b>{u.followersCount ?? 0}</b> abonnés</span><span><b>{u.followingCount ?? 0}</b> abonnements</span></small>
        {mine ? <div className="row"><Link className="btn ghost" href="/settings">⚙️ Paramètres</Link><button className="btn ghost" onClick={async () => { await logout(); router.replace('/login'); }}>Se déconnecter</button></div>
          : user ? <div className="row" style={{ gap: 8 }}>
            <button className={fol ? 'btn ghost' : 'btn'} onClick={toggle}>{fol ? 'Abonné' : 'Suivre'}</button>
            <button className="btn ghost" onClick={() => startConv(uid!)}><Icon n="chat" size={18} /> Message</button>
            <button className="btn ghost" onClick={() => calls.startCall(uid!, fullName(u), 'audio')} disabled={!calls.supported} title="Appel audio"><Icon n="phone" size={18} /></button>
            <button className="btn ghost" onClick={() => calls.startCall(uid!, fullName(u), 'video')} disabled={!calls.supported} title="Appel vidéo"><Icon n="video" size={18} /></button>
            <button className="btn ghost" onClick={() => void toggleBlock()} disabled={blockBusy} title={blocked ? 'Débloquer ce compte' : 'Bloquer ce compte'}>{blockBusy ? '…' : blocked ? 'Débloquer' : 'Bloquer'}</button>
            <button className="btn ghost" onClick={() => void reportItem('user', uid!)} title="Signaler ce profil">Signaler</button>
          </div> : <Link className="btn ghost" href="/login">Se connecter pour interagir</Link>}
      </div>
      {posts.map((p) => <PostCard key={p.id} post={p} />)}
    </>
  );
}
