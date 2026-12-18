'use client';
import Icon from '@/components/Icons';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { E } from '@/lib/endpoints';
import { useRequireAuth } from '@/lib/auth';

type Game = { id: string; name: string; category: 'Enfants' | 'Aventure' | 'Action & stratégie'; age: string; description: string; icon: string; mode: 'memory' | 'mission' | 'adventure' | 'news' };
const GAMES: Game[] = [
  { id: 'memory', name: 'Mémo jungle', category: 'Enfants', age: 'Tout âge', description: 'Retrouve les paires d’animaux et entraîne ta mémoire.', icon: '🦁', mode: 'memory' },
  { id: 'adventure', name: 'La piste du Mont Cameroun', category: 'Aventure', age: 'Tout âge', description: 'Choisis ton chemin, trouve de l’eau et atteins le sommet.', icon: '🌋', mode: 'adventure' },
  { id: 'mission', name: 'Mission : zone sûre', category: 'Action & stratégie', age: '18+', description: 'Guide ton équipe jusqu’au point d’extraction sur une carte tactique. Combat abstrait, sans images violentes.', icon: '🧭', mode: 'mission' },
  { id: 'news-quiz', name: 'Le Défi de l’info', category: 'Aventure', age: 'Tout âge', description: 'Un quiz renouvelé avec les titres et les sources des actualités réelles disponibles sur OMNIX.', icon: '📰', mode: 'news' },
];
const EMOJIS = ['🐘', '🦒', '🦁', '🐒', '🦓', '🦜'];
const WALLS = new Set([6, 8, 11, 13, 17]);
type NewsQuizItem = { titre: string; source: string; rubrique?: string; publie?: string | null };
const startMemory = () => [...EMOJIS, ...EMOJIS].sort(() => Math.random() - 0.5).map((value, i) => ({ id: `${i}-${Math.random()}`, value, open: false, done: false }));

