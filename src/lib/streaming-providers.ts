export type StreamingProvider = {
  id: string;
  name: string;
  category: 'Plateforme' | 'Anime' | 'Catalogue OMNIX';
  href?: string;
  status: 'À confirmer' | 'Catalogue OMNIX';
  planIds: string[];
  note: string;
};

// Annuaire de découverte uniquement : ce fichier ne contient aucun flux ni identifiant tiers.
// Les liens conduisent vers les services officiels, où chaque utilisateur doit gérer son compte.
export const STREAMING_PROVIDERS: StreamingProvider[] = [
  { id: 'netflix', name: 'Netflix', category: 'Plateforme', href: 'https://www.netflix.com/', status: 'À confirmer', planIds: ['challenger', 'challenger-plus', 'challenger-ultra'], note: 'Partenariat et disponibilité au Cameroun à confirmer.' },
  { id: 'prime-video', name: 'Amazon Prime Video', category: 'Plateforme', href: 'https://www.primevideo.com/', status: 'À confirmer', planIds: ['challenger', 'challenger-plus', 'challenger-ultra'], note: 'Offre et catalogue selon le pays ; partenariat à confirmer.' },
  { id: 'crunchyroll', name: 'Crunchyroll', category: 'Anime', href: 'https://www.crunchyroll.com/', status: 'À confirmer', planIds: ['challenger', 'challenger-plus', 'challenger-ultra'], note: 'Disponibilité, formule et droits de diffusion à confirmer.' },
  { id: 'adn', name: 'Animation Digital Network (ADN)', category: 'Anime', href: 'https://animationdigitalnetwork.com/', status: 'À confirmer', planIds: ['challenger', 'challenger-plus', 'challenger-ultra'], note: 'Disponibilité hors territoires desservis à confirmer.' },
  { id: 'apple-tv', name: 'Apple TV+', category: 'Plateforme', href: 'https://tv.apple.com/', status: 'À confirmer', planIds: ['challenger-plus', 'challenger-ultra'], note: 'Disponibilité et partenariat à confirmer.' },
  { id: 'disney-plus', name: 'Disney+', category: 'Plateforme', href: 'https://www.disneyplus.com/', status: 'À confirmer', planIds: ['challenger-ultra'], note: 'Disponibilité au Cameroun et partenariat à confirmer.' },
  { id: 'hbo-max', name: 'HBO Max', category: 'Plateforme', href: 'https://www.hbomax.com/', status: 'À confirmer', planIds: ['challenger-ultra'], note: 'Nom commercial, disponibilité régionale et partenariat à confirmer.' },
  { id: 'ocs', name: 'OCS', category: 'Plateforme', href: 'https://www.ocs.fr/', status: 'À confirmer', planIds: ['challenger-ultra'], note: 'Disponibilité régionale et droits à confirmer.' },
  { id: 'paramount-plus', name: 'Paramount+', category: 'Plateforme', href: 'https://www.paramountplus.com/', status: 'À confirmer', planIds: ['challenger-ultra'], note: 'Disponibilité régionale et droits à confirmer.' },
  { id: 'starz', name: 'STARZ', category: 'Plateforme', href: 'https://www.starz.com/', status: 'À confirmer', planIds: ['challenger-ultra'], note: 'Disponibilité régionale et droits à confirmer.' },
  { id: 'hulu', name: 'Hulu', category: 'Plateforme', href: 'https://www.hulu.com/', status: 'À confirmer', planIds: ['challenger-ultra'], note: 'Service principalement limité à certains territoires ; accès au Cameroun non confirmé.' },
  { id: 'films', name: 'Films & cinéma', category: 'Catalogue OMNIX', status: 'Catalogue OMNIX', planIds: ['challenger', 'challenger-plus', 'challenger-ultra'], note: 'La disponibilité dépend des licences et des titres inscrits au catalogue OMNIX.' },
  { id: 'animation', name: 'Films d’animation', category: 'Catalogue OMNIX', status: 'Catalogue OMNIX', planIds: ['challenger', 'challenger-plus', 'challenger-ultra'], note: 'Aucun titre n’est annoncé comme disponible sans licence vérifiée.' },
  { id: 'kids', name: 'Contenus enfants', category: 'Catalogue OMNIX', status: 'Catalogue OMNIX', planIds: ['challenger-plus', 'challenger-ultra'], note: 'Catalogue, classification d’âge et contrôles parentaux à définir.' },
];
