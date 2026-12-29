'use client';
import { useCallback, useEffect, useState } from 'react';
import Icon from '@/components/Icons';
import { api, ago } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import { reportItem } from '@/components/report';

type Cm = { id: string; name: string; description?: string | null; theme?: string; membersCount?: number; joined?: boolean; creatorId?: string; posts?: Post[] };
type Post = { id: string; kind?: 'post' | 'poll' | 'event'; authorId?: string; authorName: string; content: string; createdAt: string; title?: string; options?: string[]; voteCounts?: { index: number; label: string; votes: number }[]; myVote?: number | null; startsAt?: string; location?: string | null; rsvpCount?: number; attending?: boolean };

export default function Communities() {
  const { user } = useRequireAuth();
  const [items, setItems] = useState<Cm[] | null>(null);
  const [err, setErr] = useState('');
  const [show, setShow] = useState(false);
  const [name, setName] = useState(''); const [desc, setDesc] = useState(''); const [theme, setTheme] = useState('Général');
  const [open, setOpen] = useState<Cm | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [msg, setMsg] = useState('');
  const [composerKind, setComposerKind] = useState<'post' | 'poll' | 'event'>('post');
  const [pollChoices, setPollChoices] = useState(['', '']);
  const [eventDate, setEventDate] = useState(''); const [eventLocation, setEventLocation] = useState(''); const [eventDetails, setEventDetails] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setErr('');
    api<any>(E.communities).then((r) => setItems(Array.isArray(r?.items) ? r.items : [])).catch((e: any) => { setItems([]); setErr('Communautés indisponibles : ' + (e?.message || 'erreur')); });
  }, []);
  useEffect(() => { if (user) load(); }, [user, load]);

  const create = async () => {
    setErr(''); setBusy(true);
    try { await api(E.communities, { method: 'POST', body: { name, description: desc || null, theme } }); setName(''); setDesc(''); setShow(false); load(); }
    catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  const join = async (c: Cm) => {
    try {
      const r = await api<any>(E.communityJoin(c.id), { method: c.joined ? 'DELETE' : 'POST', body: c.joined ? undefined : {} });
      load();
      if (open?.id === c.id) setOpen((o) => o && o.id === c.id ? { ...o, joined: r?.joined ?? !c.joined, membersCount: r?.membersCount ?? (o.membersCount || 0) + (c.joined ? -1 : 1) } : o);
    }
    catch (e: any) { setErr(e.message); }
  };
  const openCm = async (c: Cm) => {
    setOpen(c); setPosts([]);
    try { const r = await api<any>(E.communityPosts(c.id)); setPosts(Array.isArray(r?.items) ? r.items : []); } catch { /* pas rejoint : lecture seule échouera */ }
  };
  const post = async () => {
    if (!open) return;
    const title = msg.trim();
    if (composerKind === 'post' && !title) return;
    if (composerKind === 'poll' && (!title || pollChoices.map((v) => v.trim()).filter(Boolean).length < 2)) { setErr('Ajoute une question et au moins deux choix au sondage.'); return; }
    if (composerKind === 'event' && (!title || !eventDate)) { setErr('Ajoute un titre et une date pour l’événement.'); return; }
    setBusy(true); setErr('');
    try {
      const body = composerKind === 'post' ? { content: title } : composerKind === 'poll'
        ? { kind: 'poll', title, options: pollChoices.map((v) => v.trim()).filter(Boolean) }
        : { kind: 'event', title, content: eventDetails.trim(), startsAt: new Date(eventDate).toISOString(), location: eventLocation.trim() || null };
      const r = await api<any>(E.communityPosts(open.id), { method: 'POST', body });
      setPosts(Array.isArray(r?.items) ? r.items : []); setMsg(''); setPollChoices(['', '']); setEventDate(''); setEventLocation(''); setEventDetails(''); setComposerKind('post');
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  };
  const updateCommunityPost = async (p: Post, endpoint: 'vote' | 'rsvp', body: any) => {
    if (!open) return;
    try {
      const result = await api<any>(`communities/items/${open.id}/posts/${p.id}/${endpoint}`, { method: 'POST', body });
      if (result?.item) setPosts((current) => current.map((item) => item.id === p.id ? { ...item, ...result.item } : item));
    } catch (e: any) { setErr(e.message || 'Action impossible pour le moment.'); }
  };
  const deletePost = async (p: Post) => {
    if (!open || !window.confirm('Supprimer ce message ?')) return;
    try { const r = await api<any>(`communities/items/${open.id}/posts/${p.id}`, { method: 'DELETE' }); setPosts(Array.isArray(r?.items) ? r.items : []); }
    catch (e: any) { setErr(e.message); }
  };

  if (!user) return null;
  if (open) return (
    <>
      <button className="btn ghost" style={{ marginBottom: 10 }} onClick={() => { setOpen(null); load(); }}>← Toutes les communautés</button>
      <h1>{open.name}</h1>
      <p className="muted" style={{ marginTop: -6 }}>{open.theme || 'Général'} · {open.membersCount || 0} membre{(open.membersCount || 0) > 1 ? 's' : ''}{open.description ? ` — ${open.description}` : ''}</p>
      <div className="row" style={{ marginBottom: 12 }}>
        <button className={'btn ' + (open.joined ? 'ghost' : '')} onClick={() => join(open)}>{open.joined ? 'Quitter' : 'Rejoindre'}</button>
        {open.creatorId !== user.id && <button className="btn ghost" onClick={() => void reportItem('community', open.id)}>Signaler cette communauté</button>}
      </div>
      {open.joined && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="row" role="group" aria-label="Type de publication">
            {([['post', 'Message'], ['poll', 'Sondage'], ['event', 'Événement']] as const).map(([kind, label]) => <button key={kind} className={'btn ' + (composerKind === kind ? '' : 'ghost')} onClick={() => setComposerKind(kind)}>{label}</button>)}
          </div>
          <input placeholder={composerKind === 'post' ? 'Écrire un message…' : composerKind === 'poll' ? 'Question du sondage' : 'Titre de l’événement'} value={msg} onChange={(e) => setMsg(e.target.value)} />
          {composerKind === 'poll' && <div style={{ display: 'grid', gap: 7 }}>{pollChoices.map((choice, index) => <div className="row" key={index}><input aria-label={`Choix ${index + 1}`} placeholder={`Choix ${index + 1}`} value={choice} onChange={(e) => setPollChoices((all) => all.map((v, i) => i === index ? e.target.value : v))} />{pollChoices.length > 2 && <button className="btn ghost" onClick={() => setPollChoices((all) => all.filter((_, i) => i !== index))} aria-label={`Retirer le choix ${index + 1}`}>×</button>}</div>)}{pollChoices.length < 8 && <button className="btn ghost" onClick={() => setPollChoices((all) => [...all, ''])}>Ajouter un choix</button>}</div>}
          {composerKind === 'event' && <><label className="muted" style={{ padding: 0, textAlign: 'left' }}>Date et heure<input type="datetime-local" value={eventDate} onChange={(e) => setEventDate(e.target.value)} /></label><input placeholder="Lieu (facultatif)" value={eventLocation} onChange={(e) => setEventLocation(e.target.value)} /><textarea rows={2} placeholder="Détails (facultatif)" value={eventDetails} onChange={(e) => setEventDetails(e.target.value)} /></>}
          <button className="btn" disabled={busy || !msg.trim()} onClick={() => void post()}><Icon n="send" size={16} /> {busy ? 'Publication…' : 'Publier'}</button>
        </div>
      )}
      {err && <p className="err">{err}</p>}
      {posts.length === 0 && <p className="muted">Aucun message pour l’instant{open.joined ? ' — lancez la discussion.' : ' — rejoignez la communauté pour publier.'}</p>}
      <div style={{ display: 'grid', gap: 8 }}>
        {posts.map((p) => (
          <div key={p.id} className="card">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <b style={{ fontSize: 13 }}>{p.authorName}</b>
              <span className="row" style={{ gap: 6 }}>
                <small className="muted">{ago(p.createdAt)}</small>
                {(p.authorId === user.id || open.creatorId === user.id) && (
                  <button className="btn ghost" style={{ fontSize: 11, padding: '2px 6px' }} onClick={() => deletePost(p)} title="Supprimer">✕</button>
                )}
              </span>
            </div>
            {p.kind === 'poll' ? <div style={{ display: 'grid', gap: 7, marginTop: 10 }}><b>{p.title}</b>{p.voteCounts?.map((choice) => { const total = p.voteCounts?.reduce((sum, item) => sum + item.votes, 0) || 0; const voted = p.myVote === choice.index; return <button key={choice.index} className="btn ghost" disabled={!open.joined} onClick={() => void updateCommunityPost(p, 'vote', { option: choice.index })} style={{ textAlign: 'left', border: voted ? '2px solid var(--a)' : undefined }}><span>{choice.label}</span><small>{choice.votes} vote(s){total ? ` · ${Math.round(choice.votes / total * 100)} %` : ''}</small></button>; })}<small className="muted" style={{ padding: 0, textAlign: 'left' }}>{p.voteCounts?.reduce((sum, item) => sum + item.votes, 0) || 0} vote(s) · Choisis une réponse pour voter ou modifier ton vote.</small></div>
              : p.kind === 'event' ? <div style={{ marginTop: 8, display: 'grid', gap: 6 }}><b>{p.title}</b><span>📅 {p.startsAt ? new Date(p.startsAt).toLocaleString('fr-FR') : 'Date à confirmer'}{p.location ? ` · 📍 ${p.location}` : ''}</span>{p.content && <p style={{ whiteSpace: 'pre-wrap' }}>{p.content}</p>}<div className="row"><small>{p.rsvpCount || 0} participant(s)</small>{open.joined && <button className="btn ghost" onClick={() => void updateCommunityPost(p, 'rsvp', { attending: !p.attending })}>{p.attending ? 'Je ne participe plus' : 'Je participe'}</button>}</div></div>
              : <p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{p.content}</p>}
          </div>
        ))}
      </div>
    </>
  );
  return (
    <>
      <h1>Jeux &amp; communautés</h1>
      <p className="muted" style={{ fontSize: 13, marginTop: -4 }}>Groupes thématiques entre membres OMNIX : création libre, adhésion et fil de discussion intégré.</p>
      <button className="btn ghost" style={{ marginBottom: 12 }} onClick={() => setShow((v) => !v)}><Icon n="plus" size={18} /> Créer une communauté</button>
      {show && (
        <div className="card" style={{ marginBottom: 12 }}>
          <h2>Nouvelle communauté</h2>
          <input placeholder="Nom de la communauté" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="row">
            <input placeholder="Thème (jeux, sport, cinéma…)" value={theme} onChange={(e) => setTheme(e.target.value)} />
          </div>
          <input placeholder="Description (optionnel)" value={desc} onChange={(e) => setDesc(e.target.value)} />
          <button className="btn" disabled={busy || !name.trim()} onClick={create}>{busy ? '…' : 'Créer'}</button>
        </div>
      )}
      {err && <p className="err">{err}</p>}
      {items === null && <p className="muted">Chargement…</p>}
      {items && items.length === 0 && !err && <p className="muted">Aucune communauté pour l’instant — créez la première.</p>}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))' }}>
        {(items || []).map((c) => (
          <div key={c.id} className="chan" style={{ textAlign: 'left', justifyItems: 'stretch' }}>
            <span className="ph"><Icon n="game" size={30} /></span>
            <b style={{ fontSize: 12.5, lineHeight: 1.25 }}>{c.name}</b>
            <small style={{ fontSize: 11, color: 'var(--mut)' }}>{c.theme || 'Général'} · {(c.membersCount || 0)} membre{(c.membersCount || 0) > 1 ? 's' : ''}</small>
            <span className="row" style={{ gap: 6 }}>
              <button className="btn ghost" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => openCm(c)}>Ouvrir</button>
              <button className={'btn ' + (c.joined ? 'ghost' : '')} style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => join(c)}>{c.joined ? 'Quitter' : 'Rejoindre'}</button>
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
