'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api, fullName, list, media } from '@/lib/api';
import { E } from '@/lib/endpoints';
import type { StoryGroup } from '@/lib/types';
import Avatar from './Avatar';
import Icon from './Icons';

function Viewer({ groups, start, onClose }: { groups: StoryGroup[]; start: number; onClose: () => void }) {
  const [g, setG] = useState(start); const [s, setS] = useState(0);
  const grp = groups[g]; const st = grp?.stories?.[s];
  const next = useCallback(() => {
    if (s + 1 < (grp?.stories?.length ?? 0)) setS(s + 1);
    else if (g + 1 < groups.length) { setG(g + 1); setS(0); } else onClose();
  }, [g, s, grp, groups.length, onClose]);
  const prev = useCallback(() => { if (s > 0) setS(s - 1); else if (g > 0) { setG(g - 1); setS(0); } }, [g, s]);
  const video = !!st?.mediaType?.toLowerCase().includes('video');
  useEffect(() => {
    if (!st) { onClose(); return; }
    if (!st.viewed) api(E.storyView(st.id), { method: 'POST' }).catch(() => {});
    if (video) return; const t = setTimeout(next, 5000); return () => clearTimeout(t);
  }, [st?.id, video, next]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowRight') next();
      else if (event.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [next, onClose, prev]);
  if (!st) return null;
  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label={`Story de ${fullName(grp.author)}`}>
      <div className="bars">{grp.stories.map((x, i) => <i key={x.id} className={i < s ? 'done' : i === s ? 'cur' : ''} />)}</div>
      <div className="row top"><Avatar user={grp.author} size={32} /><b>{fullName(grp.author)}</b><button type="button" onClick={onClose} aria-label="Fermer les stories">✕</button></div>
      {video ? <video key={st.id} src={media(st.mediaUrl)} autoPlay playsInline onEnded={next} /> : <img key={st.id} src={media(st.mediaUrl)} alt="" />}
      <button type="button" className="tap l" onClick={prev} aria-label="Story précédente" /><button type="button" className="tap r" onClick={next} aria-label="Story suivante" />
    </div>
  );
}

export default function Stories() {
  const [groups, setGroups] = useState<StoryGroup[]>([]); const [open, setOpen] = useState<number | null>(null); const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    api<any>(E.stories).then((r) => { if (active) setGroups((r?.groups ?? list<StoryGroup>(r)).filter((g: StoryGroup) => g.stories?.length)); })
      .catch(() => { if (active) setGroups([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return (
    <>
      <div className="rail" role="region" aria-label="Stories">
        <Link href="/create#story" className="addst"><span className="cam"><Icon n="camera" size={22} /><i><Icon n="plus" size={10} /></i></span><span>Créer une story</span></Link>
        {groups.map((g, i) => (
          <button type="button" key={g.author?.id ?? i} className={'st' + (g.hasUnseen ? ' new' : '')} onClick={() => setOpen(i)} aria-label={`Voir les stories de ${fullName(g.author)}${g.hasUnseen ? ', non vues' : ''}`}>
            <span className="ring"><Avatar user={g.author} size={56} /></span><small>{g.author?.firstName || fullName(g.author)}</small>
          </button>
        ))}
        {loading && <span className="nost" role="status">Chargement des stories…</span>}
        {!loading && groups.length === 0 && <span className="nost">Aucune story pour le moment.</span>}
      </div>
      {open !== null && <Viewer groups={groups} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}
