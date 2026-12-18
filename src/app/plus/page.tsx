'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icons';
import { useRequireAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { E } from '@/lib/endpoints';
import { DEFAULT_PLANS, type OmnixPlan } from '@/lib/plans';

export default function PlusPage() {
  const { user } = useRequireAuth();
  const [plans, setPlans] = useState<OmnixPlan[]>(DEFAULT_PLANS);
  useEffect(() => {
    let alive = true;
    api<{ items?: OmnixPlan[] }>(E.publicPlans).then((r) => {
      if (alive && Array.isArray(r?.items) && r.items.length) setPlans(r.items.filter((p) => p.active));
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  if (!user) return null;
  return (
    <section className="plus-page" aria-labelledby="plus-title">
      <header className="plus-heading">
        <span className="plans-eyebrow"><Icon n="crown" size={16} /> OMNIX PLUS</span>
        <h1 id="plus-title">Nos formules</h1>
        <p>Comparez les contenus inclus et choisissez l’univers qui vous correspond.</p>
      </header>
      <div className="plans-grid">
        {plans.map((plan) => (
          <article className={`plan-card${plan.featured ? ' featured' : ''}`} key={plan.id}>
            {plan.featured && <span className="plan-ribbon">FORMULE POPULAIRE</span>}
            <h2>{plan.name}</h2>
            <p className="plan-summary">{plan.description}</p>
            <ul>{plan.services.map((service) => <li key={service}><span aria-hidden="true">✓</span>{service}</li>)}</ul>
            <div className="plan-price">{plan.priceLabel || 'Tarifs à venir'}</div>
            <p className="plan-footnote">Les tarifs et modalités seront affichés ici avant l’ouverture des souscriptions.</p>
            <button className="btn plan-disabled" type="button" disabled aria-disabled="true">Souscription bientôt disponible</button>
          </article>
        ))}
      </div>
      <p className="plans-disclaimer">Les services et marques cités appartiennent à leurs détenteurs respectifs. Les accès aux services tiers ne sont pas activés depuis cette page.</p>
    </section>
  );
}
