'use client';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icons';
import { BRAND } from '@/lib/brand';
import { api } from '@/lib/api';
import { E } from '@/lib/endpoints';

type Msg = { id: number; from: 'user' | 'ai'; text: string };

const SUGGESTIONS = [
  'Quelles chaînes sont disponibles ?',
  'Quels films y a-t-il en VOD ?',
  'Comment publier une vidéo ?',
  'Comment passer un appel ?',
  'Aide',
];

// Répondeur local (sans clé externe) : OMNIX AI présente le contenu OMNIX, pas Uniespace.
function reply(input: string): string {
  const q = input.toLowerCase();
  const has = (...w: string[]) => w.some((x) => q.includes(x));
  if (has('qui', 'es-tu', 'ton nom', 'présent', 'présente')) {
    return `Je suis ${BRAND.short} AI, l’assistant officiel de ${BRAND.name}. Je t’aide à naviguer dans OMNIX, publier, appeler tes proches et regarder la TV en direct. Pose-moi tes questions !`;
  }
  if (has('vidéo', 'video', 'reel', 'publier', 'post', 'publication', 'photo')) {
    return 'Pour publier : ouvre « Créer » (le + en haut à droite), choisis Publication, Reel ou Story, ajoute ton média et ton texte, puis publie. Les vidéos apparaissent directement dans le fil Accueil, comme sur Facebook.';
  }
  if (has('appel', 'call', 'audio', 'visio', 'vidéo', 'téléphon')) {
    return 'Dans une conversation Messages, appuie sur l’icône téléphone (audio) ou caméra (vidéo) en haut à droite pour lancer un appel. La connexion est établie via le serveur de signalisation OMNIX.';
  }
  if (has('tv', 'direct', 'live', 'chaîne', 'chaines', 'regarder')) {
    return 'Va sur « TV » dans le menu : tu y trouves les chaînes en direct (M3U/HLS). Le lecteur rafraîchit le flux automatiquement pour éviter les coupures.';
  }
  if (has('message', 'conversation', 'chat', 'discuter')) {
    return 'Ouvre « Messages », puis « Nouveau message », recherche un utilisateur et écris-lui. Tu peux ensuite lancer un appel audio ou vidéo depuis la conversation.';
  }
  if (has('thème', 'sombre', 'dark', 'clair', 'light', 'couleur')) {
    return 'Utilise l’icône soleil/lune dans l’en-tête pour basculer entre le thème clair et sombre. Ton choix est mémorisé.';
  }
  if (has('compte', 'profil', 'mot de passe', 'connexion', 'login', 'déconnect')) {
    return 'Ton profil se gère depuis « Mon profil » (icône en haut à droite) et les paramètres depuis « Menu › Paramètres ». Pour te déconnecter : Menu › Se déconnecter.';
  }
  if (has('aide', 'help', 'problem', 'bug', 'problème', 'merci', 'thanks')) {
    return 'Je suis là pour t’aider ! Dis-moi ce que tu veux faire sur OMNIX (publier, appeler, regarder la TV, gérer ton profil…) et je te guide.';
  }
  return `C’est noté. En tant qu’assistant ${BRAND.short}, je peux t’aider sur la publication, les appels, la TV en direct, les messages et ton profil. Que souhaites-tu faire sur OMNIX ?`;
}

export default function OmnixAI() {
  const [msgs, setMsgs] = useState<Msg[]>([
    { id: 0, from: 'ai', text: `Bonjour 👋 Je suis ${BRAND.short} AI, ton assistant sur ${BRAND.name}. Je connais le catalogue réel (chaînes TV, VOD, musique) : demande-moi par exemple « quelles chaînes sont disponibles ? » ou « quels films en VOD ? ».` },
  ]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  const ask = async (v: string): Promise<string> => {
    // L'agent public d'OMNIX (serveur) interroge le catalogue réel quand la
    // question le permet ; sinon repli sur le guide local instantané.
    try {
      const r = await api<any>(E.aiAsk, { method: 'POST', body: { message: v } });
      if (r && r.reply) return String(r.reply);
    } catch { /* mode hors-ligne / API indisponible : guide local */ }
    return reply(v);
  };

  const send = (value: string) => {
    const v = value.trim(); if (!v || busy) return;
    const uid = Date.now();
    setMsgs((m) => [...m, { id: uid, from: 'user', text: v }]);
    setText(''); setBusy(true);
    ask(v).then((ans) => {
      setMsgs((m) => [...m, { id: uid + 1, from: 'ai', text: ans }]);
      setBusy(false);
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100dvh - 120px)', maxWidth: 720, margin: '0 auto' }}>
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <span style={{ width: 44, height: 44, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'linear-gradient(135deg,#7c5cff,#22d3ee)', color: '#fff' }}><Icon n="spark" size={24} /></span>
        <div>
          <b style={{ fontSize: 18 }}>{BRAND.short} AI</b>
          <div className="muted" style={{ fontSize: 13 }}>Ton assistant OMNIX — toujours là pour t’aider</div>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, padding: 4 }}>
        {msgs.map((m) => (
          <div key={m.id} style={{ display: 'flex', justifyContent: m.from === 'user' ? 'flex-end' : 'flex-start' }}>
            <div style={{
              maxWidth: '82%', padding: '10px 14px', borderRadius: 16, lineHeight: 1.45,
              background: m.from === 'user' ? 'var(--a)' : 'var(--card)',
              color: m.from === 'user' ? '#fff' : 'var(--txt)',
              border: m.from === 'user' ? '1px solid var(--a)' : '1px solid var(--line)',
              whiteSpace: 'pre-wrap', wordBreak: 'break-word',
              borderBottomRightRadius: m.from === 'user' ? 4 : 16,
              borderBottomLeftRadius: m.from === 'user' ? 16 : 4,
            }}>{m.text}</div>
          </div>
        ))}
        {busy && <div className="muted" style={{ fontSize: 13, paddingLeft: 6 }}>{BRAND.short} AI réfléchit…</div>}
        <div ref={end} />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '10px 2px' }}>
        {SUGGESTIONS.map((s) => (
          <button key={s} className="chip" style={{ border: '1px solid var(--line)', background: 'var(--card)', color: 'var(--txt)', borderRadius: 999, cursor: 'pointer' }} onClick={() => send(s)}>{s}</button>
        ))}
      </div>

      <form className="ai-input" onSubmit={(e) => { e.preventDefault(); send(text); }} style={{ display: 'flex', gap: 8, padding: '10px 2px', position: 'sticky', bottom: 0, background: 'var(--bg)' }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Demande quelque chose à ${BRAND.short} AI…`} aria-label="Message" style={{ flex: 1, height: 44, borderRadius: 22, border: 0, padding: '0 16px', background: 'var(--field)' }} />
        <button type="submit" aria-label="Envoyer" disabled={!text.trim()} style={{ flex: 'none', width: 44, height: 44, borderRadius: '50%', border: 0, background: 'var(--grad)', color: '#fff', display: 'grid', placeItems: 'center' }}><Icon n="send" size={20} /></button>
      </form>
    </div>
  );
}
