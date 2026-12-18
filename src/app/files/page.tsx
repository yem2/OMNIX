'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icons';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';

type F = { id: string; name: string; mime: string; size: number; folder: string; createdAt?: string };
const MAX = 1.5 * 1024 * 1024;
const human = (n: number) => n < 1024 ? `${n} o` : n < 1048576 ? `${(n / 1024).toFixed(1)} Ko` : `${(n / 1048576).toFixed(2)} Mo`;

export default function Files() {
  const { user } = useRequireAuth();
  const [items, setItems] = useState<F[] | null>(null);
  const [quota, setQuota] = useState<{ used: number; limit: number } | null>(null);
  const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const [folder, setFolder] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    setErr('');
    api<any>(E.files).then((r) => { setItems(Array.isArray(r?.items) ? r.items : []); setQuota(r?.quota || null); })
      .catch((e: any) => { setItems([]); setErr('Stockage indisponible : ' + (e?.message || 'erreur')); });
  }, []);
  useEffect(() => { if (user) load(); }, [user, load]);

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    setErr(''); setOk('');
    if (f.size > MAX) return setErr(`« ${f.name} » dépasse 1,5 Mo (${human(f.size)}).`);
    setBusy(true);
    try {
      const dataUrl = await new Promise<string>((res, rej) => { const rd = new FileReader(); rd.onload = () => res(String(rd.result)); rd.onerror = () => rej(new Error('Lecture impossible')); rd.readAsDataURL(f); });
      await api(E.files, { method: 'POST', body: { name: f.name, mime: f.type || 'application/octet-stream', folder: folder.trim() || 'Général', dataUrl } });
      setOk(`« ${f.name} » enregistré.`); load();
    } catch (er: any) { setErr(er.message); }
    setBusy(false);
  };
  const download = async (f: F) => {
    try { const r = await api<any>(E.fileDownload(f.id)); if (r?.dataUrl) { const a = document.createElement('a'); a.href = r.dataUrl; a.download = f.name; a.click(); } }
    catch (e: any) { setErr(e.message); }
  };
  const remove = async (f: F) => {
    if (!window.confirm(`Supprimer « ${f.name} » ?`)) return;
    try { await api(E.file(f.id), { method: 'DELETE' }); load(); } catch (e: any) { setErr(e.message); }
  };

  if (!user) return null;
  const pct = quota && quota.limit ? Math.min(100, Math.round((quota.used / quota.limit) * 100)) : 0;
  return (
    <>
      <h1>Stockage personnel</h1>
      <p className="muted" style={{ fontSize: 13, marginTop: -4 }}>
        Vos fichiers privés (documents, images, audio) stockés dans votre compte OMNIX. 1,5 Mo par fichier, visibles par vous seul.
      </p>
      {quota && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><small className="muted" style={{ margin: 0 }}>Espace utilisé</small><small className="muted" style={{ margin: 0 }}>{human(quota.used)} / {human(quota.limit)}</small></div>
          <div style={{ height: 8, background: 'var(--field)', borderRadius: 6, overflow: 'hidden', marginTop: 6 }}><div style={{ width: pct + '%', height: '100%', background: 'var(--a)' }} /></div>
        </div>
      )}
      <div className="card" style={{ marginBottom: 12 }}>
        <div className="row">
          <input placeholder="Dossier (optionnel)" value={folder} onChange={(e) => setFolder(e.target.value)} />
          <button className="btn" disabled={busy} onClick={() => inputRef.current?.click()}><Icon n="folder" size={16} /> {busy ? 'Envoi…' : 'Ajouter un fichier'}</button>
          <input ref={inputRef} hidden type="file" onChange={upload} />
        </div>
        <small className="muted" style={{ display: 'block', marginTop: 6 }}>Taille maximale : 1,5 Mo par fichier (limite du corps de requête serverless Vercel).</small>
      </div>
      {ok && <p className="muted">{ok}</p>}
      {err && <p className="err">{err}</p>}
      {items === null && <p className="muted">Chargement…</p>}
      {items && items.length === 0 && !err && <p className="muted">Aucun fichier pour l’instant.</p>}
      <div style={{ display: 'grid', gap: 8 }}>
        {(items || []).map((f) => (
          <div key={f.id} className="card row" style={{ justifyContent: 'space-between', gap: 10 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <span className="mi"><Icon n="folder" size={18} /></span>
              <span style={{ minWidth: 0 }}><b style={{ fontSize: 13, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</b><small className="muted">{f.folder} · {human(f.size)}</small></span>
            </span>
            <span className="row" style={{ gap: 6, flex: '0 0 auto' }}>
              <button className="btn ghost" style={{ fontSize: 11, padding: '5px 9px' }} onClick={() => download(f)}>Télécharger</button>
              <button className="btn ghost" style={{ fontSize: 11, padding: '5px 9px' }} onClick={() => remove(f)}>Suppr.</button>
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
