'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';

type Turn = { role: 'user' | 'assistant'; content: string; id: number };
const starters = [
  'Combien de chaînes sont actives ?',
  'Teste France 24 et explique-moi le résultat.',
  'Désactive la chaîne « Exemple ».',
  'Annonce une maintenance demain à 22 h.',
];

export default function AdminAssistant() {
  const { user, loading } = useRequireAuth();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [turns, busy]);

  const send = async (text = draft) => {
    const content = text.trim();
    if (!content || busy) return;
    setDraft(''); setError(''); setBusy(true);
    const userTurn: Turn = { role: 'user', content, id: nextId.current++ };
    const prior = turns.slice(-12).map(({ role, content: c }) => ({ role, content: c }));
    setTurns((old) => [...old, userTurn]);
    try {
      const result = await api<{ ok?: boolean; output?: string }>(E.adminCmd, {
        method: 'POST', body: { message: content, history: prior },
      });
      setTurns((old) => [...old, {
        role: 'assistant',
        content: String(result?.output || 'Je n’ai pas reçu de réponse. Peux-tu reformuler ?'),
        id: nextId.current++,
      }]);
    } catch (e: any) {
      setError(e?.status === 403
        ? 'Accès réservé au compte super-admin. Vérifie la configuration ADMIN_USER_IDS du serveur.'
        : e?.status === 503
          ? 'L’assistant admin n’est pas configuré ou le service est indisponible. Réessaie plus tard.'
          : e?.message || 'Impossible de joindre l’assistant. Vérifie ta connexion et réessaie.');
      setDraft(content);
    } finally { setBusy(false); }
  };

  if (loading || !user) return <p className="muted">Chargement…</p>;

  return (
    <section style={{ maxWidth: 900, margin: '0 auto', minHeight: '70vh', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <header className="row" style={{ justifyContent: 'space-between' }}>
        <div><h1 style={{ marginBottom: 4 }}>Assistant OMNIX</h1><p className="muted" style={{ margin: 0 }}>Parle-lui normalement. Il peut répondre et effectuer les actions d’administration autorisées.</p></div>
        <Link href="/more" className="btn ghost">Retour</Link>
      </header>

      <div className="card" style={{ flex: 1, minHeight: 360, maxHeight: '62vh', overflowY: 'auto', padding: 18 }} role="log" aria-live="polite" aria-label="Conversation avec l’assistant OMNIX">
        {turns.length === 0 && <div style={{ maxWidth: 620, margin: '36px auto', textAlign: 'center' }}>
          <div aria-hidden="true" style={{ fontSize: 34, marginBottom: 8 }}>✦</div>
          <h2>Comment puis-je t’aider ?</h2>
          <p className="muted">Demande directement ce que tu veux faire. Pas besoin de connaître des commandes.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 20 }}>
            {starters.map((s) => <button key={s} type="button" className="btn ghost" onClick={() => send(s)} disabled={busy}>{s}</button>)}
          </div>
        </div>}
        <div style={{ display: 'grid', gap: 14 }}>
          {turns.map((t) => <div key={t.id} style={{ display: 'flex', justifyContent: t.role === 'user' ? 'flex-end' : 'flex-start' }}>
            <div style={{ maxWidth: 'min(85%, 680px)', padding: '12px 16px', borderRadius: 18, background: t.role === 'user' ? 'var(--accent, #6d28d9)' : 'var(--field, #f3f4f6)', color: t.role === 'user' ? '#fff' : 'inherit', overflowWrap: 'anywhere' }}>
              <small style={{ display: 'block', opacity: .72, marginBottom: 4 }}>{t.role === 'user' ? 'Vous' : 'Assistant OMNIX'}</small>
              <div style={{ whiteSpace: 'pre-wrap' }}>{t.content}</div>
            </div>
          </div>)}
          {busy && <p className="muted" aria-label="L’assistant réfléchit">L’assistant prépare sa réponse…</p>}
        </div>
        <div ref={endRef} />
      </div>

      {error && <p className="err" role="alert">{error}</p>}
      <form onSubmit={(e) => { e.preventDefault(); void send(); }} style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
        <label htmlFor="assistant-message" style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap', border: 0 }}>Écris ta demande à l’assistant</label>
        <textarea id="assistant-message" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={8000}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
          placeholder="Écris directement ce que tu veux faire… (Maj + Entrée pour une nouvelle ligne)" rows={2} disabled={busy}
          style={{ flex: 1, resize: 'vertical', minHeight: 54, maxHeight: 180 }} />
        <button className="btn" type="submit" disabled={busy || !draft.trim()}>{busy ? '…' : 'Envoyer'}</button>
      </form>
      <small className="muted">L’assistant ne peut agir que sur les outils d’administration autorisés. Vérifie les actions importantes avant de les valider.</small>
    </section>
  );
}
