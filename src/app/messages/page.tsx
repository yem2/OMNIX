'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icons';
import { ago, api, fullName, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import type { Conversation, User } from '@/lib/types';

type Tab = 'chats' | 'requests' | 'archived';
const SRC: Record<Tab, string> = { chats: E.conversations, requests: E.msgRequests, archived: E.msgArchived };

function NewGroup({ me, onClose, onDone }: { me: User; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(''); const [q, setQ] = useState(''); const [found, setFound] = useState<User[]>([]); const [sel, setSel] = useState<User[]>([]); const [err, setErr] = useState('');
  useEffect(() => {
    if (q.trim().length < 2) { setFound([]); return; }
    const t = setTimeout(() => api<any>(E.searchUsers, { query: { q: q.trim() } }).then((r) => setFound(list<User>(r?.users ?? r).filter((u) => u.id !== me.id))).catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [q, me.id]);
  const create = async () => {
    setErr('');
    // Les profils des membres sont transmis pour que chacun s'affiche avec son nom
    // (et pas « Utilisateur ») chez les autres participants.
    const members = sel.map((u) => ({ id: u.id, firstName: u.firstName, lastName: u.lastName, username: u.username, avatarUrl: u.avatarUrl }));
    try { await api(E.newGroup, { body: { name: name.trim(), memberIds: sel.map((u) => u.id), members } }); onDone(); } catch (e: any) { setErr(e.message); }
  };
  return (
    <div className="modal" onClick={onClose}><div onClick={(e) => e.stopPropagation()}>
      <h2>Nouveau groupe</h2>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom du groupe" maxLength={60} />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher des membres…" />
      <div className="chips">{sel.map((u) => <button key={u.id} className="on" onClick={() => setSel((l) => l.filter((x) => x.id !== u.id))}>{fullName(u)} ✕</button>)}</div>
      {found.filter((u) => !sel.some((s) => s.id === u.id)).slice(0, 6).map((u) => <button key={u.id} className="row" style={{ background: 'none', border: 0, textAlign: 'left', cursor: 'pointer', color: 'inherit' }} onClick={() => { setSel((l) => [...l, u]); setQ(''); }}><Avatar user={u} size={34} /><b>{fullName(u)}</b></button>)}
      {err && <p className="err muted">{err}</p>}
      <button className="btn" disabled={!name.trim() || sel.length < 1} onClick={create}>Créer le groupe</button>
    </div></div>
  );
}

function NewMessage({ me, onClose }: { me: User; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState(''); const [found, setFound] = useState<User[]>([]); const [err, setErr] = useState('');
  useEffect(() => {
    if (q.trim().length < 2) { setFound([]); return; }
    const t = setTimeout(() => api<any>(E.searchUsers, { query: { q: q.trim() } }).then((r) => setFound(list<User>(r?.users ?? r).filter((u) => u.id !== me.id))).catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [q, me.id]);
  const open = async (u: User) => {
    setErr('');
    try {
      const r: any = await api(E.conversations, { method: 'POST', body: { memberIds: [u.id], members: [{ id: u.id, firstName: u.firstName, lastName: u.lastName, username: u.username, avatarUrl: u.avatarUrl }] } });
      const cid = r?.id ?? r?.conversation?.id ?? r?.data?.id;
      if (cid) router.push(`/messages/${cid}`); else setErr('Conversation introuvable');
    } catch (e: any) { setErr(e.message); }
  };
  return (
    <div className="modal" onClick={onClose}><div onClick={(e) => e.stopPropagation()}>
      <h2>Nouveau message</h2>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un utilisateur…" autoFocus />
      {found.slice(0, 8).map((u) => <button key={u.id} className="row" style={{ background: 'none', border: 0, textAlign: 'left', cursor: 'pointer', color: 'inherit' }} onClick={() => open(u)}><Avatar user={u} size={34} /><b>{fullName(u)}</b></button>)}
      {err && <p className="err muted">{err}</p>}
      <button className="btn ghost" onClick={onClose}>Annuler</button>
    </div></div>
  );
}

export default function Messages() {
  const { user } = useRequireAuth(); const router = useRouter();
  const [tab, setTab] = useState<Tab>('chats'); const [items, setItems] = useState<Conversation[] | null>(null); const [err, setErr] = useState(''); const [grp, setGrp] = useState(false); const [nm, setNm] = useState(false);
  const go = useCallback(() => api<any>(SRC[tab]).then((r) => { setItems(list<Conversation>(r)); setErr(''); }).catch((e) => { setErr(e.message); setItems((i) => i ?? []); }), [tab]);
  useEffect(() => { if (!user) return; setItems(null); go(); const t = setInterval(go, 10000); return () => clearInterval(t); }, [user, go]);
  const act = async (e: React.MouseEvent, c: Conversation, what: 'pin' | 'archive' | 'read' | 'unread') => {
    e.preventDefault(); e.stopPropagation();
    const url = { pin: E.convPin, archive: E.convArchive, read: E.convRead, unread: E.convUnread }[what](c.id);
    const del = (what === 'pin' && c.pinned) || (what === 'archive' && tab === 'archived');
    try { await api(url, { method: del ? 'DELETE' : 'POST' }); go(); } catch (er: any) { setErr(er.message); }
  };
  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}><h1>Messages</h1><div className="row" style={{ gap: 8 }}>
        <button className="btn ghost" onClick={() => setNm(true)}><Icon n="chat" size={18} /> Message</button>
        <button className="btn ghost" onClick={() => setGrp(true)}><Icon n="users" size={18} /> Groupe</button>
      </div></div>
      <div className="tabs" style={{ marginBottom: 8 }}>
        <button className={tab === 'chats' ? 'on' : ''} onClick={() => setTab('chats')}>Discussions</button>
        <button className={tab === 'requests' ? 'on' : ''} onClick={() => setTab('requests')}>Demandes</button>
        <button className={tab === 'archived' ? 'on' : ''} onClick={() => setTab('archived')}>Archivées</button>
      </div>
      {err && <p className="err muted">{err}</p>}
      {items === null && !err && <p className="muted">Chargement…</p>}
      {items?.length === 0 && <p className="muted">{tab === 'requests' ? 'Aucune demande de message.' : tab === 'archived' ? 'Aucune discussion archivée.' : 'Aucune conversation.'}</p>}
      {items?.map((c) => {
        const o = c.otherUser ?? c.participants?.find((p) => p.id !== user?.id);
        const title = c.isGroup ? c.name || 'Groupe' : fullName(o);
        if (title.trim().toUpperCase() === 'OMNIX') return null;
        return (
          <Link key={c.id} href={`/messages/${c.id}`} className="card row">
            <Avatar user={c.isGroup ? { firstName: title, avatarUrl: c.photoUrl } : o} size={48} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>{c.pinned && <Icon n="pin" size={13} />} {title}</b>
              <small style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.lastMessage?.content || (c.lastMessage?.attachmentMime ? '📎 Pièce jointe' : '')}</small>
            </div>
            <div style={{ textAlign: 'right' }}>
              <small>{ago(c.lastMessage?.createdAt ?? c.updatedAt)}</small>{!!c.unreadCount && <b className="err">●&nbsp;{c.unreadCount}</b>}
              {tab !== 'requests' && <div className="conv-acts">
                <button aria-label="Épingler" title="Épingler" onClick={(e) => act(e, c, 'pin')}><Icon n="pin" size={16} /></button>
                <button aria-label="Archiver" title={tab === 'archived' ? 'Désarchiver' : 'Archiver'} onClick={(e) => act(e, c, 'archive')}><Icon n="archive" size={16} /></button>
                <button aria-label="Lu / non lu" title={c.unreadCount ? 'Marquer comme lu' : 'Marquer comme non lu'} onClick={(e) => act(e, c, c.unreadCount ? 'read' : 'unread')}><Icon n="eye" size={16} /></button>
              </div>}
            </div>
          </Link>
        );
      })}
      {grp && user && <NewGroup me={user} onClose={() => setGrp(false)} onDone={() => { setGrp(false); setTab('chats'); go(); }} />}
      {nm && user && <NewMessage me={user} onClose={() => setNm(false)} />}
    </>
  );
}
