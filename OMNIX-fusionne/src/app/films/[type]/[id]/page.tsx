'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useRequireAuth } from '@/lib/auth';
import * as tmdb from '@/lib/tmdb';
import type { MediaType, Provider } from '@/lib/tmdb';

function ProviderRow({ label, list }: { label: string; list?: Provider[] }) {
  if (!list?.length) return null;
  return (
    <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
      <small style={{ width: '100%' }}>{label}</small>
      {list.map((p) => <img key={p.provider_id} src={tmdb.poster(p.logo_path, 'w342')!} alt={p.provider_name} title={p.provider_name} width={40} height={40} style={{ borderRadius: 8 }} />)}
    </div>
  );
}

export default function FilmDetail() {
  const { user } = useRequireAuth();
  const { type, id } = useParams<{ type: MediaType; id: string }>();
  const [item, setItem] = useState<Awaited<ReturnType<typeof tmdb.details>> | null>(null);
  const [providers, setProviders] = useState<Awaited<ReturnType<typeof tmdb.watchProviders>> | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!user) return;
    tmdb.details(type, Number(id)).then(setItem).catch((e) => setErr(e.message));
    tmdb.watchProviders(type, Number(id)).catch(() => null).then(setProviders);
  }, [user, type, id]);

  if (!user) return null;
  if (err) return <p className="err">{err}</p>;
  if (!item) return <p className="muted">Chargement…</p>;

  return (
    <>
      <div className="card">
        <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
          {tmdb.poster(item.poster_path) && <img src={tmdb.poster(item.poster_path)!} alt="" width={140} style={{ borderRadius: 12 }} />}
          <div>
            <h1 style={{ margin: 0 }}>{tmdb.title(item)} {tmdb.year(item) && <span className="muted">({tmdb.year(item)})</span>}</h1>
            <small className="muted">{item.genres?.map((g) => g.name).join(' · ')}</small>
            <p>⭐ {item.vote_average?.toFixed(1)} / 10{item.runtime ? ` · ${item.runtime} min` : ''}{item.number_of_seasons ? ` · ${item.number_of_seasons} saison(s)` : ''}</p>
          </div>
        </div>
        <p>{item.overview || 'Pas de synopsis disponible.'}</p>
      </div>
      <section className="card">
        <h2>Où regarder</h2>
        {!providers && <p className="muted">Aucune plateforme légale référencée pour votre région.</p>}
        {providers && (
          <>
            <ProviderRow label="Inclus avec un abonnement" list={providers.flatrate} />
            <ProviderRow label="Location" list={providers.rent} />
            <ProviderRow label="Achat" list={providers.buy} />
            <p><a href={providers.link} target="_blank" rel="noreferrer">Voir toutes les options sur TMDB →</a></p>
          </>
        )}
        <small className="muted">OMNIX ne diffuse pas de flux vidéo pour les films/séries — ces liens renvoient vers les plateformes officielles.</small>
      </section>
    </>
  );
}
