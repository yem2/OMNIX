'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import Avatar from '@/components/Avatar';
import { api, fullName, list } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import { prepareProfileImage } from '@/lib/image-upload';
import type { User } from '@/lib/types';
import { SUPPORTED, useI18n } from '@/lib/i18n';
import { currentPushState, enablePush, pushSupported, type PushState } from '@/lib/firebase';
import { useRealtimeStatus } from '@/lib/realtime';

function useMsg() {
  const [m, setM] = useState<{ ok: boolean; t: string } | null>(null);
  const run = async (fn: () => Promise<unknown>, ok = 'Enregistré ✅') => { try { await fn(); setM({ ok: true, t: ok }); } catch (e: any) { setM({ ok: false, t: e.message || 'Erreur' }); } };
  const el = m && <small className={m.ok ? '' : 'err'}>{m.t}</small>;
  return { run, el };
}

function Toggles({ title, path, items }: { title: string; path: string; items: [string, string][] }) {
  const [v, setV] = useState<Record<string, any>>({}); const [loaded, setLoaded] = useState(false); const [pending, setPending] = useState<string | null>(null); const { run, el } = useMsg();
  useEffect(() => { let active = true; api<any>(path).then((data) => { if (active) { const prefs = data?.preferences ?? data?.settings ?? data; setV(prefs && typeof prefs === 'object' && !Array.isArray(prefs) ? prefs : {}); } }).catch(() => { if (active) run(async () => { throw new Error('Impossible de charger ces préférences. Réessaie plus tard.'); }); }).finally(() => { if (active) setLoaded(true); }); return () => { active = false; }; }, [path]);
  const flip = async (k: string) => {
    if (pending || !loaded) return;
    const previous = !!v[k], next = !previous;
    setPending(k); setV((current) => ({ ...current, [k]: next }));
    try { await api(path, { method: 'PATCH', body: { [k]: next } }); }
    catch (error: any) { setV((current) => ({ ...current, [k]: previous })); run(async () => { throw error; }); }
    finally { setPending(null); }
  };
  return (
    <section className="card"><h2>{title}</h2>
      {!loaded && <small className="muted">Chargement des préférences…</small>}
      {items.map(([k, label]) => <label key={k} className="row sw"><span style={{ flex: 1 }}>{label}{pending === k && <small className="muted"> Enregistrement…</small>}</span><input type="checkbox" checked={!!v[k]} disabled={!loaded || !!pending} onChange={() => void flip(k)} /></label>)}
      <div role="status" aria-live="polite">{el}</div>
    </section>
  );
}

function Profile({ user, reload }: { user: User; reload: () => Promise<void> }) {
  const [f, setF] = useState({ firstName: user.firstName ?? '', lastName: user.lastName ?? '', bio: user.bio ?? '', city: user.city ?? '', country: user.country ?? '' });
  const { run, el } = useMsg();
  const up = (kind: 'avatar' | 'cover') => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
    run(async () => {
      if (file.size > 20 * 1024 * 1024) throw new Error('La photo d’origine ne doit pas dépasser 20 Mo.');
      const upload = await prepareProfileImage(file, kind);
      const fd = new FormData(); fd.append('file', upload, upload.name);
      await api(kind === 'avatar' ? E.avatar : E.cover, { body: fd });
      await reload();
    }, kind === 'avatar' ? 'Photo de profil mise à jour ✅' : 'Photo de couverture mise à jour ✅');
  };
  return (
    <section className="card"><h2>Profil</h2>
      <div className="row"><Avatar user={user} size={64} />
        <label className="btn ghost">Photo<input hidden type="file" accept="image/*" onChange={up('avatar')} /></label>
        <label className="btn ghost">Couverture<input hidden type="file" accept="image/*" onChange={up('cover')} /></label></div>
      {(['firstName', 'lastName', 'city', 'country'] as const).map((k) => <input key={k} placeholder={{ firstName: 'Prénom', lastName: 'Nom', city: 'Ville', country: 'Pays' }[k]} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />)}
      <textarea rows={3} placeholder="Bio" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />
      <button className="btn" onClick={() => run(async () => { await api(E.updateMe, { method: 'PATCH', body: f }); await reload(); })}>Enregistrer</button>{el}
    </section>
  );
}

