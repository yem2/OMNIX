'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icons';
import { useRequireAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { E } from '@/lib/endpoints';
import { DEFAULT_PLANS, type OmnixPlan } from '@/lib/plans';

const PLAN_IDS = new Set(DEFAULT_PLANS.map((plan) => plan.id));
const validPlans = (items: unknown): items is OmnixPlan[] => Array.isArray(items) && items.length === DEFAULT_PLANS.length && items.every((plan: any) => PLAN_IDS.has(plan?.id) && Array.isArray(plan?.benefits));

export default function PlusPage() {
  const { user } = useRequireAuth();
  const [plans, setPlans] = useState<OmnixPlan[]>(DEFAULT_PLANS);
  useEffect(() => {
    let alive = true;
    api<{ items?: unknown }>(E.publicPlans).then((response) => {
      if (alive && validPlans(response?.items)) setPlans(response.items.filter((plan) => plan.active));
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  if (!user) return null;

  return (
    <main className="plus-page" aria-labelledby="plus-title">
      <header className="plus-heading">
        <span className="plans-eyebrow"><Icon n="crown" size={16} /> OMNIX+</span>
        <h1 id="plus-title">Choisis ta formule</h1>
        <p>Trois modes d’engagement, avec les mêmes avantages prévus. Les prix et l’ouverture des paiements restent à confirmer.</p>
      </header>

      <section className="plus-offers" aria-label="Formules OMNIX Plus">
        <div className="plans-grid">
          {plans.map((plan) => (
            <article className={`plan-card${plan.featured ? ' featured' : ''}`} key={plan.id}>
              {plan.featured && <span className="plan-ribbon">ENGAGEMENT 12 MOIS</span>}
              <h2>{plan.name}</h2>
              <p className="plan-summary">{plan.description}</p>
              <p className="plus-duration">{plan.duration}</p>
              <div className="plan-price">{plan.priceLabel || 'Prix et devise à confirmer'}</div>
              <p className="plus-term"><b>Renouvellement :</b> {plan.renewal}</p>
              <p className="plus-term"><b>Résiliation :</b> {plan.cancellation}</p>
              <ul>{plan.benefits.map((benefit) => <li key={benefit}><span aria-hidden="true">✓</span>{benefit}</li>)}</ul>
              <button className="btn plan-disabled" type="button" disabled aria-disabled="true">Paiement non ouvert</button>
            </article>
          ))}
        </div>
        <p className="plans-disclaimer">Les montants présentés dans le document de cadrage sont indicatifs et ne sont pas des prix OMNIX confirmés. Aucune souscription, facturation ou activation premium n’est disponible à ce stade.</p>
      </section>

      <section className="plus-policy" aria-labelledby="plus-policy-title">
        <div className="plus-section-heading"><div><span className="plans-eyebrow"><Icon n="shield" size={15} /> CADRE PROPOSÉ</span><h2 id="plus-policy-title">Fonctionnement prévu</h2></div></div>
        <div className="plus-policy-grid">
          <article className="card"><h3>Après l’ouverture</h3><ul><li>Un seul abonnement actif par compte.</li><li>Choix ou changement de formule en libre-service ; règle de bascule et éventuel prorata à définir.</li><li>Statut et prochaine échéance visibles dans l’espace de gestion du compte.</li><li>Historique consultable des souscriptions, renouvellements et remboursements.</li></ul></article>
          <article className="card"><h3>Paiement et renouvellement</h3><ul><li>Paiement via un prestataire certifié PCI-DSS ; OMNIX ne stockera pas les données de carte.</li><li>Rappel avant échéance et relances après échec proposés, délais à valider avec le prestataire.</li><li>Confirmation et activation uniquement après validation serveur du paiement.</li><li>Accès premium vérifié côté serveur, jamais uniquement dans le navigateur.</li></ul></article>
          <article className="card"><h3>À confirmer avant lancement</h3><ul><li>Prix TTC, devise, pays et fiscalité.</li><li>Prestataire de paiement et modalités de changement de formule.</li><li>Délai et calcul des remboursements, y compris la formule à vie.</li><li>Partage entre appareils/profils et conditions légales locales.</li></ul></article>
        </div>
      </section>
      <p className="plans-disclaimer">Les avantages listés sont des objectifs de produit, pas une garantie de disponibilité actuelle. Les conditions de vente et mentions légales devront être affichées avant tout paiement.</p>
    </main>
  );
}
