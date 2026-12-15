'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, fullName, list } from '@/lib/api';
import { E } from '@/lib/endpoints';
import type { User } from '@/lib/types';
import Avatar from './Avatar';

/** Carte « Personnes que vous pourriez connaître » insérée dans le fil. */
export default function Suggestions() {
  const [users, setUsers] = useState<User[]>([]); const [done, setDone] = useState<Record<string, boolean>>({});
  useEffect(() => { api<any>(E.suggestions).then((r) => setUsers(list<User>(r).slice(0, 12))).catch(() => {}); }, []);
  if (!users.length) return null;
  const follow = async (u: User) => { setDone((d) => ({ ...d, [u.id]: true })); try { await api(E.follow(u.id), { method: 'POST' }); } catch { setDone((d) => ({ ...d, [u.id]: false })); } };
  return (
    <section className="card feedsugg">
      <b>Personnes que vous pourriez connaître</b>
      <div className="sugg">
        {users.map((u) => (
          <div key={u.id} className="sc">
            <Link href={`/profile/${u.id}`}><Avatar user={u} size={56} /></Link>
            <b>{fullName(u)}</b>
            <button className={done[u.id] ? 'btn ghost' : 'btn'} disabled={done[u.id]} onClick={() => follow(u)}>{done[u.id] ? 'Abonné' : 'Suivre'}</button>
          </div>
        ))}
      </div>
    </section>
  );
}