function Security() {
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' }); const [em, setEm] = useState({ email: '', password: '' });
  const [totp, setTotp] = useState<{ enabled?: boolean; pending?: boolean }>({}); const [setup, setSetup] = useState<{ secret?: string; otpauthUrl?: string } | null>(null); const [code, setCode] = useState('');
  const a = useMsg(); const b = useMsg(); const c = useMsg();
  const load = useCallback(() => api<any>(E.totpStatus).then(setTotp).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  return (
    <section className="card"><h2>Sécurité</h2>
      <b>Mot de passe</b>
      <input type="password" autoComplete="current-password" placeholder="Mot de passe actuel" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
      <input type="password" autoComplete="new-password" placeholder="Nouveau mot de passe" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
      <button className="btn" onClick={() => a.run(async () => { await api(E.password, { method: 'PATCH', body: pw }); setPw({ currentPassword: '', newPassword: '' }); })}>Changer</button>{a.el}
      <b>E-mail</b>
      <input type="email" placeholder="Nouvel e-mail" value={em.email} onChange={(e) => setEm({ ...em, email: e.target.value })} />
      <input type="password" placeholder="Mot de passe" value={em.password} onChange={(e) => setEm({ ...em, password: e.target.value })} />
      <button className="btn" onClick={() => b.run(() => api(E.email, { method: 'PATCH', body: em }))}>Changer</button>{b.el}
      <b>Double authentification (TOTP) : {totp.enabled ? 'activée' : 'désactivée'}</b>
      {!totp.enabled && !setup && <button className="btn ghost" onClick={() => c.run(async () => setSetup(await api(E.totpSetup, { method: 'POST' })), 'Scanne ou saisis la clé')}>Activer</button>}
      {setup && <><p style={{ wordBreak: 'break-all' }}>Clé : <code>{setup.secret}</code></p>{setup.otpauthUrl && <a className="btn ghost" href={setup.otpauthUrl}>Ouvrir dans l’app d’authentification</a>}</>}
      {(setup || totp.enabled) && <input inputMode="numeric" placeholder="Code à 6 chiffres" value={code} onChange={(e) => setCode(e.target.value)} />}
      {setup && <button className="btn" onClick={() => c.run(async () => { await api(E.totpVerify, { body: { code } }); setSetup(null); setCode(''); load(); })}>Confirmer l’activation</button>}
      {totp.enabled && <button className="btn ghost" onClick={() => c.run(async () => { await api(E.totpDisable, { body: { code } }); setCode(''); load(); })}>Désactiver</button>}{c.el}
    </section>
  );
}

function Blocked() {
  const [l, setL] = useState<User[] | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(() => { setErr(''); return api<any>(E.blocked).then((r) => setL(list<User>(r))).catch((e: any) => { setL([]); setErr(e.message || 'Impossible de charger la liste des comptes bloqués.'); }); }, []);
  useEffect(() => { void load(); }, [load]);
  const unblock = async (u: User) => {
    setBusy(u.id); setErr('');
    try { await api(E.unblock(u.id), { method: 'DELETE' }); setL((current) => (current ?? []).filter((x) => x.id !== u.id)); }
    catch (e: any) { setErr(e.message || 'Le compte n’a pas pu être débloqué.'); }
    finally { setBusy(null); }
  };
  return (
    <section className="card"><h2>Comptes bloqués</h2>
      {l === null && <small className="muted">Chargement…</small>}
      {l?.length === 0 && !err && <small className="muted">Aucun compte bloqué.</small>}
      {err && <small className="err" role="status">{err} <button className="btn ghost" onClick={() => void load()}>Réessayer</button></small>}
      {l?.map((u) => <div key={u.id} className="row"><Avatar user={u} /><span style={{ flex: 1 }}>{fullName(u)}</span>
        <button className="btn ghost" disabled={!!busy} onClick={() => void unblock(u)}>{busy === u.id ? 'Déblocage…' : 'Débloquer'}</button></div>)}
    </section>
  );
}

function Data() {
  const [del, setDel] = useState<any>(null); const { run, el } = useMsg();
  const load = useCallback(() => api<any>(E.deletion).then(setDel).catch(() => setDel(null)), []);
  useEffect(() => { load(); }, [load]);
  const exp = () => run(async () => {
    const d = await api<any>(E.dataExport);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })); a.download = 'omnix-donnees.json'; a.click();
  }, 'Export téléchargé ✅');
  const pending = del && del.status && !/cancel|none/i.test(del.status);
  return (
    <section className="card"><h2>Mes données</h2>
      <button className="btn ghost" onClick={exp}>Exporter mes données</button>
      {pending
        ? <><p>Suppression programmée{del.deletionAt ? ` le ${new Date(del.deletionAt).toLocaleDateString('fr-FR')}` : ''}.</p><button className="btn" onClick={() => run(async () => { await api(E.deletion, { method: 'DELETE' }); load(); }, 'Suppression annulée ✅')}>Annuler la suppression</button></>
        : <button className="btn ghost" onClick={() => confirm('Demander la suppression de ton compte ?') && run(async () => { await api(E.deletion, { method: 'POST' }); load(); }, 'Demande envoyée')}>Supprimer mon compte</button>}
      {el}
    </section>
  );
}

