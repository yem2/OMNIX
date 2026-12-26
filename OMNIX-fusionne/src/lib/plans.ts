export type OmnixPlanId = 'monthly' | 'annual' | 'lifetime';
export type BillingMode = 'monthly' | 'annual' | 'one-time';

export type OmnixPlan = {
  id: OmnixPlanId;
  name: string;
  featured: boolean;
  active: boolean;
  description: string;
  duration: string;
  billingMode: BillingMode;
  renewal: string;
  cancellation: string;
  benefits: string[];
  priceLabel: string;
};

const SHARED_BENEFITS = [
  'Contenu exclusif OMNIX+ (catalogue à définir)',
  'Qualité de lecture supérieure (prise en charge technique à confirmer)',
  'Lecture sans interruptions publicitaires (disponibilité à confirmer)',
];

/** Tarifs et mise en vente restent à confirmer ; aucun paiement n’est activé. */
export const DEFAULT_PLANS: OmnixPlan[] = [
  {
    id: 'monthly', name: 'Mensuelle', featured: false, active: true,
    description: 'Pour découvrir OMNIX+ avec un engagement court.',
    duration: '1 mois', billingMode: 'monthly', renewal: 'Renouvellement mensuel automatique à configurer.',
    cancellation: 'Résiliation prévue à tout moment, effective à la fin de la période payée.',
    benefits: [...SHARED_BENEFITS], priceLabel: 'Prix et devise à confirmer',
  },
  {
    id: 'annual', name: 'Annuelle', featured: true, active: true,
    description: 'Un engagement de 12 mois, pour les utilisateurs réguliers.',
    duration: '12 mois', billingMode: 'annual', renewal: 'Renouvellement annuel automatique à configurer.',
    cancellation: 'Résiliation prévue à tout moment, effective à la fin de la période payée.',
    benefits: [...SHARED_BENEFITS], priceLabel: 'Prix et devise à confirmer',
  },
  {
    id: 'lifetime', name: 'À vie', featured: false, active: true,
    description: 'Un paiement unique pour un accès sans renouvellement.',
    duration: 'Accès à vie', billingMode: 'one-time', renewal: 'Aucun renouvellement.',
    cancellation: 'Pas de résiliation d’abonnement ; remboursement selon une politique à définir.',
    benefits: [...SHARED_BENEFITS], priceLabel: 'Prix et devise à confirmer',
  },
];
