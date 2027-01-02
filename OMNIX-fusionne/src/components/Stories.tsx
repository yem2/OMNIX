'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api, fullName, list, media } from '@/lib/api';
import { E } from '@/lib/endpoints';
import type { Story, StoryGroup } from '@/lib/types';
import Avatar from './Avatar';
import Icon from './Icons';

function Viewer({ groups, start, onClose }: { groups: StoryGroup[]; start: number; onClose: () => void }) {
  const [g, setG] = useState(start); const [s, setS] = useState(0);
  const [viewers, setViewers] = useState<any[]>([]); const [showViews, setShowViews] = useState(false);
  const [reply, setReply] = useState('');
  const grp = groups[g]; const st: Story | undefined = grp?.stories?.[s];
  const next = useCallback(() => {
    if (s + 1 < (grp?.stories?.length ?? 0)) setS(s + 1);
    else if (g + 1 < groups.length) { setG(g + 1); setS(0); } else onClose();
  }, [g, s, grp, groups.length, onClose]);
  const prev = () => { if (s > 0) setS(s - 1); else if (g > 0) { setG(g - 1); setS(0); } };
  const video = !!st?.mediaType?.toLowerCase().includes('video');
  const textOnly = !st?.mediaUrl;

  useEffect(() => {
    if (!st) { onClose(); return; }
    if (!st.viewed) api(E.storyView(st.id), { method: 'POST' }).catch(() => {});
    setViewers([]); setShowViews(false);
    api<any>(E.storyViews(st.id)).then((r) => setViewers(list<any>(r))).catch(() => {});
    if (video) return; const t = setTimeout(next, 5000); return () => clearTimeout(t);
  }, [st?.id, video, next]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendReply = async () => {
    const c = reply.trim(); if (!c || !st) return; setReply('');
    try { await api(E.storyReply(st.id), { body: { content: c } }); } catch {}
  };

  if (!st) return null;
  return (
    <div className="viewer">
      <div className="bars">{grp.stories.map((x, i) => <i key={x.id} className={i < s ? 'done' : i === s ? 'cur' : ''} />)}</div>
      <div className="row top"><Avatar user={grp.author} size={32} /><b>{fullName(grp.author)}</b><button onClick={onClose} aria-label="Fermer">✕</button></div>
      {textOnly
        ? <div className="storytext" style={{ background: st.background || '#6a35f0' }}>{st.content}</div>
        : video ? <video key={st.id} src={media(st.mediaUrl)} autoPlay playsInline onEnded={next} />
        : <img key={st.id} src={media(st.mediaUrl)} alt="" />}
      <div className="tap l" onClick={prev} /><div className="tap r" onClick={next} />
      <div className="storyfoot">
        <button className="viewsbtn" onClick={() => setShowViews((v) => !v)}>👁 {viewers.length || ''}</button>
        {showViews && (
          <div className="viewlist">
            {viewers.length === 0 ? <small>Aucune vue pour l'instant.</small> :
              viewers.map((v, i) => <span key={v?.id ?? i} className="vrow"><Avatar user={v} size={22} /><small>{fullName(v)}</small></span>)}
          </div>
        )}
        <div className="replyrow">
          <input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Répondre à la story…" onKeyDown={(e) => e.key === 'Enter' && sendReply()} />
          <button onClick={sendReply} aria-label="Envoyer"><Icon n="send" size={18} /></button>
        </div>
      </div>
    </div>
  );
}

export default function Stories() {
  const [groups, setGroups] = useState<StoryGroup[]>([]); const [open, setOpen] = useState<number | null>(null);
  useEffect(() => { api<any>(E.stories).then((r) => setGroups((r?.groups ?? list<StoryGroup>(r)).filter((g: StoryGroup) => g.stories?.length))).catch(() => {}); }, []);
  return (
    <>
      <div className="rail">
        <Link href="/create#story" className="addst"><span className="cam"><Icon n="camera" size={22} /><i><Icon n="plus" size={10} /></i></span><span>Créer une story</span></Link>
        {groups.map((g, i) => (
          <button key={g.author?.id ?? i} className={'st' + (g.hasUnseen ? ' new' : '')} onClick={() => setOpen(i)}>
            <span className="ring"><Avatar user={g.author} size={56} /></span><small>{g.author?.firstName}</small>
          </button>
        ))}
        {groups.length === 0 && <span className="nost">Aucune story pour le moment.</span>}
      </div>
      {open !== null && <Viewer groups={groups} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}
