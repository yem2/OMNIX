// OMNIX — catalogue de chaînes TV publiques par défaut (flux libres et gratuits,
// édités par leurs propres diffuseurs). Sert à amorcer la base `tv_channels` au
// premier démarrage pour que l'onglet « Chaînes OMNIX » ait des chaînes à lire
// immédiatement. Modifiable / supprimable dans /admin (section « Chaînes TV »).
export const DEFAULT_CHANNELS = [
  // --- Information internationale (français) ---
  { name: 'Euronews (FR)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/euronews-fr/25026/index.m3u8', logo: null, sort: 1 },
  { name: 'Africanews (FR)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/africanews-fr/25050/index.m3u8', logo: null, sort: 2 },
  { name: 'Africa 24', group: 'Info', playUrl: 'https://africa24.vedge.infomaniak.com/livecast/ik:africa24/manifest.m3u8', logo: null, sort: 3 },
  { name: 'France 24 (FR)', group: 'Info', playUrl: 'https://live.france24.com/hls/live/2037179/F24_FR_HI_HLS/master_2300.m3u8', logo: null, sort: 4 },
  { name: 'France 24 (EN)', group: 'Info', playUrl: 'https://live.france24.com/hls/live/2037218/F24_EN_HI_HLS/master_2300.m3u8', logo: null, sort: 5 },
  { name: 'France 24 (AR)', group: 'Info', playUrl: 'https://live.france24.com/hls/live/2037222/F24_AR_HI_HLS/master_2300.m3u8', logo: null, sort: 6 },
  { name: 'France 24 (ES)', group: 'Info', playUrl: 'https://live.france24.com/hls/live/2037220/F24_ES_HI_HLS/master_2300.m3u8', logo: null, sort: 7 },
  { name: 'Euronews (EN)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/euronews-en/25002/index.m3u8', logo: null, sort: 8 },
  // --- DW (Deutsche Welle) ---
  { name: 'DW English', group: 'Info', playUrl: 'https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8', logo: null, sort: 9 },
  { name: 'DW Deutsch', group: 'Info', playUrl: 'https://dwamdstream101.akamaized.net/hls/live/2015524/dwstream101/master.m3u8', logo: null, sort: 10 },
  { name: 'DW العربية', group: 'Info', playUrl: 'https://dwamdstream103.akamaized.net/hls/live/2015526/dwstream103/master.m3u8', logo: null, sort: 11 },
  { name: 'DW Español', group: 'Info', playUrl: 'https://dwamdstream104.akamaized.net/hls/live/2015530/dwstream104/index.m3u8', logo: null, sort: 12 },
  { name: 'DW Русский', group: 'Info', playUrl: 'https://dwamdstream110.akamaized.net/hls/live/2017971/dwstream110/index.m3u8', logo: null, sort: 13 },
  // --- Autres ---
  { name: 'Africa 24 English', group: 'Info', playUrl: 'https://edge20.vedge.infomaniak.com/livecast/ik:africa24english/manifest.m3u8', logo: null, sort: 14 },
  // --- Groupe Canal+ (chaînes gratuites de la TNT, flux en clair) ---
  { name: 'CNews', group: 'Info', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/cnews/live.livx/playlist.m3u8', logo: null, sort: 15 },
  { name: 'CStar', group: 'Divertissement', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/cstar/live.livx/playlist.m3u8', logo: null, sort: 16 },
];

// --- Migration du catalogue déjà semé -----------------------------------------
// Les URL des flux publics changent (ou meurent). Pour les bases déjà amorcées,
// on applique une fois par version les remplacements ci-dessous (clé
// `settings.catalog_version`). Incrémenter CATALOG_VERSION à chaque correction.
export const CATALOG_VERSION = 3;
export const CATALOG_URL_FIXES = [
  // France 24 : l'ancien master static.france24.com renvoyait vers un hôte Akamai mort.
  { from: 'https://static.france24.com/live/F24_FR_LO_HLS/live_web.m3u8', to: 'https://live.france24.com/hls/live/2037179/F24_FR_HI_HLS/master_2300.m3u8' },
  { from: 'https://static.france24.com/live/F24_EN_LO_HLS/live_web.m3u8', to: 'https://live.france24.com/hls/live/2037218/F24_EN_HI_HLS/master_2300.m3u8' },
  { from: 'https://static.france24.com/live/F24_AR_HI_HLS/live_web.m3u8', to: 'https://live.france24.com/hls/live/2037222/F24_AR_HI_HLS/master_2300.m3u8' },
  { from: 'https://static.france24.com/live/F24_ES_HI_HLS/live_web.m3u8', to: 'https://live.france24.com/hls/live/2037220/F24_ES_HI_HLS/master_2300.m3u8' },
];
// Chaînes à ajouter aux bases déjà semées (ids aléatoires, idempotent par playUrl).
export const CATALOG_URL_ADD = [
  { name: 'CNews', group: 'Info', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/cnews/live.livx/playlist.m3u8', logo: null, sort: 15 },
  { name: 'CStar', group: 'Divertissement', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/cstar/live.livx/playlist.m3u8', logo: null, sort: 16 },
];
// Flux morts à retirer des bases déjà semées.
export const CATALOG_URL_REMOVE = [
  'https://news.cgtn.com/resource/live/english/cgtn-news.m3u8', // live.cgtn.com ne répond plus
];
