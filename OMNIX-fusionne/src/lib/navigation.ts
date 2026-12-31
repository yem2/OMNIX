export type NavigationItem = { href: string; label: string; icon: string };
export type NavigationGroup = { label: string; items: NavigationItem[] };

/** Navigation d’OMNIX : accès TV/Films/Séries en premier, puis espace social, puis compte.
 *  Seuls l’ordre, les regroupements et les libellés changent : toutes les routes existent toujours. */
export const NAV_GROUPS: NavigationGroup[] = [
  {
    label: 'Regarder',
    items: [
      { href: '/', label: 'Accueil', icon: 'home' },
      { href: '/iptv', label: 'TV en direct', icon: 'tv' },
      { href: '/vod', label: 'Films & séries', icon: 'reel' },
      { href: '/films', label: 'Découverte (fiches, où regarder)', icon: 'reel' },
      { href: '/explore', label: 'Explorer', icon: 'compass' },
      { href: '/iptv/abonnement', label: 'Abonnements IPTV', icon: 'tv' },
      { href: '/news', label: 'Actualités', icon: 'news' },
      { href: '/games', label: 'Jeux', icon: 'game' },
    ],
  },
  {
    label: 'Ma bibliothèque',
    items: [
      { href: '/saved', label: 'Favoris (enregistrés et aimés)', icon: 'bookmark' },
      { href: '/files', label: 'Stockage personnel', icon: 'folder' },
      { href: '/reels', label: 'Reels', icon: 'reel' },
      { href: '/activity', label: 'Activité et visiteurs', icon: 'eye' },
    ],
  },
  {
    label: 'Communauté',
    items: [
      { href: '/messages', label: 'Messages', icon: 'chat' },
      { href: '/notifications', label: 'Notifications', icon: 'bell' },
      { href: '/communities', label: 'Communautés', icon: 'users' },
      { href: '/create', label: 'Créer une publication', icon: 'plus' },
      { href: '/market', label: 'Marketplace', icon: 'store' },
      { href: '/ai', label: 'OMNIX IA', icon: 'spark' },
      { href: '/profile/me', label: 'Mon profil', icon: 'user' },
    ],
  },
  {
    label: 'Compte & assistance',
    items: [
      { href: '/settings', label: 'Paramètres', icon: 'gear' },
      { href: '/plus', label: 'OMNIX Plus', icon: 'crown' },
      { href: '/certification', label: 'Certification', icon: 'crown' },
      { href: '/support', label: 'Support', icon: 'help' },
      { href: '/more', label: 'Menu complet', icon: 'menu' },
    ],
  },
];
