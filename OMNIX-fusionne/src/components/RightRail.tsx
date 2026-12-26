'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, fullName, handle, list } from '@/lib/api';
import { E } from '@/lib/endpoints';
import type { StoryGroup, User } from '@/lib/types';
import Avatar from './Avatar';
import Icon from './Icons';

const SeeAll = () => <Link href="/explore" className="seeall">Voir tout <Icon n="chevron" size={14} /></Link>;

/** Colonne de droite : stories populaires, suggestions, tendances. */
export default function RightRail() {
  const [groups, setGroups] = useState<StoryGroup[]>([]); const [users, setUsers] = useState<User[]>([]); const [done, setDone] = useState<Record<string, boolean>>({});
  useEffect(() => {
    api<any>(E.stories).then((r) => setGroups((r?.groups ?? list<StoryGroup>(r)).filter((g: StoryGroup) => g.stories?.length).slice(0, 4))).catch(() => {});
    api<any>(E.suggestions).then((r) => setUsers(list<User>(r).slice(0, 3))).catch(() => {});
  }, []);
  const follow = async (u: User) => { setDone((d) => ({ ...d, [u.id]: true })); try { await api(E.follow(u.id), { method: 'POST' }); } catch { setDone((d) => ({ ...d, [u.id]: false })); } };
  return (
    <aside className="railcol">
      <section className="rc">
        <div className="hd2"><h3>Stories populaires</h3><SeeAll /></div>
        {groups.length === 0 ? <p className="empty">Aucune story pour le moment.</p>
          : groups.map((g, i) => <Link key={g.author?.id ?? i} href={`/profile/${g.author?.id}`} className="urow"><Avatar user={g.author} size={32} /><span className="who"><b>{fullName(g.author)}</b></span></Link>)}
      </section>
      <section className="rc">
        <div className="hd2"><h3>Suggestions pour vous</h3><SeeAll /></div>
        {users.length === 0 && <p className="empty">Aucune suggestion pour le moment.</p>}
        {users.map((u) => (
          <div key={u.id} className="urow">
            <Link href={`/profile/${u.id}`}><Avatar user={u} size={32} /></Link>
            <span className="who"><b>{fullName(u)}</b><small>{handle(u)}</small></span>
            <button className={'fbtn' + (done[u.id] ? ' done' : '')} disabled={done[u.id]} onClick={() => follow(u)}>{done[u.id] ? 'Abonné' : 'Suivre'}</button>
          </div>
        ))}
      </section>
      <section className="rc">
        <div className="hd2"><h3><span className="flame"><Icon n="fire" size={16} /></span> Tendances</h3><SeeAll /></div>
        <p className="empty">Aucune tendance pour le moment.</p>
      </section>
    </aside>
  );
}