function Accessibility() {
  const [contrast, setContrast] = useState(false); const [motion, setMotion] = useState(false); const [textScale, setTextScale] = useState('normal');
  useEffect(() => {
    try {
      const c = localStorage.getItem('omnix.a11y.contrast') === 'high';
      const m = localStorage.getItem('omnix.a11y.motion') === 'reduced';
      const s = localStorage.getItem('omnix.a11y.textScale') || 'normal';
      setContrast(c); setMotion(m); setTextScale(s);
      document.documentElement.dataset.contrast = c ? 'high' : 'normal';
      document.documentElement.dataset.motion = m ? 'reduced' : 'full';
      document.documentElement.dataset.textScale = s;
    } catch { /* Stockage local désactivé : les contrôles restent utilisables en mémoire. */ }
  }, []);
  const apply = (key: string, value: string) => {
    try { localStorage.setItem(`omnix.a11y.${key}`, value); } catch { /* préférence de session uniquement */ }
    document.documentElement.dataset[key] = value;
  };
  return <section className="card"><h2>Accessibilité et confort</h2>
    <label className="row sw"><span style={{ flex: 1 }}>Contraste renforcé</span><input type="checkbox" checked={contrast} onChange={(e) => { setContrast(e.target.checked); apply('contrast', e.target.checked ? 'high' : 'normal'); }} /></label>
    <label className="row sw"><span style={{ flex: 1 }}>Réduire les animations</span><input type="checkbox" checked={motion} onChange={(e) => { setMotion(e.target.checked); apply('motion', e.target.checked ? 'reduced' : 'full'); }} /></label>
    <label className="row"><span style={{ flex: 1 }}>Taille du texte</span><select aria-label="Taille du texte" value={textScale} onChange={(e) => { setTextScale(e.target.value); apply('textScale', e.target.value); }}><option value="normal">Normale</option><option value="large">Grande</option><option value="larger">Très grande</option></select></label>
    <small className="muted">Ces préférences sont enregistrées sur cet appareil.</small>
  </section>;
}

const LOCALE_LABEL: Record<string, string> = { fr: 'Français', en: 'English', es: 'Español', pt: 'Português', ar: 'العربية' };

function Language() {
  const { locale, setLocale } = useI18n();
  const status = useRealtimeStatus();
  return (
    <section className="card"><h2>Langue & temps réel</h2>
      <label className="row"><span style={{ flex: 1 }}>Langue de l'app</span>
        <select value={locale} onChange={(e) => setLocale(e.target.value as any)}>
          {SUPPORTED.map((l) => <option key={l} value={l}>{LOCALE_LABEL[l]}</option>)}
        </select>
      </label>
      <small className="muted">Connexion temps réel : {status === 'live' ? 'en direct 🟢' : status === 'connecting' ? 'connexion…' : 'hors ligne'}</small>
    </section>
  );
}

function Push() {
  const [state, setState] = useState<PushState>('unsupported');
  useEffect(() => { setState(currentPushState()); }, []);
  if (!pushSupported()) return null;
  return (
    <section className="card"><h2>Notifications push</h2>
      {state === 'enabled' ? <p className="muted">Activées ✅</p>
        : <button className="btn ghost" onClick={() => enablePush().then(setState)}>Activer les notifications push</button>}
      {state === 'denied' && <small className="err">Bloquées par le navigateur — à réactiver dans ses réglages.</small>}
    </section>
  );
}

export default function Settings() {
  const { user, reload } = useRequireAuth();
  if (!user) return <p className="muted">Chargement…</p>;
  return (
    <div className="settings-page">
      <div className="row settings-heading"><h1>Paramètres</h1><Link href="/profile/me" className="btn ghost">← Profil</Link></div>
      <Profile user={user} reload={reload} />
      <Security />
      <Toggles title="Confidentialité" path={E.privacy} items={[['showEmail', 'Afficher mon e-mail'], ['showPhone', 'Afficher mon téléphone'], ['showCity', 'Afficher ma ville'], ['showBirthYear', 'Afficher mon année de naissance'], ['showFollowers', 'Afficher mes abonnés'], ['showFollowing', 'Afficher mes abonnements'], ['showRelationship', 'Afficher ma situation amoureuse'], ['showWork', 'Afficher mon travail']]} />
      <Toggles title="Messages" path={E.messaging} items={[['showOnlineStatus', 'Statut en ligne'], ['readReceiptsEnabled', 'Accusés de lecture'], ['notifyMessages', 'Notifications de messages']]} />
      <Toggles title="Notifications" path={E.notifPrefs} items={[['notifyLikes', 'J’aime'], ['notifyComments', 'Commentaires'], ['notifyMentions', 'Mentions'], ['notifyReposts', 'Republications'], ['notifyTags', 'Identifications']]} />
      <Accessibility />
      <Language />
      <Push />
      <Blocked />
      <Data />
    </div>
  );
}
