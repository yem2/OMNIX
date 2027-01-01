'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, LOCAL_AUTH } from '@/lib/api';
import { prepareProfileImage } from '@/lib/image-upload';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';

type Kind = 'post' | 'reel' | 'story';
const TABS: { k: Kind; label: string }[] = [{ k: 'post', label: 'Publication' }, { k: 'reel', label: 'Reel' }, { k: 'story', label: 'Story' }];

export default function Create() {
  const { user } = useRequireAuth(); const router = useRouter();
  const [kind, setKind] = useState<Kind>('post'); const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const [storyBg, setStoryBg] = useState('#6a35f0');
  const STORY_BG = ['#6a35f0', '#ef2f4b', '#1d9bf0', '#25c06a', '#f59e0b', '#111111'];
  useEffect(() => { const h = location.hash.slice(1); if (h === 'story' || h === 'reel') setKind(h); }, []);
  // Aperçu local du média : l'URL blob doit être révoquée (sinon fuite mémoire à chaque
  // changement de fichier) — un useMemo ne s'en occupait jamais.
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file) { setUrl(''); return; }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  const isVideo = !!file?.type.startsWith('video');
  const needsMedia = kind === 'reel'; // une story peut être un simple statut texte

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (needsMedia && !file) return setErr('Choisis une photo ou une vidéo.');
    if (kind === 'story' && !file && !text.trim()) return setErr('Écris un statut ou ajoute une photo/vidéo.');
    if (kind === 'post' && !text.trim() && !file) return setErr('Écris quelque chose ou ajoute un média.');
    if (kind === 'post' && isVideo && LOCAL_AUTH) return setErr('La publication de vidéos arrive bientôt sur ton compte OMNIX. Publie une photo pour l’instant.');
    const f = new FormData();
    if (kind === 'post') {
      f.append('content', text.trim()); f.append('visibility', 'public');
      f.append('commentsEnabled', 'true'); f.append('sharesEnabled', 'true');
      if (file && !isVideo) {
        // Photo redimensionnée et compressée (JPEG ≤ 3,5 Mo) : évite les rejets de taille du serveur.
        setBusy(true);
        try { f.append('image', await prepareProfileImage(file, 'cover'), 'post.jpg'); }
        catch (e: any) { setBusy(false); return setErr(e?.message || 'Photo non prise en charge.'); }
      } else if (file) f.append('video', file);   // noms de champs déduits de l'APK : à confirmer
    } else if (kind === 'story') {
      // Statut/story : média optionnel, texte + couleur de fond possibles (expire 24 h côté serveur).
      if (file) f.append('media', file);
      if (text.trim()) f.append('content', text.trim());
      if (!file && text.trim()) f.append('background', storyBg);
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
      {kind !== 'reel' && <textarea rows={4} maxLength={5000} placeholder={kind === 'story' ? 'Écris un statut…' : 'Quoi de neuf ?'} value={text} onChange={(e) => setText(e.target.value)} />}
      {kind === 'story' && (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {STORY_BG.map((c) => (
            <button type="button" key={c} onClick={() => setStoryBg(c)} aria-label={c} style={{ width: 26, height: 26, borderRadius: 13, background: c, border: storyBg === c ? '3px solid var(--txt)' : '2px solid var(--line)', cursor: 'pointer' }} />
          ))}
        </div>
      )}
      {url && (isVideo ? <video src={url} controls playsInline /> : <img src={url} alt="" />)}
      <input type="file" accept="image/*,video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      {err && <p className="err">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Envoi…' : 'Publier'}</button>
    </form>
  );
}
