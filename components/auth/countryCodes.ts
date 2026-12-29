export type CountryCode = {
  code: string;    // indicatif, ex. '+237'
  iso: string;     // ISO 3166-1 alpha-2
  name: string;
  flag: string;
  digits: number;  // longueur attendue du numéro local (hors indicatif)
};

// Cameroun en premier : c'est l'indicatif par défaut du formulaire.
export const COUNTRY_CODES: CountryCode[] = [
  { code: '+237', iso: 'CM', name: 'Cameroun', flag: '🇨🇲', digits: 9 },
  { code: '+225', iso: 'CI', name: "Côte d'Ivoire", flag: '🇨🇮', digits: 10 },
  { code: '+221', iso: 'SN', name: 'Sénégal', flag: '🇸🇳', digits: 9 },
  { code: '+229', iso: 'BJ', name: 'Bénin', flag: '🇧🇯', digits: 8 },
  { code: '+228', iso: 'TG', name: 'Togo', flag: '🇹🇬', digits: 8 },
  { code: '+226', iso: 'BF', name: 'Burkina Faso', flag: '🇧🇫', digits: 8 },
  { code: '+223', iso: 'ML', name: 'Mali', flag: '🇲🇱', digits: 8 },
  { code: '+227', iso: 'NE', name: 'Niger', flag: '🇳🇪', digits: 8 },
  { code: '+241', iso: 'GA', name: 'Gabon', flag: '🇬🇦', digits: 7 },
  { code: '+242', iso: 'CG', name: 'Congo-Brazzaville', flag: '🇨🇬', digits: 9 },
  { code: '+243', iso: 'CD', name: 'RD Congo', flag: '🇨🇩', digits: 9 },
  { code: '+33', iso: 'FR', name: 'France', flag: '🇫🇷', digits: 9 },
];

export const DEFAULT_COUNTRY = COUNTRY_CODES[0]; // Cameroun, +237