export default function Games() {
  const { user } = useRequireAuth();
  const [game, setGame] = useState<Game | null>(null);
  const [cards, setCards] = useState(startMemory);
  const [first, setFirst] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [mission, setMission] = useState(0);
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState('Le sentier est devant toi. Prends une gourde ou suis les traces vers la forêt.');
  const [filter, setFilter] = useState('Tout');
  const [quizItem, setQuizItem] = useState<NewsQuizItem | null>(null);
  const [quizChoices, setQuizChoices] = useState<string[]>([]);
  const [quizAnswer, setQuizAnswer] = useState('');
  const [quizError, setQuizError] = useState('');
  const [quizLoading, setQuizLoading] = useState(false);
  const shown = useMemo(() => filter === 'Tout' ? GAMES : GAMES.filter((g) => g.category === filter), [filter]);
  if (!user) return null;

  const play = (g: Game) => {
    if (g.age === '18+' && !window.confirm('Ce jeu est réservé aux personnes de 18 ans et plus. Confirmez-vous avoir 18 ans ou plus ?')) return;
    setGame(g); setCards(startMemory()); setFirst(null); setMoves(0); setMission(0); setStep(0);
    setMessage('Le sentier est devant toi. Prends une gourde ou suis les traces vers la forêt.');
  };
  const flip = (index: number) => {
    if (first === null) {
      setCards((old) => old.map((c, i) => i === index ? { ...c, open: true } : c)); setFirst(index); return;
    }
    if (index === first) return;
    const match = cards[first].value === cards[index].value;
    setCards((old) => old.map((c, i) => i === first || i === index ? { ...c, open: true, done: match } : c));
    setMoves((n) => n + 1); setFirst(null);
    if (!match) window.setTimeout(() => setCards((old) => old.map((c, i) => i === first || i === index ? { ...c, open: false } : c)), 850);
  };
  const move = (to: number) => {
    if (Math.abs(Math.floor(to / 5) - Math.floor(mission / 5)) + Math.abs(to % 5 - mission % 5) !== 1 || WALLS.has(to)) return;
    setMission(to);
  };
  const choose = (choice: number) => {
    const next = step + 1; setStep(next);
    if (next >= 3) setMessage(choice === 0 ? 'Tu as atteint le sommet ! Bravo, explorateur.' : 'L’équipe est arrivée au refuge. Mission accomplie !');
    else setMessage(choice === 0 ? 'Bonne décision. Tu avances sans te presser. Quelle est la suite ?' : 'Le chemin change : observe les repères et choisis avec prudence.');
  };
  const loadQuiz = async () => {
    setQuizLoading(true); setQuizError(''); setQuizAnswer('');
    try {
      const response = await api<any>(E.newsItems);
      const items: NewsQuizItem[] = (Array.isArray(response?.items) ? response.items : []).filter((x: any) => x?.titre && x?.source);
      if (!items.length) throw new Error('Aucune actualité récente n’est disponible pour le quiz.');
      const selected = items[Math.floor(Math.random() * items.length)];
      const sources = [...new Set(items.map((x) => x.source))];
      const choices = [selected.source, ...sources.filter((s) => s !== selected.source).sort(() => Math.random() - 0.5).slice(0, 3)].sort(() => Math.random() - 0.5);
      setQuizItem(selected); setQuizChoices(choices);
    } catch (e: any) { setQuizItem(null); setQuizChoices([]); setQuizError(e?.message || 'Impossible de charger les actualités.'); }
    finally { setQuizLoading(false); }
  };
  useEffect(() => { if (game?.mode === 'news') void loadQuiz(); }, [game?.id]);

  return <main className="games-page">
    <header className="games-header"><span className="games-kicker"><Icon n="game" size={16} /> ESPACE DE JEU OMNIX</span><h1>Jeux</h1><p>Des jeux intégrés à OMNIX : mémoire, aventure et stratégie, sur mobile comme sur ordinateur.</p></header>
    <div className="games-tabs">{['Tout', 'Enfants', 'Aventure', 'Action & stratégie'].map((x) => <button key={x} className={filter === x ? 'on' : ''} onClick={() => setFilter(x)}>{x}</button>)}</div>
    {!game ? <div className="games-grid">{shown.map((g) => <article className="games-card" key={g.id}>
      <div className="games-art" aria-hidden="true">{g.icon}</div><div className="games-card-body"><span className="games-tag">{g.category} · {g.age}</span><h2>{g.name}</h2><p>{g.description}</p><button className="btn" onClick={() => play(g)}>Jouer <Icon n="chevron" size={16} /></button></div>
    </article>)}</div> : <section className="games-stage">
      <div className="games-stage-head"><div><span className="games-tag">{game.category} · {game.age}</span><h2>{game.icon} {game.name}</h2></div><button className="btn ghost" onClick={() => setGame(null)}>← Tous les jeux</button></div>
      {game.mode === 'memory' && <><p className="muted">Coups : {moves} · Paires trouvées : {cards.filter((c) => c.done).length / 2} sur 6</p><div className="memory-grid">{cards.map((c, i) => <button key={c.id} className={`memory-card ${c.open || c.done ? 'revealed' : ''}`} onClick={() => !c.open && !c.done && flip(i)} aria-label={c.open || c.done ? c.value : 'Carte cachée'}>{c.open || c.done ? c.value : '✦'}</button>)}</div>{cards.every((c) => c.done) && <p className="games-success">Bravo ! Tu as trouvé toutes les paires en {moves} coups.</p>}<button className="btn ghost" onClick={() => { setCards(startMemory()); setFirst(null); setMoves(0); }}>Recommencer</button></>}
      {game.mode === 'mission' && <><p className="muted">Déplace le guide jusqu’au point d’extraction. Les cases sombres sont infranchissables.</p><div className="mission-grid">{Array.from({ length: 25 }, (_, i) => <button key={i} disabled={WALLS.has(i) || i === mission || i === 24} className={`mission-cell ${WALLS.has(i) ? 'wall' : ''} ${i === mission ? 'player' : ''} ${i === 24 ? 'goal' : ''}`} onClick={() => move(i)} aria-label={i === mission ? 'Votre équipe' : i === 24 ? 'Extraction' : WALLS.has(i) ? 'Obstacle' : `Case ${i + 1}`}>{i === mission ? '🧭' : i === 24 ? '🚩' : WALLS.has(i) ? '▪' : ''}</button>)}</div><div className="mission-controls"><button className="btn ghost" onClick={() => move(mission - 5)}>↑</button><button className="btn ghost" onClick={() => move(mission - 1)}>←</button><button className="btn ghost" onClick={() => move(mission + 1)}>→</button><button className="btn ghost" onClick={() => move(mission + 5)}>↓</button></div>{mission === 24 && <p className="games-success">Extraction réussie. Mission accomplie !</p>}<button className="btn ghost" onClick={() => setMission(0)}>Recommencer</button></>}
      {game.mode === 'adventure' && <div className="adventure-box"><div className="adventure-scene">{step === 0 ? '🌳 🥾 🌋' : step === 1 ? '💧 🪨 🌿' : step === 2 ? '🌫️ 🧗 ⛰️' : '🏆 🌄 🎉'}</div><p>{message}</p>{step < 3 && <div className="row"><button className="btn" onClick={() => choose(0)}>{step === 0 ? 'Remplir ma gourde' : 'Suivre le sentier balisé'}</button><button className="btn ghost" onClick={() => choose(1)}>{step === 0 ? 'Explorer la forêt' : 'Faire une pause au refuge'}</button></div>}<button className="btn ghost" onClick={() => { setStep(0); setMessage('Le sentier est devant toi. Prends une gourde ou suis les traces vers la forêt.'); }}>Recommencer</button></div>}
      {game.mode === 'news' && <div className="adventure-box">
        <p className="muted">Quiz fondé sur les actualités réelles d’OMNIX. La source reste affichée après ta réponse.</p>
        {quizLoading && <p className="muted">Chargement des nouvelles…</p>}
        {quizError && <div role="alert"><p className="err">{quizError}</p><button className="btn ghost" onClick={() => void loadQuiz()}>Réessayer</button></div>}
        {quizItem && <>
          <h3>{quizItem.titre}</h3>
          {quizItem.rubrique && <small className="muted">Rubrique : {quizItem.rubrique}</small>}
          <p>Quel média a publié ce titre ?</p>
          <div className="row" style={{ flexWrap: 'wrap' }}>{quizChoices.map((source) => <button key={source} className="btn ghost" disabled={!!quizAnswer} onClick={() => setQuizAnswer(source)}>{source}</button>)}</div>
          {quizAnswer && <p className={quizAnswer === quizItem.source ? 'games-success' : 'err'}>{quizAnswer === quizItem.source ? 'Bonne réponse !' : 'Pas tout à fait.'} Source : <b>{quizItem.source}</b>{quizItem.publie ? ` · ${new Date(quizItem.publie).toLocaleDateString('fr-FR')}` : ''}</p>}
          {quizAnswer && <button className="btn" onClick={() => void loadQuiz()}>Question suivante</button>}
        </>}
      </div>}
    </section>}
    <p className="games-note">Les jeux proposés ici sont des mini-jeux originaux jouables dans l’application, sans redirection ni téléchargement. Le contenu d’action reste non graphique.</p>
  </main>;
}
