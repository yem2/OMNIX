// OMNIX — catalogue de chaînes TV publiques par défaut (flux libres et gratuits,
// édités par leurs propres diffuseurs). Sert à amorcer la base `tv_channels` au
// premier démarrage pour que l'onglet « Chaînes OMNIX » ait des chaînes à lire
// immédiatement. Modifiable / supprimable dans /admin (section « Chaînes TV »).
export const DEFAULT_CHANNELS = [
  // --- Information internationale (français) ---
  { name: 'Euronews (FR)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/euronews-fr/25026/index.m3u8', logo: null, sort: 1 },
  { name: 'Africanews (FR)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/africanews-fr/25050/index.m3u8', logo: null, sort: 2 },
  { name: 'Africa 24', group: 'Info', playUrl: 'https://africa24.vedge.infomaniak.com/livecast/ik:africa24/manifest.m3u8', logo: null, sort: 3 },
  { name: 'France 24 (FR)', group: 'Info', playUrl: 'https://static.france24.com/live/F24_FR_LO_HLS/live_web.m3u8', logo: null, sort: 4 },
  { name: 'France 24 (EN)', group: 'Info', playUrl: 'https://static.france24.com/live/F24_EN_LO_HLS/live_web.m3u8', logo: null, sort: 5 },
  { name: 'France 24 (AR)', group: 'Info', playUrl: 'https://static.france24.com/live/F24_AR_HI_HLS/live_web.m3u8', logo: null, sort: 6 },
  { name: 'France 24 (ES)', group: 'Info', playUrl: 'https://static.france24.com/live/F24_ES_HI_HLS/live_web.m3u8', logo: null, sort: 7 },
  { name: 'Euronews (EN)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/euronews-en/25002/index.m3u8', logo: null, sort: 8 },
  // --- DW (Deutsche Welle) ---
  { name: 'DW English', group: 'Info', playUrl: 'https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8', logo: null, sort: 9 },
  { name: 'DW Deutsch', group: 'Info', playUrl: 'https://dwamdstream101.akamaized.net/hls/live/2015524/dwstream101/master.m3u8', logo: null, sort: 10 },
  { name: 'DW العربية', group: 'Info', playUrl: 'https://dwamdstream103.akamaized.net/hls/live/2015526/dwstream103/master.m3u8', logo: null, sort: 11 },
  { name: 'DW Español', group: 'Info', playUrl: 'https://dwamdstream104.akamaized.net/hls/live/2015530/dwstream104/index.m3u8', logo: null, sort: 12 },
  { name: 'DW Русский', group: 'Info', playUrl: 'https://dwamdstream110.akamaized.net/hls/live/2017971/dwstream110/index.m3u8', logo: null, sort: 13 },
  // --- Autres ---
  { name: 'CGTN (English)', group: 'Info', playUrl: 'https://news.cgtn.com/resource/live/english/cgtn-news.m3u8', logo: null, sort: 14 },
];
