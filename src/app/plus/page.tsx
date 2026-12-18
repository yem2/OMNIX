'use client';
import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icons';
import { useRequireAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { E } from '@/lib/endpoints';
import { DEFAULT_PLANS, type OmnixPlan } from '@/lib/plans';
import { STREAMING_PROVIDERS } from '@/lib/streaming-providers';

const PLAN_LABELS: Record<string, string> = {
  challenger: 'Challenger', 'challenger-plus': 'Challenger Plus', 'challenger-ultra': 'Challenger Ultra',
};

export default function PlusPage() {
  const { user } = useRequireAuth();
  const [plans, setPlans] = useState<OmnixPlan[]>(DEFAULT_PLANS);
  const [query, setQuery] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  useEffect(() => {
    let alive = true;
    api<{ items?: OmnixPlan[] }>(E.publicPlans).then((r) => {
      if (alive && Array.isArray(r?.items) && r.items.length) setPlans(r.items.filter((p) => p.active));
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const providers = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('fr');
    return STREAMING_PROVIDERS.filter((provider) => {
      const matchesQuery = !q || `${provider.name} ${provider.category} ${provider.note}`.toLocaleLowerCase('fr').includes(q);
      const matchesPlan = planFilter === 'all' || provider.planIds.includes(planFilter);
      return matchesQuery && matchesPlan;
    });
  }, [query, planFilter]);
  if (!user) return null;
  return (
    <section className="plus-page" aria-labelledby="plus-title">
      <header className="plus-heading">
        <span className="plans-eyebrow"><Icon n="crown" size={16} /> OMNIX PLUS</span>
        <h1 id="plus-title">Offres et univers streaming</h1>
        <p>Comparez les formules et explorez les catalogues depuis un seul espace.</p>
      </header>

      <section className="plus-discovery" aria-labelledby="discovery-title">
        <div className="plus-section-heading">
          <div><span className="plans-eyebrow"><Icon n="search" size={15} /> DÉCOUVERTE</span><h2 id="discovery-title">Explorer les services</h2></div>
          <span className="provider-count">{providers.length} résultats</span>
        </div>
        <div className="provider-controls">
          <label className="provider-search"><span className="sr-only">Rechercher un service ou un catalogue</span><Icon n="search" size={17} /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher Netflix, anime, films…" /></label>
          <label className="provider-plan-filter"><span className="sr-only">Filtrer par formule</span><select value={planFilter} onChange={(e) => setPlanFilter(e.target.value)}><option value="all">Toutes les formules</option>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        </div>
        <div className="provider-grid">
          {providers.map((provider) => (
            <article className="provider-card" key={provider.id}>
              <div className="provider-card-top"><span className="provider-mark" aria-hidden="true">{provider.name.slice(0, 1)}</span><span className={`provider-status${provider.status === 'Catalogue OMNIX' ? ' local' : ''}`}>{provider.status}</span></div>
              <h3>{provider.name}</h3>
              <p>{provider.note}</p>
              <div className="provider-tags">{provider.planIds.map((id) => <span key={id}>{PLAN_LABELS[id] || id}</span>)}</div>
              {provider.href ? <a className="btn ghost provider-link" href={provider.href} target="_blank" rel="noopener noreferrer">Visiter le site officiel <span aria-hidden="true">↗</span></a> : <span className="provider-link provider-link-disabled">Catalogue soumis aux droits</span>}
            </article>
          ))}
          {!providers.length && <p className="provider-empty">Aucun service ne correspond à cette recherche.</p>}
        </div>
        <p className="plans-disclaimer">Fonctionnement de découverte, similaire à un guide de catalogues : OMNIX ne lit pas les flux protégés, ne collecte pas les identifiants des plateformes et ne remplace pas leurs abonnements. Les liens ouvrent les sites officiels dans un nouvel onglet. Partenariats, tarifs, droits et disponibilité au Cameroun ne sont pas confirmés.</p>
      </section>

      <section className="plus-offers" aria-labelledby="offers-title">
        <div className="plus-section-heading"><div><span className="plans-eyebrow"><Icon n="crown" size={15} /> FORMULES</span><h2 id="offers-title">Choisir une formule</h2></div></div>
        <div className="plans-grid">
          {plans.map((plan) => (
            <article className={`plan-card${plan.featured ? ' featured' : ''}`} key={plan.id}>
              {plan.featured && <span className="plan-ribbon">FORMULE POPULAIRE</span>}
              <h3>{plan.name}</h3>
              <p className="plan-summary">{plan.description}</p>
              <ul>{plan.services.map((service) => <li key={service}><span aria-hidden="true">✓</span>{service}</li>)}</ul>
              <div className="plan-price">{plan.priceLabel || 'Tarifs à venir'}</div>
              <p className="plan-footnote">Les tarifs et modalités seront affichés ici avant l’ouverture des souscriptions.</p>
              <button className="btn plan-disabled" type="button" disabled aria-disabled="true">Souscription bientôt disponible</button>
            </article>
          ))}
        </div>
      </section>
      <p className="plans-disclaimer">Les marques citées appartiennent à leurs propriétaires. Leur présence dans cet annuaire ne signifie pas qu’OMNIX détient des droits ou un accord commercial.</p>
    </section>
  );
}
