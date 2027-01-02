export type NavigationItem = { href: string; label: string; icon: string };
export type NavigationGroup = { label: string; items: NavigationItem[] };

/** Navigation complète d’OMNIX, organisée par intention plutôt que par module isolé. */
export const NAV_GROUPS: NavigationGroup[] = [
  {
    label: 'Réseau',
    items: [
      { href: '/', label: 'Accueil', icon: 'home' },
      { href: '/explore', label: 'Explorer', icon: 'compass' },
      { href: '/reels', label: 'Reels', icon: 'reel' },
      { href: '/messages', label: 'Messages', icon: 'chat' },
      { href: '/notifications', label: 'Notifications', icon: 'bell' },
      { href: '/saved', label: 'Enregistrés et aimés', icon: 'bookmark' },
      { href: '/activity', label: 'Activité et visiteurs', icon: 'eye' },
      { href: '/profile/me', label: 'Mon profil', icon: 'user' },
    ],
  },
  {
    // Tout ce qui est streaming/TV/IPTV/films/séries vit ici, sous une seule
    // bannière OMNIX Plus plutôt qu'éparpillé — le hub (/plus) donne accès
    // aux quatre modules en un coup d'œil.
    label: 'OMNIX Plus',
    items: [
      { href: '/plus', label: 'OMNIX Plus (accueil)', icon: 'crown' },
      { href: '/iptv', label: 'TV en direct', icon: 'tv' },
      { href: '/vod', label: 'Films & séries', icon: 'reel' },
      { href: '/films', label: 'Découverte (fiches, où regarder)', icon: 'reel' },
      { href: '/iptv/abonnement', label: 'Abonnements IPTV', icon: 'tv' },
    ],
  },
  {
    label: 'Divertissement',
    items: [
      { href: '/news', label: 'Actualités', icon: 'news' },
      { href: '/games', label: 'Jeux', icon: 'game' },
    ],
  },
  {
    label: 'Découvrir & créer',
    items: [
      { href: '/create', label: 'Créer une publication', icon: 'plus' },
      { href: '/market', label: 'Marketplace', icon: 'store' },
      { href: '/communities', label: 'Communautés', icon: 'users' },
      { href: '/files', label: 'Stockage personnel', icon: 'folder' },
      { href: '/ai', label: 'OMNIX IA', icon: 'spark' },
    ],
  },
  {
    label: 'Compte & assistance',
    items: [
      { href: '/certification', label: 'Certification', icon: 'crown' },
      { href: '/support', label: 'Support', icon: 'help' },
      { href: '/settings', label: 'Paramètres', icon: 'gear' },
      { href: '/more', label: 'Menu complet', icon: 'menu' },
    ],
  },
];
