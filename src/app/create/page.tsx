'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';

type Kind = 'post' | 'reel' | 'story';
const TABS: { k: Kind; label: string }[] = [{ k: 'post', label: 'Publication' }, { k: 'reel', label: 'Reel' }, { k: 'story', label: 'Story' }];

export default function Create() {
  const { user } = useRequireAuth(); const router = useRouter();
  const [kind, setKind] = useState<Kind>('post'); const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  useEffect(() => { const h = location.hash.slice(1); if (h === 'story' || h === 'reel') setKind(h); }, []);
  const url = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  const isVideo = !!file?.type.startsWith('video');
  const needsMedia = kind !== 'post';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (needsMedia && !file) return setErr('Choisis une photo ou une vidéo.');
    if (!needsMedia && !text.trim() && !file) return setErr('Écris quelque chose ou ajoute un média.');
    const f = new FormData();
    if (kind === 'post') {
      f.append('content', text.trim()); f.append('visibility', 'public');
      f.append('commentsEnabled', 'true'); f.append('sharesEnabled', 'true');
      if (file) f.append(isVideo ? 'video' : 'image', file);   // noms de champs déduits de l'APK : à confirmer
    } else {
      f.append('media', file!);
      if (kind === 'reel' && text.trim()) f.append('caption', text.trim());
    }
    setBusy(true);
    try { await api(kind === 'post' ? E.createPost : kind === 'reel' ? E.createReel : E.stories, { body: f }); router.replace(kind === 'reel' ? '/reels' : '/'); }
    catch (e: any) { setErr(e.message || 'Échec de la publication'); }
    setBusy(false);
  };
  if (!user) return null;
  return (
    <form onSubmit={submit} className="card">
      <div className="tabs">{TABS.map((t) => <button type="button" key={t.k} className={kind === t.k ? 'on' : ''} onClick={() => setKind(t.k)}>{t.label}</button>)}</div>
      {kind !== 'story' && <textarea rows={4} maxLength={5000} placeholder={kind === 'reel' ? 'Légende…' : 'Quoi de neuf ?'} value={text} onChange={(e) => setText(e.target.value)} />}
      {url && (isVideo ? <video src={url} controls playsInline /> : <img src={url} alt="" />)}
      <input type="file" accept="image/*,video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      {err && <p className="err">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Envoi…' : 'Publier'}</button>
    </form>
  );
}
