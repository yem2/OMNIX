export type OmnixPlan = {
  id: string;
  name: string;
  featured: boolean;
  active: boolean;
  description: string;
  services: string[];
  priceLabel: string;
};

export const DEFAULT_PLANS: OmnixPlan[] = [
  {
    id: 'challenger', name: 'CHALLENGER', featured: false, active: true,
    description: 'Les indispensables du streaming et du cinéma.',
    services: ['Netflix (partenariat à confirmer)', 'Amazon Prime (disponibilité à confirmer)', 'Crunchyroll / ADN (à confirmer)', 'Films d’animation', 'Films'],
    priceLabel: 'Tarifs à venir',
  },
  {
    id: 'challenger-plus', name: 'CHALLENGER PLUS', featured: true, active: true,
    description: 'Plus de choix pour toute la famille.',
    services: ['Netflix (partenariat à confirmer)', 'Amazon Prime (disponibilité à confirmer)', 'Crunchyroll / ADN (à confirmer)', 'Films d’animation', 'Films', 'Contenus enfants', 'Apple TV+ (à confirmer)'],
    priceLabel: 'Tarifs à venir',
  },
  {
    id: 'challenger-ultra', name: 'CHALLENGER ULTRA', featured: false, active: true,
    description: 'La sélection la plus complète.',
    services: ['Netflix (partenariat à confirmer)', 'Amazon Prime (disponibilité à confirmer)', 'Crunchyroll / ADN (à confirmer)', 'Films d’animation', 'Films', 'Contenus enfants', 'Apple TV+ (à confirmer)', 'Disney+ (à confirmer)', 'HBO Max (à confirmer)', 'OCS / Paramount+ / Starz / Hulu (à confirmer)', 'Sélection adulte (droits et âge à confirmer)'],
    priceLabel: 'Tarifs à venir',
  },
];
