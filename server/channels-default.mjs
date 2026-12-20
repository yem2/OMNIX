// OMNIX — catalogue de chaînes TV publiques par défaut (flux libres et gratuits,
// édités par leurs propres diffuseurs). Sert à amorcer la base `tv_channels` au
// premier démarrage pour que l'onglet « Chaînes OMNIX » ait des chaînes à lire
// immédiatement. Modifiable / supprimable dans /admin (section « Chaînes TV »).
//
// NOTE : les chaînes payantes (Canal+ Premium, Ciné+, Planète+, Discovery, National
// Geographic, Disney, Nickelodeon payant, SuperSport, NBA TV, Golf TV Africa…) ne sont
// PAS listées ici : elles nécessitent un abonnement et/ou un DRM, impossible à diffuser
// légalement en clair. Seuls des flux HLS publics/gratuits sont référencés.
export const DEFAULT_CHANNELS = [
  // --- Information internationale (français) ---
  { name: 'Euronews (FR)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/euronews-fr/25026/index.m3u8', logo: 'https://images-2.rakuten.tv/storage/global-live-channel/translation/artwork/bc84c3b7-6008-4ee3-8f6a-e4bb4365f082-width200-quality90.jpeg', sort: 1 },
  { name: 'Africanews (FR)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/africanews-fr/25050/index.m3u8', logo: 'https://i.imgur.com/5UxU4zc.png', sort: 2 },
  { name: 'Africa 24', group: 'Info', playUrl: 'https://africa24.vedge.infomaniak.com/livecast/ik:africa24/manifest.m3u8', logo: 'https://africa24tv.com/wp-content/uploads/2021/09/logo.png', sort: 3 },
  { name: 'France 24 (FR)', group: 'Info', playUrl: 'https://live.france24.com/hls/live/2037179/F24_FR_HI_HLS/master_2300.m3u8', logo: 'https://dtil.tmsimg.com/assets/s159111_ld_h15_aa.png?lock=720x540', sort: 4 },
  { name: 'France 24 (EN)', group: 'Info', playUrl: 'https://live.france24.com/hls/live/2037218/F24_EN_HI_HLS/master_2300.m3u8', logo: 'https://dtil.tmsimg.com/assets/s159111_ld_h15_aa.png?lock=720x540', sort: 5 },
  { name: 'France 24 (AR)', group: 'Info', playUrl: 'https://live.france24.com/hls/live/2037222/F24_AR_HI_HLS/master_2300.m3u8', logo: 'https://dtil.tmsimg.com/assets/s159111_ld_h15_aa.png?lock=720x540', sort: 6 },
  { name: 'France 24 (ES)', group: 'Info', playUrl: 'https://live.france24.com/hls/live/2037220/F24_ES_HI_HLS/master_2300.m3u8', logo: 'https://dtil.tmsimg.com/assets/s159111_ld_h15_aa.png?lock=720x540', sort: 7 },
  { name: 'Euronews (EN)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/euronews-en/25002/index.m3u8', logo: 'https://images-2.rakuten.tv/storage/global-live-channel/translation/artwork/bc84c3b7-6008-4ee3-8f6a-e4bb4365f082-width200-quality90.jpeg', sort: 8 },
  // --- DW (Deutsche Welle) ---
  { name: 'DW English', group: 'Info', playUrl: 'https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8', logo: 'https://i.imgur.com/MNKkgfa.png', sort: 9 },
  { name: 'DW Deutsch', group: 'Info', playUrl: 'https://dwamdstream101.akamaized.net/hls/live/2015524/dwstream101/master.m3u8', logo: 'https://i.imgur.com/MNKkgfa.png', sort: 10 },
  { name: 'DW العربية', group: 'Info', playUrl: 'https://dwamdstream103.akamaized.net/hls/live/2015526/dwstream103/master.m3u8', logo: 'https://i.imgur.com/MNKkgfa.png', sort: 11 },
  { name: 'DW Español', group: 'Info', playUrl: 'https://dwamdstream104.akamaized.net/hls/live/2015530/dwstream104/index.m3u8', logo: 'https://i.imgur.com/MNKkgfa.png', sort: 12 },
  { name: 'DW Русский', group: 'Info', playUrl: 'https://dwamdstream110.akamaized.net/hls/live/2017971/dwstream110/index.m3u8', logo: 'https://i.imgur.com/MNKkgfa.png', sort: 13 },
  // --- Autres ---
  { name: 'Africa 24 English', group: 'Info', playUrl: 'https://edge20.vedge.infomaniak.com/livecast/ik:africa24english/manifest.m3u8', logo: 'https://africa24tv.com/wp-content/uploads/2023/12/logo-Africa24TVEnglish.png', sort: 14 },
  // --- Groupe Canal+ (chaînes gratuites de la TNT, flux en clair) ---
  { name: 'CNews', group: 'Info', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/cnews/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/sSNhk2g.png', sort: 15 },
  { name: 'CStar', group: 'Divertissement', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/cstar/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/w4kAX1V.png', sort: 16 },

  // --- Info : langues Euronews, Al Jazeera, BBC, BFM, Franceinfo, LCI, LCP, Bloomberg ---
  { name: 'Euronews (DE)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/euronews-de/25027/index.m3u8', logo: 'https://images-2.rakuten.tv/storage/global-live-channel/translation/artwork/bc84c3b7-6008-4ee3-8f6a-e4bb4365f082-width200-quality90.jpeg', sort: 17 },
  { name: 'Euronews (ES)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/euronews-es/25053/index.m3u8', logo: 'https://images-2.rakuten.tv/storage/global-live-channel/translation/artwork/bc84c3b7-6008-4ee3-8f6a-e4bb4365f082-width200-quality90.jpeg', sort: 18 },
  { name: 'Euronews (IT)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/euronews-it/25085/index.m3u8', logo: 'https://images-2.rakuten.tv/storage/global-live-channel/translation/artwork/bc84c3b7-6008-4ee3-8f6a-e4bb4365f082-width200-quality90.jpeg', sort: 19 },
  { name: 'Euronews (PT)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/euronews-pt/25040/index.m3u8', logo: 'https://images-2.rakuten.tv/storage/global-live-channel/translation/artwork/bc84c3b7-6008-4ee3-8f6a-e4bb4365f082-width200-quality90.jpeg', sort: 20 },
  { name: 'Al Jazeera (AR)', group: 'Info', playUrl: 'https://live-hls-web-aja.getaj.net/AJA/index.m3u8', logo: 'https://dtil.tmsimg.com/assets/s159135_ld_h15_aa.png?lock=720x540', sort: 21 },
  { name: 'Al Jazeera (EN)', group: 'Info', playUrl: 'https://live-hls-apps-aje-fa.getaj.net/AJE/index.m3u8', logo: 'https://dtil.tmsimg.com/assets/s159135_ld_h15_aa.png?lock=720x540', sort: 22 },
  { name: 'BBC News', group: 'Info', playUrl: 'https://n-5-1.eu.cdn-redge.media/livehls/oeu/mt/live/bbc_news/live.livx/playlist.m3u8', logo: 'https://dtil.tmsimg.com/assets/s158142_ld_h15_aa.png?lock=720x540', sort: 23 },
  { name: 'Africanews (EN)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/africanews-en/25049/index.m3u8', logo: 'https://a.jsrdn.com/hls/22886/africanews/extras/1080_logo.png', sort: 24 },
  { name: 'BFM TV', group: 'Info', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/bfm_tv/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/YJCcczD.png', sort: 25 },
  { name: 'Franceinfo', group: 'Info', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/france_info/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/eITXz6A.png', sort: 26 },
  { name: 'LCI', group: 'Info', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/lci/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/DED8EXs.png', sort: 27 },
  { name: 'LCP', group: 'Info', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/lcp/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/k7UImOJ.png', sort: 28 },
  { name: 'Bloomberg TV Europe', group: 'Info', playUrl: 'https://www.bloomberg.com/media-manifest/streams/eu.m3u8', logo: 'https://i.imgur.com/OuogLHx.png', sort: 29 },
  { name: 'TV5Monde (FBS)', group: 'Info', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/tv5_monde_fbs/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/WmRbudc.png', sort: 30 },

  // --- TNT & divertissement (France) ---
  { name: 'TF1', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/tf1/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/QxHt9NC.png', sort: 31 },
  { name: 'France 2', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/france_2/live.livx/playlist.m3u8', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/53/France_2_2018.svg/960px-France_2_2018.svg.png', sort: 32 },
  { name: 'France 3', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/france_3/live.livx/playlist.m3u8', logo: 'https://upload.wikimedia.org/wikipedia/commons/2/2b/France_3_Alsace_-_Logo_2018.svg', sort: 33 },
  { name: 'France 4', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/france_4/live.livx/playlist.m3u8', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3b/France_4_2018.svg/960px-France_4_2018.svg.png', sort: 34 },
  { name: 'France 5', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/france_5/live.livx/playlist.m3u8', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/50/France_5_2018.svg/960px-France_5_2018.svg.png', sort: 35 },
  { name: 'M6', group: 'Divertissement', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/m6_fr/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/7GVp3fW.png', sort: 36 },
  { name: 'W9', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/w9_fr/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/reYeMuE.png', sort: 37 },
  { name: 'TMC', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/tmc_fr/live.livx/playlist.m3u8', logo: 'https://upload.wikimedia.org/wikipedia/en/thumb/5/54/TMC_logo.svg/960px-TMC_logo.svg.png', sort: 38 },
  { name: 'TFX', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/tfx/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/d91GcVf.png', sort: 39 },
  { name: '6ter', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/6ter_fr/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/2nd5Cox.png', sort: 40 },
  { name: 'T18', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/t18/live.livx/playlist.m3u8', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/99/Logo_de_la_chaine_T18.svg/500px-Logo_de_la_chaine_T18.svg.png', sort: 41 },
  { name: 'Arte', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/arte_fr/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/ecXMjNl.png', sort: 42 },
  { name: 'Paris Première', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/paris_premiere/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/ily4bEm.png', sort: 43 },
  { name: 'TV Breizh', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/tv_breizh/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/O8W4yhn.png', sort: 44 },
  { name: 'Comedy Central', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/comedy_central/live.livx/playlist.m3u8', logo: 'https://static.wikia.nocookie.net/logopedia/images/3/33/Comedy_Central_Austria_2018.svg', sort: 45 },
  { name: 'Crime District', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/crime_district/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/WQJ6Lbk.png', sort: 46 },

  // --- Cinéma & Séries ---
  { name: 'AB1', group: 'Cinéma & Séries', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/ab1/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/9C7UsOe.png', sort: 47 },
  { name: 'Action', group: 'Cinéma & Séries', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/action/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/Zv9VsVq.png', sort: 48 },
  { name: 'Série Club', group: 'Cinéma & Séries', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/serie_club/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/V8wRRg5.png', sort: 49 },
  { name: 'Teva', group: 'Cinéma & Séries', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/teva/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/kDW0hN5.png', sort: 50 },
  { name: 'NOVO19', group: 'Cinéma & Séries', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/novo_19/live.livx/playlist.m3u8', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b0/Logo_NOVO19_-_2025.svg/960px-Logo_NOVO19_-_2025.svg.png', sort: 51 },

  // --- Jeunesse ---
  { name: 'Gulli', group: 'Jeunesse', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/gulli/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/kqYssbW.png', sort: 52 },
  { name: 'Nickelodeon', group: 'Jeunesse', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/nickelodeon/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/BTIpMSl.png', sort: 53 },
  { name: 'Nickelodeon Junior', group: 'Jeunesse', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/nickelodeon_junior/live.livx/playlist.m3u8', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/99/Nickelodeon_Junior.png/960px-Nickelodeon_Junior.png', sort: 54 },
  { name: 'Mangas', group: 'Jeunesse', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/mangas/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/wmmEOza.png', sort: 55 },

  // --- Sport ---
  { name: 'Eurosport 1', group: 'Sport', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/eurosport_1/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/olQJgm7.png', sort: 56 },
  { name: 'Eurosport 2', group: 'Sport', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/eurosport_2/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/f56dHgR.png', sort: 57 },
  { name: "L'Équipe", group: 'Sport', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/l_equipe/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/t35zhM9.png', sort: 58 },
  { name: 'Automoto', group: 'Sport', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/automoto/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/ebf2uc7.png', sort: 59 },
  { name: 'Trace Sport Stars', group: 'Sport', playUrl: 'https://mumbai-edge.smartplaytv.in/TraceSport/index.m3u8', logo: 'https://i.imgur.com/FabFP5A.png', sort: 60 },
  { name: 'Africa 24 Sport', group: 'Sport', playUrl: 'https://africa24.vedge.infomaniak.com/livecast/ik:africa24sport/manifest.m3u8', logo: 'https://i0.wp.com/africa24tv.com/wp-content/uploads/2023/12/LOGO-AFRICASPORT-4-HD-sans-fond.png?fit=512%2C107&ssl=1', sort: 61 },

  // --- Documentaire & découverte ---
  { name: 'RMC Découverte', group: 'Documentaire', playUrl: 'https://d16zzycxcd0m0r.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-hixvx5kymecr9/RMC_Decouverte_FR.m3u8', logo: 'https://upload.wikimedia.org/wikipedia/fr/thumb/b/b3/RMC_D%C3%A9couverte_logo_2017.svg/960px-RMC_D%C3%A9couverte_logo_2017.svg.png', sort: 62 },
  { name: 'RMC Story', group: 'Documentaire', playUrl: 'https://d15aro46bnpfm8.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-fqkqiax1078up/RMC_Story_FR.m3u8', logo: 'https://upload.wikimedia.org/wikipedia/fr/thumb/4/43/Logo_RMC_Story_2025.png/960px-Logo_RMC_Story_2025.png', sort: 63 },
  { name: 'RMC Life', group: 'Documentaire', playUrl: 'https://d3dcdjv6dx07iz.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-eaaww2dyp3iih/RMC_Life_FR.m3u8', logo: 'https://img1.dc2.oqee.net/channel_pictures/3606/w512', sort: 64 },
  { name: 'Animaux', group: 'Documentaire', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/animaux/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/FM9FVAG.png', sort: 65 },
  { name: 'Histoire TV', group: 'Documentaire', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/histoire/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/hxuJXll.png', sort: 66 },
  { name: 'Ushuaïa TV', group: 'Documentaire', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/ushuaia/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/WjjlqbP.png', sort: 67 },
  { name: 'Science & Vie TV', group: 'Documentaire', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/science_et_vie/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/9ELsSMI.png', sort: 68 },
  { name: "Toute l'Histoire", group: 'Documentaire', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/toute_lhistoire/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/xRfyQYn.png', sort: 69 },
  { name: 'MyZen TV', group: 'Documentaire', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/myzen_tv/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/fIi8o0C.png', sort: 70 },
  { name: 'Chasse & Pêche', group: 'Documentaire', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/chasse_et_peche/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/ZIS2ZQ1.png', sort: 71 },

  // --- Musique ---
  { name: 'M6 Music', group: 'Musique', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/m6_music_hits/live.livx/playlist.m3u8', logo: 'https://static.wikia.nocookie.net/logopedia/images/6/68/M6music-95cde0867d.svg/revision/latest?cb=20200412210630', sort: 72 },
  { name: 'MTV (FR)', group: 'Musique', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/mtv/live.livx/playlist.m3u8', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/68/MTV_2021_%28brand_version%29.svg/960px-MTV_2021_%28brand_version%29.svg.png', sort: 73 },
  { name: 'MGG TV', group: 'Musique', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/mgg_tv/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/TFXXcIB.png', sort: 74 },
  { name: 'Mélody', group: 'Musique', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/melody/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/9GVyQ6x.png', sort: 75 },

  // --- Afrique & Cameroun ---
  { name: 'CRTV', group: 'Afrique', playUrl: 'https://10gb1.acangroup.org:1929/crtv/crtv_all/playlist.m3u8', logo: 'https://i.imgur.com/cQWNh3L.png', sort: 76 },
  { name: 'CRTV News', group: 'Afrique', playUrl: 'https://live1.acangroup.org:1929/publiclive/crtv_news/playlist.m3u8', logo: 'https://i.imgur.com/5CshVf9.png', sort: 77 },
  { name: 'CRTV Sports', group: 'Afrique', playUrl: 'https://live1.acangroup.org:1929/publiclive/crtv_sport/playlist.m3u8', logo: 'https://i.imgur.com/DiIei9F.png', sort: 78 },
  { name: 'CAM 10 TV', group: 'Afrique', playUrl: 'https://stream.it-innov.com/cam10tv/index.m3u8', logo: 'https://i.imgur.com/xspb9uY.png', sort: 79 },
  { name: 'Dream Channel', group: 'Afrique', playUrl: 'https://webtv.dreamtv.cm/memfs/e4f1dd84-8a47-4164-add4-d024efd9a1fa.m3u8', logo: 'https://i.ibb.co/2yCGTLP/download-65.jpg', sort: 80 },
  { name: 'Laura Dave Media TV', group: 'Afrique', playUrl: 'https://streaming.lauradavemedia.com/ldm/index.m3u8', logo: 'https://i.imgur.com/zzG1S2n.png', sort: 81 },
  { name: 'Allo Ciné', group: 'Afrique', playUrl: 'https://d1yl6bf4hrzbr0.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-5km3zs4zs9sp0/allo.m3u8', logo: 'https://raw.githubusercontent.com/songwenhui239/Songwenhui239/refs/heads/main/Allo%20Cine.jpeg', sort: 82 },
  { name: 'RTVC (Côte d\u2019Ivoire)', group: 'Afrique', playUrl: 'https://cdn140m.panaccess.com/HLS/RTVC/index.m3u8', logo: 'https://i.imgur.com/oXuSkHz.png', sort: 83 },
  { name: 'Ivoire Channel', group: 'Afrique', playUrl: 'https://video1.getstreamhosting.com:1936/8244/8244/playlist.m3u8', logo: 'https://i.imgur.com/gKbNqQv.png', sort: 84 },
  { name: '7 Info', group: 'Afrique', playUrl: 'https://stream.7info.net/live/7info/index.m3u8', logo: 'https://i.imgur.com/jcl1nNR.png', sort: 85 },
  { name: 'GMS TV (Sénégal)', group: 'Afrique', playUrl: 'https://acasmedia6.acangroup.org/gmstv/gmstv_output/playlist.m3u8', logo: 'https://i.imgur.com/Ue02CIH.png', sort: 86 },

  // --- Afrique anglophone (flux HLS publiés par les diffuseurs) ---
  { name: 'News Central (Nigeria)', group: 'Afrique', playUrl: 'https://wf.newscentral.ng:8443/hls/stream.m3u8', logo: 'https://i.imgur.com/qvCgI8N.png', sort: 87 },
  { name: 'Wazobia Max TV', group: 'Afrique', playUrl: 'https://wazobia.live:8333/channel/wmax.m3u8', logo: 'https://i.imgur.com/IeioxBp.png', sort: 88 },
  { name: 'TV3 (Ghana)', group: 'Afrique', playUrl: 'https://cdn.adesaplus.com/TV3/index.m3u8', logo: 'https://i.imgur.com/sCr0h4N.png', sort: 89 },
  { name: 'Adinkra TV', group: 'Afrique', playUrl: 'https://59d39900ebfb8.streamlock.net/adinkratvny/adinkratvny/playlist.m3u8', logo: 'https://i.imgur.com/uwuSXJ8.png', sort: 90 },
  { name: 'AP TV (Ghana)', group: 'Afrique', playUrl: 'https://59nyqg8elwap-hls-live.5centscdn.com/APTV/85c20905211659d143febd7c32592ee0.sdp/playlist.m3u8', logo: 'https://i.imgur.com/Oky18bX.png', sort: 91 },
  { name: 'K24 (Kenya)', group: 'Afrique', playUrl: 'https://livecdn.premiumfree.tv/afxpstr/K24Backup/index.m3u8', logo: 'https://i.imgur.com/SUjo6Bm.png', sort: 92 },
  { name: 'Akili Kids! (Kenya)', group: 'Jeunesse', playUrl: 'https://m6.livecdn.io/akilikids.co.ke/akilikids.smil/playlist.m3u8', logo: 'https://i.imgur.com/xFm2co6.png', sort: 93 },
  { name: 'Kameme TV (Kenya)', group: 'Afrique', playUrl: 'https://kamemetv.co.ke/hls/ktv.m3u8', logo: 'https://i.imgur.com/z0yttDX.png', sort: 94 },
  { name: 'WildEarth', group: 'Documentaire', playUrl: 'https://cdn-ue1-prod.tsv2.amagi.tv/linear/amg01290-wildearth-oando/playlist.m3u8', logo: 'https://i.imgur.com/Vhv5gjN.png', sort: 95 },
  { name: 'LN24 (Afrique du Sud)', group: 'Info', playUrl: 'https://cdnstack.internetmultimediaonline.org/ln24/ln24.stream/playlist.m3u8', logo: 'https://i.imgur.com/1EkZRwn.png', sort: 96 },
  { name: 'SABC News', group: 'Info', playUrl: 'https://sabconetanw.cdn.mangomolo.com/news/smil:news.stream.smil/master.m3u8', logo: 'https://i.imgur.com/liLta8j.png', sort: 97 },
  { name: 'Silverbird News 24', group: 'Info', playUrl: 'https://tc1-atunwadigital.streamguys1.com/silverbird/silverbirdtv/playlist.m3u8', logo: 'https://i.imgur.com/9jcV9oG.png', sort: 98 },
  { name: 'G-eye TV', group: 'Afrique', playUrl: 'https://online.geyetv.com/hls/stream.m3u8', logo: 'https://raw.githubusercontent.com/localcodetech/geyetv/main/public/images/geyetv.png', sort: 99 },
  { name: 'Faith Africa', group: 'Afrique', playUrl: 'https://faithnow-hls.secdn.net/faithnow-holland-channel/play/FaithAfrica.smil/playlist.m3u8', logo: 'https://i.imgur.com/yAZE7aU.png', sort: 100 },
  { name: 'PPP TV (Kenya)', group: 'Afrique', playUrl: 'https://video.pppfan.com/hls/master.m3u8', logo: 'https://i.imgur.com/m0Qdisc.png', sort: 101 },
  { name: 'BOK TV (Afrique du Sud)', group: 'Afrique', playUrl: 'https://livestream2.bokradio.co.za/hls/Bok5c.m3u8', logo: 'https://i.imgur.com/mcNjuuO.png', sort: 102 },
  { name: 'Homebase TV', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_022/Stream/playlist.m3u8', logo: 'https://i.imgur.com/MaLNfJG.png', sort: 103 },
  { name: 'Hope Channel Africa', group: 'Afrique', playUrl: 'https://jstre.am/live/jsl:i1onRBELcGV.m3u8', logo: 'https://i.imgur.com/SFacyYO.png', sort: 104 },
  { name: 'Superscreen TV (Nigeria)', group: 'Afrique', playUrl: 'https://video1.getstreamhosting.com:1936/8398/8398/playlist.m3u8', logo: 'https://i.imgur.com/uTNmSWE.png', sort: 105 },
  { name: 'Morning Cloud TV', group: 'Afrique', playUrl: 'https://livecdn.live247stream.com/mc/tv/playlist.m3u8', logo: 'https://i.imgur.com/Lxfd2ip.png', sort: 106 },

  // --- Info internationale (anglais, flux officiels) ---
  { name: 'TRT World', group: 'Info', playUrl: 'https://tv-trtworld.medya.trt.com.tr/master.m3u8', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/27/TRT_World.svg/960px-TRT_World.svg.png', sort: 107 },
  { name: 'CNA (Channel News Asia)', group: 'Info', playUrl: 'https://d2e1asnsl7br7b.cloudfront.net/7782e205e72f43aeb4a48ec97f66ebbe/index.m3u8', logo: 'https://codeit.al/wp-content/uploads/2020/08/cna.png', sort: 108 },

  // --- Vague 5 : chaînes publiques gratuites supplémentaires (iptv-org, flux éditeurs) ---
  { name: 'BFM2', group: 'Info', playUrl: 'https://d1ib1gsg71oarf.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-scp7wda722jph/BFM2_FR.m3u8', logo: 'https://alloforfait.fr/wp-content/uploads/2024/03/logo-bfm2-300x200.jpg', sort: 109 },
  { name: 'BFM Business', group: 'Info', playUrl: 'https://live-cdn-stream-euw1.bfmb.bct.nextradiotv.com/master.m3u8', logo: 'https://i.imgur.com/psqIHn4.png', sort: 110 },
  { name: 'BFM Lyon', group: 'Info', playUrl: 'https://live-cdn-bfmtvlyo-euw1.bfmtv.bct.nextradiotv.com/master.m3u8', logo: 'https://i.imgur.com/0uiiZRo.png', sort: 111 },
  { name: 'Brionnais TV', group: 'Info', playUrl: 'https://stream2.mandarine.media/brionnaistv/brionnaistv/playlist.m3u8', logo: 'https://i.imgur.com/y94bhqX.jpg', sort: 112 },
  { name: 'Cannes Lérins TV', group: 'Info', playUrl: 'https://vdo2.pro-fhi.net:3628/live/uppodsfqlive.m3u8', logo: 'https://i.imgur.com/atlgnum.png', sort: 113 },
  { name: 'DBM TV', group: 'Divertissement', playUrl: 'https://dbmtv.vedge.infomaniak.com/livecast/dbmtv/playlist.m3u8', logo: 'https://i.imgur.com/ab6p2SW.png', sort: 114 },
  { name: 'Evandis Gospel TV', group: 'Divertissement', playUrl: 'https://evandis.streamakaci.tv/str_evandis_evandis/str_evandis_multi/playlist.m3u8', logo: 'https://i.imgur.com/v8TiqhH.png', sort: 115 },
  { name: 'France 3 Cote d\'Azur', group: 'Info', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/france_3_nice/live.livx/playlist.m3u8', logo: 'https://upload.wikimedia.org/wikipedia/commons/7/75/France_3_Rh%C3%B4ne-Alpes_-_Logo_2018.svg', sort: 116 },
  { name: 'Francophonie24', group: 'Info', playUrl: 'https://5421175365ea3.streamlock.net/live/smil:switch.smil/playlist.m3u8', logo: 'https://i.imgur.com/uM1v1sd.png', sort: 117 },
  { name: 'Generations TV', group: 'Musique', playUrl: 'https://event.vedge.infomaniak.com/livecast/ik:generation-tv/manifest.m3u8', logo: 'https://i.imgur.com/NgBrDMe.png', sort: 118 },
  { name: 'ILTV', group: 'Info', playUrl: 'https://live.creacast.com/iltv/smil:iltv.smil/playlist.m3u8', logo: 'https://i.imgur.com/fVhrJHK.png', sort: 119 },
  { name: 'Le Figaro IDF', group: 'Info', playUrl: 'https://figarotv-live.freecaster.com/live/freecaster/figarotv.m3u8', logo: 'https://i.imgur.com/a8RuRUQ.png', sort: 120 },
  { name: 'Monte Carlo Digital Television', group: 'Divertissement', playUrl: 'https://fl718492-exthls-p1.flovp.com/fl718492/live/live.m3u8', logo: 'https://i.imgur.com/99h8F1y.jpeg', sort: 121 },
  { name: 'Puissance TV', group: 'Divertissement', playUrl: 'https://event.vedge.infomaniak.com/livecast/ik:puissancetelevision/manifest.m3u8', logo: 'https://pbs.twimg.com/profile_images/1274572654016675842/A6v8Qo_X_400x400.jpg', sort: 122 },
  { name: 'Sony One Blacklist', group: 'Divertissement', playUrl: 'https://06cb85ad6ccb4a6b97f561e62d16ad3f.mediatailor.us-west-2.amazonaws.com/v1/master/ba62fe743df0fe93366eba3a257d792884136c7f/LINEAR-822-FR-SONYONETHEBLACKLIST-LG_FR/playlist.m3u8', logo: 'https://i.imgur.com/uJC8rXr.png', sort: 123 },
  { name: 'Sony One Favoris', group: 'Divertissement', playUrl: 'https://49d735318d6b4c30a24a7997ea594e1b.mediatailor.us-west-2.amazonaws.com/v1/master/ba62fe743df0fe93366eba3a257d792884136c7f/LINEAR-820-FR-SONYONEFAVORIS-LG_FR/playlist.m3u8', logo: 'https://i.imgur.com/RO4AM4b.png', sort: 124 },
  { name: 'Sony One Hits Action', group: 'Divertissement', playUrl: 'https://5098a8b860504a3690fd2e7c0a18d68f.mediatailor.us-west-2.amazonaws.com/v1/master/ba62fe743df0fe93366eba3a257d792884136c7f/LINEAR-817-FR-SONYONEHITSACTION-LG_FR/playlist.m3u8', logo: 'https://i.imgur.com/pXsZEsR.png', sort: 125 },
  { name: 'Sony One Hits Comedie', group: 'Divertissement', playUrl: 'https://7aa9671895264ec9a384dfed1b992171.mediatailor.us-west-2.amazonaws.com/v1/master/ba62fe743df0fe93366eba3a257d792884136c7f/LINEAR-818-FR-SONYONEHITSCOMDIE-LG_FR/playlist.m3u8', logo: 'https://i.imgur.com/8sHuxxS.png', sort: 126 },
  { name: 'Tebeo TV', group: 'Info', playUrl: 'https://tebeo.streamakaci.tv/tebeo/tebeo-multi/playlist.m3u8', logo: 'https://i.imgur.com/WdZWBEd.png', sort: 127 },
  { name: 'TV3V', group: 'Info', playUrl: 'https://tv3v.live-kd.com/live/tv3v/livestream/index.m3u8', logo: 'https://i.ibb.co/X2yd0zL/logo-tv3v.jpg', sort: 128 },
  { name: 'TV5MONDE Chefs', group: 'Documentaire', playUrl: 'https://tvf-tv5ch.otteravision.com/tvf/tv5ch/tv5ch.m3u8', logo: 'https://psi.tv5monde.com/media/static/default/lives/tv5monde-chef.png', sort: 129 },
  { name: 'TV5Monde Info', group: 'Info', playUrl: 'https://tvf-tvfm.otteravision.com/tvf/tvfm/tvfm_720.m3u8', logo: 'https://i.imgur.com/AJx5Fy2.png', sort: 130 },
  { name: 'TV7 Colmar', group: 'Info', playUrl: 'https://tv7.live-kd.com/live/tv7/livestream/playlist.m3u8', logo: 'https://i.imgur.com/kSdGi43.png', sort: 131 },
  { name: 'TV78', group: 'Info', playUrl: 'https://streamtv.cdn.dvmr.fr/TV78/ngrp:tv78.stream_all/master.m3u8', logo: 'https://i.imgur.com/stzE1Ij.png', sort: 132 },
  { name: 'TV Alsace', group: 'Info', playUrl: 'https://tvs.kasumay.international/hls/radioalsace.m3u8', logo: 'https://academie.kasumay.international/ico/radioalsace.png', sort: 133 },
  { name: 'TV Mulhouse', group: 'Info', playUrl: 'https://tvs.kasumay.international/hls/radiomulhouse.m3u8', logo: 'https://academie.kasumay.international/ico/radiomulhouse.png', sort: 134 },
  { name: 'TVR (Bretagne)', group: 'Info', playUrl: 'https://streamtv.cdn.dvmr.fr/TVR/ngrp:tvr.stream_all/master.m3u8', logo: 'https://www.tvr.bzh/favicon-1024.png', sort: 135 },
  { name: 'Sud1ere', group: 'Info', playUrl: 'https://edge20.vedge.infomaniak.com/livecast/ik:33dm08/manifest.m3u8', logo: 'https://i.imgur.com/kBlGH1K.png', sort: 136 },
  { name: 'ACN TV', group: 'Afrique', playUrl: 'https://cdn.acnlive.net/LiveApp/streams/hold_the_line.m3u8', logo: 'https://i.imgur.com/aZyKsyN.png', sort: 137 },
  { name: 'Afrique54 TV', group: 'Afrique', playUrl: 'https://video1.getstreamhosting.com:1936/8318/8318/playlist.m3u8', logo: 'https://i.imgur.com/WIaRpiS.png', sort: 138 },
  { name: 'Afrique Media', group: 'Afrique', playUrl: 'https://cloud.odysee.live/content/fe06b3cdc9412e359368b2455b6ea5e93856e382/master.m3u8', logo: 'https://i.imgur.com/spQgX7X.png', sort: 139 },
  { name: 'For You TV', group: 'Afrique', playUrl: 'https://stream.az-multimedia.com:3325/live/foryoutvlive.m3u8', logo: 'https://i.imgur.com/1oMboXL.png', sort: 140 },
  { name: 'Kemet TV', group: 'Afrique', playUrl: 'https://kemettv.cm/memfs/4e7fb105-9f92-4e8d-a7cd-09923f17a577.m3u8', logo: 'https://i.imgur.com/NZ0YqOb.jpeg', sort: 141 },
  { name: 'TR24', group: 'Afrique', playUrl: 'https://stream.it-innov.com/tr24/index.m3u8', logo: 'https://i.ibb.co/fQrBY1M/tr24-telepack.jpg', sort: 142 },
  { name: 'Champion TV', group: 'Afrique', playUrl: 'https://stream.berosat.live/hls/champion-tv/champion-tv.m3u8', logo: 'https://i.imgur.com/WjHSrHN.png', sort: 143 },
  { name: 'Miracle TV+', group: 'Afrique', playUrl: 'https://strhlslb01.streamakaci.tv/str_mtv_mtv/str_mtv_multi/playlist.m3u8', logo: 'https://i.imgur.com/AQ60OYO.png', sort: 144 },
  { name: 'REFLET TV', group: 'Afrique', playUrl: 'https://edge-a3.evrideo.tv/8f37c9f0-fe22-44f4-b64a-76ad11730daf_1000026630_HLS/manifest.m3u8', logo: 'https://i.imgur.com/EauXR22.png', sort: 145 },
  { name: 'RTI 1', group: 'Afrique', playUrl: 'https://video1.getstreamhosting.com:1936/8336/8336/playlist.m3u8', logo: 'https://i.imgur.com/TybQZQS.png', sort: 146 },
  { name: 'Serie Max', group: 'Divertissement', playUrl: 'https://video1.getstreamhosting.com:1936/8330/8330/playlist.m3u8', logo: 'https://i.imgur.com/GaRQXHT.png', sort: 147 },
  { name: 'TV Al Bayane', group: 'Afrique', playUrl: 'https://api.albayane.ci/streams/tv/playlist.m3u8', logo: 'https://i.imgur.com/Xs9oEG8.png', sort: 148 },
  { name: 'GTV', group: 'Afrique', playUrl: 'https://g2qd3exjy7an-hls-live.5centscdn.com/gtvghana/ghanaweb.stream/playlist.m3u8', logo: 'https://i.imgur.com/5cFLWKO.png', sort: 149 },
  { name: 'OTV', group: 'Afrique', playUrl: 'https://5dcabf026b188.streamlock.net/OceansTV/livestream/playlist.m3u8', logo: 'https://pbs.twimg.com/profile_images/1034118312437919744/emeWo-ag_400x400.jpg', sort: 150 },
  { name: 'Inooro TV', group: 'Afrique', playUrl: 'https://live-onesignal.royalmedia.co.ke/live/T-MxRsFebq6zx7k2QFMbLw.m3u8', logo: 'https://i.imgur.com/5qFJtmo.png', sort: 151 },
  { name: 'Wazobia Max TV Port Harcourt', group: 'Afrique', playUrl: 'https://wazobia.live:8333/channel/wmaxph.m3u8', logo: 'https://rndcdn.dstv.com/dstvcms/2016/10/20/WazobiaMaz_new4-4logo_001_xlrg.png', sort: 152 },
  { name: 'LoveworldSAT', group: 'Afrique', playUrl: 'https://cdnstack.internetmultimediaonline.org/lwsat/lwsat.stream/index.m3u8', logo: 'https://i.imgur.com/Fg65XCS.png', sort: 153 },
  // --- Cameroun (v10) : flux HLS publics https vérifiés ---
  { name: 'CTV Afrique', group: 'Afrique', playUrl: 'https://stream.it-innov.com/ctv/index.m3u8', logo: '', sort: 331 },
  { name: 'Balafon TV', group: 'Afrique', playUrl: 'https://broadcasting-channels.com:9044/hls/test.m3u8', logo: '', sort: 332 },
  // --- Ajouts vérifiés (v10) : Bénin, Côte d’Ivoire, Sénégal, Togo, Cameroun ---
  { name: 'ORTB 1 (Bénin)', group: 'Afrique', playUrl: 'https://strhls.streamakaci.tv/ortb/ortb1-multi/playlist.m3u8', logo: '', sort: 333 },
  { name: 'Eden TV (Bénin)', group: 'Afrique', playUrl: 'https://rtmp.edentv.bj/hls/stream.m3u8', logo: '', sort: 334 },
  { name: 'Life TV (Côte d’Ivoire)', group: 'Afrique', playUrl: 'https://strhls.streamakaci.tv/str_lifetv_lifetv/str_lifetv_multi/playlist.m3u8', logo: '', sort: 335 },
  { name: 'NTV (Côte d’Ivoire)', group: 'Afrique', playUrl: 'https://strhlslb01.streamakaci.tv/str_ntv_ntv/str_ntv_ntv_multi/playlist.m3u8', logo: '', sort: 336 },
  { name: 'NCI (Côte d’Ivoire)', group: 'Afrique', playUrl: 'https://cdnapisec.kaltura.com/p/5571652/sp/557165200/playManifest/entryId/1_2gnrfyb6/format/applehttp/protocol/https/a.m3u8', logo: '', sort: 337 },
  { name: 'L’Intelligent TV (Côte d’Ivoire)', group: 'Afrique', playUrl: 'https://video1.getstreamhosting.com:1936/8074/8074/playlist.m3u8', logo: '', sort: 338 },
  { name: 'Novela Channel (Côte d’Ivoire)', group: 'Afrique', playUrl: 'https://video1.getstreamhosting.com:1936/8352/8352/playlist.m3u8', logo: '', sort: 339 },
  { name: 'A2i TV (Sénégal)', group: 'Afrique', playUrl: 'https://stream.sen-gt.com/A2itv/myStream/playlist.m3u8', logo: '', sort: 340 },
  { name: 'Asfiyahi TV (Sénégal)', group: 'Afrique', playUrl: 'https://acasmedia2.acangroup.org/asfiyahi/asfiyahi_output/playlist.m3u8', logo: '', sort: 341 },
  { name: 'RT JVA (Togo)', group: 'Afrique', playUrl: 'https://cdn140m.panaccess.com/HLS/RTVJA/index.m3u8', logo: '', sort: 342 },
  { name: 'Orthodoxa CMR TV (Cameroun)', group: 'Afrique', playUrl: 'https://video1.getstreamhosting.com:1936/8210/8210/playlist.m3u8', logo: '', sort: 343 },
  // --- Chaînes africaines ajoutées (v10) : flux HLS publics https vérifiés ---
  // AO
  { name: 'KK TV Angola', group: 'Afrique', playUrl: 'https://w1.manasat.com/ktv-angola/smil:ktv-angola.smil/playlist.m3u8', logo: 'https://i.imgur.com/jWOB0oU.png', sort: 154 },
  { name: 'Muzangala TV (Angola)', group: 'Afrique', playUrl: 'https://5cf4a2c2512a2.streamlock.net/tvmuzangala/tvmuzangala/playlist.m3u8', logo: 'https://i.imgur.com/fBeaJoS.png', sort: 155 },
  { name: 'TV Zimbo (Angola)', group: 'Afrique', playUrl: 'https://sgn-cdn-video.vods2africa.com/Tv-Zimbo/index.fmp4.m3u8', logo: 'https://i.imgur.com/SFD8CBh.png', sort: 156 },
  // BF
  { name: 'Canal 3 (Burkina Faso)', group: 'Afrique', playUrl: 'https://cs2.push2stream.com/CANAL3BENIN/playlist.m3u8', logo: 'https://i.imgur.com/WIrVAa2.png', sort: 157 },
  { name: 'Impact TV (Burkina Faso)', group: 'Afrique', playUrl: 'https://edge11.vedge.infomaniak.com/livecast/ik:impacttv-2/manifest.m3u8', logo: 'https://i.imgur.com/nynh5LY.png', sort: 158 },
  { name: 'RTB 3 (Burkina Faso)', group: 'Afrique', playUrl: 'https://edge13.vedge.infomaniak.com/livecast/ik:rtb3-1/manifest.m3u8', logo: 'https://i.imgur.com/OFZm8ic.png', sort: 159 },
  { name: 'Savane TV (Burkina Faso)', group: 'Afrique', playUrl: 'https://savane24.tv:5443/LiveApp/streams/Y4fyif69Q0ll6MeH2190896734859843.m3u8', logo: 'https://i.imgur.com/mv3S1Zc.png', sort: 160 },
  { name: 'Filinfo TV (Burkina Faso)', group: 'Afrique', playUrl: 'https://d3t1ss6x7vm1uz.cloudfront.net/hls/master.m3u8', logo: 'https://i.imgur.com/KG93Tvn.png', sort: 161 },
  // BI
  { name: 'RTNB Divertissement (Burundi)', group: 'Afrique', playUrl: 'https://tv2-stream.rtnb.bi/hls/master.m3u8', logo: 'https://i.imgur.com/vNCVLuO.png', sort: 162 },
  { name: 'RTNB TV (Burundi)', group: 'Afrique', playUrl: 'https://tv1-stream.rtnb.bi/hls/master.m3u8', logo: 'https://i.imgur.com/xfR5P9F.png', sort: 163 },
  { name: 'Buja TV (Burundi)', group: 'Afrique', playUrl: 'https://cfatunwadigital.streamguys1.com/brilatv/brilatv/playlist.m3u8', logo: 'https://i.imgur.com/uUTyqNO.png', sort: 164 },
  // BJ
  { name: 'Bénin Web TV', group: 'Afrique', playUrl: 'https://stream.beninwebtv.bj/2/live/stream.m3u8', logo: 'https://i.imgur.com/CYy4n0N.png', sort: 165 },
  { name: 'Digital Channel (Bénin)', group: 'Afrique', playUrl: 'https://stream.digitalchannel.bj/live/ds_64de185c18c9d786a760f01e0e592348.m3u8', logo: 'https://digitalchannel.bj/wp-content/uploads/2025/03/cropped-logo-192x192.png', sort: 166 },
  { name: 'HC2 TV (Bénin)', group: 'Afrique', playUrl: 'https://stream.hc2tv.bj/2/live/stream.m3u8', logo: 'https://i.imgur.com/CV38429.jpeg', sort: 167 },
  { name: 'ICONE TV (Bénin)', group: 'Afrique', playUrl: 'https://lecteur.iconetv.bj/hls/stream.m3u8', logo: 'https://i.imgur.com/Aws11wj.jpeg', sort: 168 },
  { name: 'KassouaTV (Bénin)', group: 'Afrique', playUrl: 'https://playtv4k.live/live/kassouatv/index.m3u8', logo: 'https://i.imgur.com/EfX3HNG.png', sort: 169 },
  { name: 'Le Nouveau Manager TV (Bénin)', group: 'Afrique', playUrl: 'https://lnmlive.com/live/lnmtv.m3u8', logo: 'https://i.imgur.com/pEoOtEf.jpeg', sort: 170 },
  { name: 'Speedline TV (Bénin)', group: 'Afrique', playUrl: 'https://cdn-us-east-prod-ingest-infra-dacast-com.akamaized.net/dbe59037-07a0-4f1c-82a2-7de94b4b62d2/index.m3u8', logo: 'https://i.imgur.com/1lXShsh.png', sort: 171 },
  { name: 'TVC Bénin', group: 'Afrique', playUrl: 'https://live.tvcbenin.com/direct/729c37a1d3319ee21991227b1f84c687.sdp/playlist.m3u8', logo: 'https://i.imgur.com/oUnEYl5.png', sort: 172 },
  { name: 'Daabaaru TV (Bénin)', group: 'Afrique', playUrl: 'https://tv.daabaaru.bj/hls/live.m3u8', logo: 'https://i.imgur.com/G4niWUp.png', sort: 173 },
  // CD
  { name: 'Espoir TV (RD Congo)', group: 'Afrique', playUrl: 'https://stream.berosat.live/hls/espoir-tv-stream/espoir-tv-stream.m3u8', logo: 'https://i.imgur.com/sBsAHqb.jpeg', sort: 174 },
  { name: 'EVI TV (RD Congo)', group: 'Afrique', playUrl: 'https://mistserver.evi-tv.com/hls/evi_tv_live/index.m3u8', logo: 'https://i.imgur.com/fBc9JSM.png', sort: 175 },
  { name: 'Lollywood HD (RD Congo)', group: 'Afrique', playUrl: 'https://stream.berosat.live/hls/lollywood-hd/lollywood-hd.m3u8', logo: 'https://i.imgur.com/fQhrsdr.png', sort: 176 },
  { name: 'RL PRO TV (RD Congo)', group: 'Afrique', playUrl: 'https://stream.berosat.live:19360/rlpro-tv/rlpro-tv.m3u8', logo: 'https://i.imgur.com/PIBtCEN.jpeg', sort: 177 },
  { name: 'RTNC (RD Congo)', group: 'Afrique', playUrl: 'https://kali.vdopanel.com:3850/live/masterlive.m3u8', logo: 'https://i.imgur.com/oVXO950.jpeg', sort: 178 },
  // CG
  { name: 'Beb TV (Congo)', group: 'Afrique', playUrl: 'https://live-hls-qunv.livepush.io/live_cdn/em8A-kbzIfHqu73/index.m3u8', logo: 'https://i.imgur.com/3XOk1lP.jpeg', sort: 179 },
  { name: 'DRTV International (Congo)', group: 'Afrique', playUrl: 'https://vps122407.serveur-vps.net/hls/drtv.m3u8', logo: 'https://i.imgur.com/rGbTvtZ.png', sort: 180 },
  { name: 'Esaie 45 Tele (Congo)', group: 'Afrique', playUrl: 'https://stream.berosat.live/hls/esaie45-tv/esaie45-tv.m3u8', logo: 'https://i.imgur.com/nc9QBnD.png', sort: 181 },
  { name: 'Ev-tele (Congo)', group: 'Afrique', playUrl: 'https://playtv4k.live/live/EVTELE/index.m3u8', logo: 'https://i.imgur.com/iBlXl2T.png', sort: 182 },
  // CI
  { name: 'Benie TV (Côte d’Ivoire)', group: 'Afrique', playUrl: 'https://tv.voozmedia.fun/benietv/index.m3u8', logo: 'https://i.imgur.com/7FXi05e.jpeg', sort: 183 },
  // CV
  { name: 'TV Cidade (Cap-Vert)', group: 'Afrique', playUrl: 'https://stmv1.srvif.com/tvcidade/tvcidade/playlist.m3u8', logo: 'https://i.imgur.com/gmSu21X.jpg', sort: 184 },
  // DZ
  { name: 'AL24 News (Algérie)', group: 'Afrique', playUrl: 'https://cdn.live.easybroadcast.io/abr_corp/66_al24_u4yga6h/corp/66_al24_u4yga6h_240p/chunks.m3u8', logo: 'https://i.imgur.com/vyVEXYL.png', sort: 185 },
  { name: 'El-Heddaf TV (Algérie)', group: 'Afrique', playUrl: 'https://live.elheddaftv.com:8081/elheddaftv/index.m3u8', logo: 'https://i.imgur.com/cDkIDIA.png', sort: 186 },
  { name: 'Canal Algérie', group: 'Afrique', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/canal_algerie/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/VEb631f.png', sort: 187 },
  // EG
  { name: 'Al Ghad TV (Égypte)', group: 'Afrique', playUrl: 'https://eazyvwqssi.erbvr.com/alghadtv/alghadtv.m3u8', logo: 'https://i.imgur.com/ga6NXb9.png', sort: 188 },
  { name: '9090 FM (Égypte)', group: 'Afrique', playUrl: 'https://9090video.mobtada.com/hls/stream.m3u8', logo: 'https://www.9090.fm/images/logo.png', sort: 189 },
  { name: 'Koogi TV (Égypte)', group: 'Afrique', playUrl: 'https://5d658d7e9f562.streamlock.net/koogi.tv/koogi.smil/playlist.m3u8', logo: 'https://i.imgur.com/zojMTP9.png', sort: 190 },
  { name: 'MBC 1 Egypt (Égypte)', group: 'Afrique', playUrl: 'https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mbc-1-na/eec141533c90dd34722c503a296dd0d8/index.m3u8', logo: 'https://i.imgur.com/CiA3plN.png', sort: 191 },
  { name: 'MBC Masr (Égypte)', group: 'Afrique', playUrl: 'https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mbc-masr/956eac069c78a35d47245db6cdbb1575/index.m3u8', logo: 'https://i.imgur.com/o2elx0u.png', sort: 192 },
  { name: 'MBC Masr 2 (Égypte)', group: 'Afrique', playUrl: 'https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mbc-masr-2/754931856515075b0aabf0e583495c68/index.m3u8', logo: 'https://i.imgur.com/KHo7Gtn.png', sort: 193 },
  { name: 'Mix Hollywood (Égypte)', group: 'Afrique', playUrl: 'https://ml-pull-hwc.myco.io/MixTV/hls/index.m3u8', logo: 'https://i.imgur.com/1ENdbZn.png', sort: 194 },
  { name: 'Watan TV (Égypte)', group: 'Afrique', playUrl: 'https://rp.tactivemedia.com/watantv_source/live/playlist.m3u8', logo: 'https://i.imgur.com/pZyKaUH.png', sort: 195 },
  { name: 'Alfath Sonnah TV (Égypte)', group: 'Afrique', playUrl: 'https://alfat7-q.com:5443/alsona/streams/096709129419176949609301.m3u8', logo: 'https://i.imgur.com/7VYJStp.png', sort: 196 },
  // ER
  { name: 'ERi-TV 1 (Érythrée)', group: 'Afrique', playUrl: 'https://jmc-live.ercdn.net/eritreatv/eritreatv.m3u8', logo: 'https://i.imgur.com/bTR0Huw.png', sort: 197 },
  // ET
  { name: 'Addis TV (Éthiopie)', group: 'Afrique', playUrl: 'https://rrsatrtmp.tulix.tv/addis1/addis1multi.smil/playlist.m3u8', logo: 'https://i.imgur.com/kqHWrZ9.png', sort: 198 },
  { name: 'EBS Cinema (Éthiopie)', group: 'Afrique', playUrl: 'https://rpn.bozztv.com/ebstv/ebscinema/index.m3u8', logo: 'https://i.imgur.com/fewPTFE.png', sort: 199 },
  { name: 'EBS HD (Éthiopie)', group: 'Afrique', playUrl: 'https://rpn.bozztv.com/ebstv/ebstv/index.m3u8', logo: 'https://i.imgur.com/zqbK2IB.png', sort: 200 },
  { name: 'EBS Musika (Éthiopie)', group: 'Afrique', playUrl: 'https://rpn.bozztv.com/ebstv/ebsmusika/index.m3u8', logo: 'https://i.imgur.com/lSpplhD.png', sort: 201 },
  { name: 'Mereja TV (Éthiopie)', group: 'Afrique', playUrl: 'https://g4wlkqp8l23a-hls-live.5centscdn.com/MerejaTV/955ad3298db330b5ee880c2c9e6f23a0.sdp/playlist.m3u8', logo: 'https://i.imgur.com/PaAacxF.png', sort: 202 },
  { name: 'Nesiha TV (Éthiopie)', group: 'Afrique', playUrl: 'https://stream.cisk.tech/nasihatv/index.m3u8', logo: 'https://i.imgur.com/rqEyzjE.png', sort: 203 },
  // GH
  { name: 'Hope Channel Ghana', group: 'Afrique', playUrl: 'https://videodelivery.net/dfbdca87f2a6291aa4fdc8fe3290769b/manifest/video.m3u8', logo: 'https://i.imgur.com/d1P9ekm.png', sort: 204 },
  { name: 'Lixdof TV (Ghana)', group: 'Afrique', playUrl: 'https://2nbyjq47d53k-hls-live.5centscdn.com/Lixdofmultimedia/f55247a8bae691deb0ae56982af2d6bf.sdp/playlist.m3u8', logo: 'https://raw.githubusercontent.com/songwenhui239/Songwenhui239/refs/heads/main/Lixdof%20TV.jpeg', sort: 205 },
  { name: 'MOGPA TV (Ghana)', group: 'Afrique', playUrl: 'https://bk7l2r2nyx53-hls-live.5centscdn.com/ablazetv/f7b44cfafd5c52223d5498196c8a2e7b.sdp/playlist.m3u8', logo: 'https://i.imgur.com/34PmVAq.png', sort: 206 },
  { name: 'MOGPA TV Plus (Ghana)', group: 'Afrique', playUrl: 'https://bk7l2r2nyx53-hls-live.5centscdn.com/mogpatvplus/2567a5ec9705eb7ac2c984033e06189d.sdp/playlist.m3u8', logo: 'https://i.imgur.com/0YLSM3R.png', sort: 207 },
  { name: 'Pent TV (Ghana)', group: 'Afrique', playUrl: 'https://playlist.dacast.com/live/a72117af-d78e-7ffe-7c12-1af6cd4a8483-live-42172a86-494b-a866-498f-dbaff4b5e3c0/master.m3u8', logo: 'https://i.imgur.com/Jw6d3dR.png', sort: 208 },
  { name: 'Resurrection TV (Ghana)', group: 'Afrique', playUrl: 'https://1681360479.rsc.cdn77.org/1681360479/index.m3u8', logo: 'https://i.imgur.com/IncyJW8.png', sort: 209 },
  { name: 'Amenuveve TV (Ghana)', group: 'Afrique', playUrl: 'https://sankofasoftcloudstream.site/live/amenuvevetv/index.m3u8', logo: 'https://i.imgur.com/dnnwFvd.png', sort: 210 },
  // GN
  { name: 'Afrik Info TV (Guinée)', group: 'Afrique', playUrl: 'https://kali.vdopanel.com:3119/hybrid/play.m3u8', logo: 'https://i.imgur.com/hz2LOD8.jpeg', sort: 211 },
  { name: 'Espace TV (Guinée)', group: 'Afrique', playUrl: 'https://edge11.vedge.infomaniak.com/livecast/ik:espacetv/manifest.m3u8', logo: 'https://i.imgur.com/R5tbzFI.png', sort: 212 },
  { name: 'Evasion TV (Guinée)', group: 'Afrique', playUrl: 'https://kali.vdopanel.com:3788/hybrid/play.m3u8', logo: 'https://i.imgur.com/TTWl2Iy.png', sort: 213 },
  { name: 'Kalac TV (Guinée)', group: 'Afrique', playUrl: 'https://edge13.vedge.infomaniak.com/livecast/ik:kalactv/chunklist_w280736538.m3u8', logo: 'https://i.imgur.com/FgKJiHZ.png', sort: 214 },
  { name: 'Kaback TV (Guinée)', group: 'Afrique', playUrl: 'https://broadlio.com/hls/tv/kaback-tv.m3u8', logo: 'https://i.imgur.com/oIe98p4.png', sort: 215 },
  { name: 'IBM Soul TV (Guinée)', group: 'Afrique', playUrl: 'https://playtv4k.live/live/ibmsoultv/index.m3u8', logo: 'https://i.imgur.com/k8QBM5W.png', sort: 216 },
  { name: 'GMD TV (Guinée)', group: 'Afrique', playUrl: 'https://srv1964792.hstgr.cloud/tv/index.m3u8', logo: 'https://i.imgur.com/RpBi6GM.png', sort: 217 },
  { name: 'Cavi TV (Guinée)', group: 'Afrique', playUrl: 'https://broadlio.com/hls/tv/cavi-tv.m3u8', logo: 'https://i.imgur.com/kwXzUwd.png', sort: 218 },
  { name: 'Guinee TV1 (Guinée)', group: 'Afrique', playUrl: 'https://playtv4k.live/live/gtv1/index.m3u8', logo: 'https://i.imgur.com/X1AUjHr.png', sort: 219 },
  // GQ
  { name: 'SolTV (Guinée équatoriale)', group: 'Afrique', playUrl: 'https://stream.solmediaeg.com/soltv/soltv.m3u8', logo: 'https://i.imgur.com/TJHk6Va.png', sort: 220 },
  { name: 'TVGE Internacional (Guinée équatoriale)', group: 'Afrique', playUrl: 'https://rpn.bozztv.com/ses/tvge/tvge.smil/playlist.m3u8', logo: 'https://i.imgur.com/nwaiGER.png', sort: 221 },
  // KE
  { name: 'Capuchin TV (Kenya)', group: 'Afrique', playUrl: 'https://goliveafrica.media:9998/live/64227f58b8413/index.m3u8', logo: 'https://i.imgur.com/VCDSjX7.png', sort: 222 },
  { name: 'Great Commission TV (Kenya)', group: 'Afrique', playUrl: 'https://stream-server9-jupiter.muxlive.com/hls/gctvghana/index.m3u8', logo: 'https://raw.githubusercontent.com/songwenhui239/Songwenhui239/refs/heads/main/Great%20Commission%20TV.jpeg', sort: 223 },
  { name: 'MOF TV (Kenya)', group: 'Afrique', playUrl: 'https://goliveafrica.media:9998/live/6425a6efa15c8/index.m3u8', logo: 'https://i.imgur.com/XVBNfaa.png', sort: 224 },
  // LY
  { name: 'Al Masar TV (Libye)', group: 'Afrique', playUrl: 'https://starmenajo.com/hls/almasar/index.m3u8', logo: 'https://play-lh.googleusercontent.com/FHPrsr391mPFqKfTq6ZdvWPZNVfsZeTAVQ8rjQF-NosnRdNipUy5xa43RWkiF4tGcQU', sort: 225 },
  { name: 'Tanasuh TV (Libye)', group: 'Afrique', playUrl: 'https://kilolink.pulsarstarsolutions.com/live/smil:tanasuhtv.smil/manifest.m3u8', logo: 'https://i.imgur.com/iBAhM2v.png', sort: 226 },
  // MA
  { name: '2M Monde +1 (Maroc)', group: 'Afrique', playUrl: 'https://d2qh3gh0k5vp3v.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-n6pess5lwbghr/2M_ES.m3u8', logo: 'https://i.imgur.com/MvpntzA.png', sort: 227 },
  { name: '2M Monde HD (Maroc)', group: 'Afrique', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/2m_monde/live.livx/playlist.m3u8', logo: 'https://i.imgur.com/MvpntzA.png', sort: 228 },
  { name: 'Chada TV (Maroc)', group: 'Afrique', playUrl: 'https://edge13.vedge.infomaniak.com/livecast/ik:chadatv/manifest.m3u8', logo: 'https://freebox.cdn.scw.iliad.fr/medium_Logo_chada_tv_2ee1412d38.png', sort: 229 },
  { name: 'Medi1TV Afrique (Maroc)', group: 'Afrique', playUrl: 'https://cdn.live.easybroadcast.io/abr_corp/83_medi1tv-afrique_tm7tu45/playlist.m3u8', logo: 'https://i.imgur.com/a20DHnj.png', sort: 230 },
  { name: 'Medi 1 TV Arabic (Maroc)', group: 'Afrique', playUrl: 'https://cdn.live.easybroadcast.io/abr_corp/83_medi1tv-arabic_g90v4ec/playlist.m3u8', logo: 'https://i.imgur.com/3YsZPY6.jpeg', sort: 231 },
  { name: 'Medi 1 TV Maghreb (Maroc)', group: 'Afrique', playUrl: 'https://cdn.live.easybroadcast.io/abr_corp/83_medi1tv-maghreb_jnbspmg/playlist.m3u8', logo: 'https://i.imgur.com/F5OFQsp.jpeg', sort: 232 },
  { name: 'StoryChannel TV (Maroc)', group: 'Afrique', playUrl: 'https://136044159.r.cdnsun.net/storychannel.m3u8', logo: 'https://i.imgur.com/ZBV6xph.png', sort: 233 },
  // ML
  { name: 'D3 TV (Mali)', group: 'Afrique', playUrl: 'https://lbgo.bozztv.com/ssh101/ssh101/d3tvnet/playlist.m3u8', logo: 'https://i.imgur.com/uFEIBtB.png', sort: 234 },
  { name: 'Meie TV (Mali)', group: 'Afrique', playUrl: 'https://meietv.eglisemeiemali.org/hls/meie.m3u8', logo: 'https://www.eglisemeiemali.org/wp-content/uploads/2024/01/logo-MEIE2023.png', sort: 235 },
  // MR
  { name: 'Sahara 24 (Mauritanie)', group: 'Afrique', playUrl: 'https://live.saharamedias.net:3317/live/shara24live.m3u8', logo: 'https://i.imgur.com/pnzWYwT.png', sort: 236 },
  // MW
  { name: 'Mpira TV (Malawi)', group: 'Afrique', playUrl: 'https://dm5q5evajzvnz.cloudfront.net/v1/manifest/3722c60a815c199d9c0ef36c5b73da68a62b09d1/pb-svz5xbnmxjdsz/93a2b497-526d-4838-8e13-a059766eecb5/0.m3u8', logo: 'https://i.imgur.com/n9RQLIM.jpg', sort: 237 },
  // MZ
  { name: 'MNTV (Mozambique)', group: 'Afrique', playUrl: 'https://www.khuwemultimedia.com/hls/mntv/mntv.m3u8', logo: 'https://mntv.co.mz/wp-content/uploads/2025/11/Prancheta-4_1-1.png', sort: 238 },
  { name: 'Reino Infantil (Mozambique)', group: 'Afrique', playUrl: 'https://www.khuwemultimedia.com/hls/reinoinfantiltv/reinoinfantiltv.m3u8', logo: 'https://i.imgur.com/oAygpDw.png', sort: 239 },
  { name: 'Televisao Academica (Mozambique)', group: 'Afrique', playUrl: 'https://stream-hls.castr-cdn.com/696393a1681ed8469d37aba8/live_9fb9b070eeea11f088034b4b9dd1fd84/index.m3u8', logo: 'https://i.imgur.com/YmxGoPW.png', sort: 240 },
  { name: 'TV Maná Moçambique (Mozambique)', group: 'Afrique', playUrl: 'https://w2.manasat.com/tvmana-mz/smil:tvmana-mz.smil/playlist.m3u8', logo: 'https://i.imgur.com/R5YrV5s.png', sort: 241 },
  { name: 'TV Vitória (Mozambique)', group: 'Afrique', playUrl: 'https://stmv1.srvif.com/tvvitoriamz/tvvitoriamz/playlist.m3u8', logo: 'https://i.imgur.com/HlWzzfj.png', sort: 242 },
  { name: 'TVM (Mozambique)', group: 'Afrique', playUrl: 'https://stream.tvm.co.mz/hls/tvm/playlist.m3u8', logo: 'https://i.imgur.com/Vqv7R3Y.png', sort: 243 },
  // NA
  { name: 'Tjil TV (Namibie)', group: 'Afrique', playUrl: 'https://hls-1zdhtxpm-livepush.akamaized.net/live_cdn/nsM12Xw0C1xXdJ/em0Wx71z-ec6EWJb/rewind-3600.m3u8', logo: 'https://i.imgur.com/iBbawJ0.png', sort: 244 },
  // NE
  { name: 'Tal TV (Niger)', group: 'Afrique', playUrl: 'https://mediaserver1.castpin.com/hls/taltv/index.m3u8', logo: 'https://i.imgur.com/KWMP0t1.png', sort: 245 },
  { name: 'Tele Sahel (Niger)', group: 'Afrique', playUrl: 'https://mediaserver1.castpin.com/hls/telesahel/index.m3u8', logo: 'https://i.imgur.com/vboq428.png', sort: 246 },
  // NG
  { name: 'ACNN (Nigeria)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_014/Stream/playlist.m3u8', logo: 'https://i.imgur.com/91JLpxr.png', sort: 247 },
  { name: 'AMusic Channel (Nigeria)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_021/Stream/playlist.m3u8', logo: 'https://i.imgur.com/06zuf64.png', sort: 248 },
  { name: 'Approval TV (Nigeria)', group: 'Afrique', playUrl: 'https://tv.bigicloud.com/hls/approvaltv/approvaltv.m3u8', logo: 'https://storage.approvaltv.com/2026/03/approvallogo.png', sort: 249 },
  { name: 'BCS StarCross TV (Nigeria)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_001/Stream/playlist.m3u8', logo: 'https://i.imgur.com/VKv1Y6p.png', sort: 250 },
  { name: 'Bride TV (Nigeria)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_013/Stream/playlist.m3u8', logo: 'https://i.imgur.com/snZMucg.png', sort: 251 },
  { name: 'Chosen TV English (Nigeria)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_024/Stream/playlist.m3u8', logo: '', sort: 252 },
  { name: 'cLoveworld TV (Nigeria)', group: 'Afrique', playUrl: 'https://live-hls-5rxy.livepush.io/live_cdn/em_LJ5aZjqp0LdiQ/index.m3u8', logo: 'https://i.imgur.com/MKKap2F.png', sort: 253 },
  { name: 'Coza TV (Nigeria)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_019/Stream/playlist.m3u8', logo: 'https://i.imgur.com/QVBdpuF.png', sort: 254 },
  { name: 'Flame TV (Nigeria)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_010/Stream/playlist.m3u8', logo: 'https://i.imgur.com/ORKcnzr.png', sort: 255 },
  { name: 'Fortis TV (Nigeria)', group: 'Afrique', playUrl: 'https://stream.fortistv.com/hls/fortis-news/index.m3u8', logo: 'https://i.imgur.com/HoO9Urd.jpg', sort: 256 },
  { name: 'HMTV (Nigeria)', group: 'Afrique', playUrl: 'https://customer-yzxu6n447dx2x45h.cloudflarestream.com/f255a1e5ef17a8277e15e5f409951e98/manifest/video.m3u8', logo: 'https://watchhmtv.com/hmtv_logo.svg', sort: 257 },
  { name: 'Itage TV (Nigeria)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_011/Stream/playlist.m3u8', logo: 'https://i.imgur.com/FP1aUPw.jpg', sort: 258 },
  { name: 'Kingsview TV (Nigeria)', group: 'Afrique', playUrl: 'https://j78dp6reyq5r-hls-live.5centscdn.com/4896_push_1963_001/00cb1f2e4ff89048f2e77e26940c00e6.sdp/playlist.m3u8', logo: 'https://i.imgur.com/py1XOXX.png', sort: 259 },
  { name: 'LN247 (Nigeria)', group: 'Afrique', playUrl: 'https://go5lmb6oyawb-hls-live.5centscdn.com/station/3dfd3752af3d7aec5c53992c2da3a316.sdp/playlist.m3u8', logo: 'https://i.imgur.com/s6PUehQ.jpg', sort: 260 },
  { name: 'LoveWorld Arabic (Nigeria)', group: 'Afrique', playUrl: 'https://go5lm6a6dawb-hls-live.5centscdn.com/lwarabic/53132d996b4263ec0d7b602292c46eaf.sdp/playlist.m3u8', logo: 'https://i.imgur.com/KYMjRjK.png', sort: 261 },
  { name: 'Master\'s TV (Nigeria)', group: 'Afrique', playUrl: 'https://mn-nl.mncdn.com/commectv_live/masterstv/index.m3u8', logo: '', sort: 262 },
  { name: 'New Vision TV (Nigeria)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_027/Stream/playlist.m3u8', logo: '', sort: 263 },
  { name: 'Phenomenal Life TV (Nigeria)', group: 'Afrique', playUrl: 'https://5be80bd118c27.streamlock.net:433/phenomenaltv/phenomenal/playlist.m3u8', logo: 'https://i.imgur.com/JHbhLuK.jpg', sort: 264 },
  { name: 'Qausain TV (Nigeria)', group: 'Afrique', playUrl: 'https://acasmedia3.acangroup.org/qausaintv/qausaintv_output/playlist.m3u8', logo: 'https://i.ibb.co/N70QyQ7/Qausain-TV-logo.png', sort: 265 },
  { name: 'Rapid TV (Nigeria)', group: 'Afrique', playUrl: 'https://stream-hls.castr-cdn.com/6a05a899db0ebd344a759542/live_9655bc604f8211f19e748901a3f596d0/index.m3u8', logo: 'https://i.imgur.com/FkMNcj1.jpeg', sort: 266 },
  { name: 'Rave TV (Nigeria)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_039/Stream/playlist.m3u8', logo: 'https://i.imgur.com/pXKQE0G.png', sort: 267 },
  { name: 'Salvation TV (Nigeria)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_017/Stream/playlist.m3u8', logo: 'https://i.imgur.com/Nb08dfK.png', sort: 268 },
  { name: 'Soundcity TV (Nigeria)', group: 'Afrique', playUrl: 'https://cs2.push2stream.com/SOUNDCITY/playlist.m3u8', logo: 'https://i.imgur.com/fKtPcT4.png', sort: 269 },
  { name: 'Sunna TV (Nigeria)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_015/Stream/playlist.m3u8', logo: 'https://i.imgur.com/K2Snk2T.png', sort: 270 },
  { name: 'Synagogue TV (Nigeria)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_038/Stream/playlist.m3u8', logo: 'https://i.imgur.com/MOaBr9M.png', sort: 271 },
  { name: 'Tele Regency TV (Nigeria)', group: 'Afrique', playUrl: 'https://streams.playtv.com.ng/Tele-Regency_TRTV/index.m3u8', logo: 'https://teleregency.tv/logo-white.png', sort: 272 },
  { name: 'TVC (Nigeria)', group: 'Afrique', playUrl: 'https://tvce.gridpapaservers.com/TVCSEPT/ngrp:myStream_all/playlist.m3u8', logo: 'https://i.imgur.com/ReV8R5S.png', sort: 273 },
  { name: 'UTV Africa (Nigeria)', group: 'Afrique', playUrl: 'https://oqgdro3xd4rm-hls-live.5centscdn.com/tfmediacastlivestreamUTV/8f263182c36c7e5c56a986bf770091e3.sdp/playlist.m3u8', logo: 'https://www.utvafrica.com/images/utv-logo.png', sort: 274 },
  { name: 'Waffi TV (Nigeria)', group: 'Afrique', playUrl: 'https://oqgdro3xd4rm-hls-live.5centscdn.com/waffiitvstreaminglivetfmediacast/e0885d428bea69e372309657f3bd895f.sdp/playlist.m3u8', logo: 'https://i.imgur.com/3uEuzVH.jpeg', sort: 275 },
  { name: 'Whole Word TV (Nigeria)', group: 'Afrique', playUrl: 'https://mn-nl.mncdn.com/wholewordtv/wholewordtv/index.m3u8', logo: 'https://i.imgur.com/71MRtuK.png', sort: 276 },
  { name: 'Yobe TV (Nigeria)', group: 'Afrique', playUrl: 'https://oqgdro3xd4rm-hls-live.5centscdn.com/tfmediacastlivestream24/60414fd886a863e5851f4559fb86e7f6.sdp/playlist.m3u8', logo: 'https://ytv.ng/images/yobe/ytv-logo.jpg', sort: 277 },
  { name: 'Ogun State TV (Nigeria)', group: 'Afrique', playUrl: 'https://hls-live-media-gc.cdn01.net/mpegts/232076_1278310/gNLf8P8wQsQG5Xo6J_cBuA/1796195571/media_mpegts_0.m3u8', logo: 'https://i.imgur.com/5Rmj1Pc.png', sort: 278 },
  { name: 'Don de Dieu TV (Nigeria)', group: 'Afrique', playUrl: 'https://live.aloreisdigilab.com/master.m3u8', logo: 'https://fan-club-cine.dondedieu.live/assets/logo-tsA66aHQ.jpg', sort: 279 },
  { name: 'Galaxy TV (Nigeria)', group: 'Afrique', playUrl: 'https://www.galaxytvonline.com/hls/flip/master.m3u8', logo: 'https://i.imgur.com/BV0JuyX.png', sort: 280 },
  // RW
  { name: 'BTN TV (Rwanda)', group: 'Afrique', playUrl: 'https://tv.btnrwanda.com:3973/live/btnv2live.m3u8', logo: 'https://i.imgur.com/WmaP8zP.png', sort: 281 },
  { name: 'Isibo TV (Rwanda)', group: 'Afrique', playUrl: 'https://5c46fa289c89f.streamlock.net/pub2live/myStream/playlist.m3u8', logo: 'https://i.imgur.com/bXhEeTC.png', sort: 282 },
  { name: 'TV1 (Rwanda)', group: 'Afrique', playUrl: 'https://live.tv1.rw/index.m3u8', logo: 'https://i.imgur.com/nQNOHJx.png', sort: 283 },
  { name: 'TV10 (Rwanda)', group: 'Afrique', playUrl: 'https://5c46fa289c89f.streamlock.net/pub1live/mystream/playlist.m3u8', logo: 'https://i.imgur.com/DeaWC1N.png', sort: 284 },
  // SD
  { name: 'Dabanga TV (Soudan)', group: 'Afrique', playUrl: 'https://hls.dabangasudan.org/hls/stream.m3u8', logo: 'https://i.imgur.com/BH1N6TA.png', sort: 285 },
  // SL
  { name: 'Mercy TV (Sierra Leone)', group: 'Afrique', playUrl: 'https://cdn-cloudfront.eu-central-1.prod.ingest.aws-infra.dacast.com/live/bff8bd53-ee89-2c76-6a51-95a0003f7d96/master.m3u8', logo: 'https://i.imgur.com/YPAM74x.jpeg', sort: 286 },
  // SN
  { name: 'Louga TV (Sénégal)', group: 'Afrique', playUrl: 'https://stream.sen-gt.com/Mbacke/myStream/playlist.m3u8', logo: 'https://i.ibb.co/xXZ5kFy/unnamed.jpg', sort: 287 },
  { name: 'TeleMusik Senegal (Sénégal)', group: 'Afrique', playUrl: 'https://58c04fb1d143f.streamlock.net/rezopropartner_1_live/rezopropartner_1_live/playlist.m3u8', logo: 'https://i.imgur.com/dPAPLsd.png', sort: 288 },
  { name: 'Ahlou Sunnah TV (Sénégal)', group: 'Afrique', playUrl: 'https://tv.sunnahmediagroupe.com/index.m3u8', logo: 'https://sunnahmediagroupe.com/logo.webp', sort: 289 },
  // SO
  { name: 'Arlaadi TV (Somalie)', group: 'Afrique', playUrl: 'https://ap02.iqplay.tv:8082/iqb8002/alr114iapp/playlist.m3u8', logo: 'https://i.imgur.com/2tlFMXF.png', sort: 290 },
  { name: 'Saab TV (Somalie)', group: 'Afrique', playUrl: 'https://ap02.iqplay.tv:8082/iqb8002/s03btv/playlist.m3u8', logo: 'https://i.imgur.com/JEC1J89.png', sort: 291 },
  { name: 'SNTV Daljir (Somalie)', group: 'Afrique', playUrl: 'https://ap02.iqplay.tv:8082/iqb8002/s2tve/playlist.m3u8', logo: 'https://i.imgur.com/zmVKI26.jpg', sort: 292 },
  { name: 'Somali National TV (Somalie)', group: 'Afrique', playUrl: 'https://ap02.iqplay.tv:8082/iqb8002/s4ne/playlist.m3u8', logo: 'https://i.imgur.com/2y8gv7V.png', sort: 293 },
  { name: 'Jubbaland TV (Somalie)', group: 'Afrique', playUrl: 'https://cdn.mediavisionuk.com:9000/jubbaldntv/index.m3u8', logo: 'https://i.imgur.com/SEgEYjV.png', sort: 294 },
  // TD
  { name: 'Télé Tchad', group: 'Afrique', playUrl: 'https://strhlslb01.streamakaci.tv/str_tchad_tchad/str_tchad_multi/playlist.m3u8', logo: 'https://i.imgur.com/udSzfHD.png', sort: 295 },
  // TG
  { name: 'Chandel TV (Togo)', group: 'Afrique', playUrl: 'https://kali.vdopanel.com:3660/live/vj6jlam1rlive.m3u8', logo: 'https://i.imgur.com/jQO7dVE.png', sort: 296 },
  { name: 'NW Economie (Togo)', group: 'Afrique', playUrl: 'https://hls.newworldtv.com/nw-economie/video/live.m3u8', logo: 'https://i.imgur.com/OmlFQa8.png', sort: 297 },
  { name: 'NW Info 2 EN (Togo)', group: 'Afrique', playUrl: 'https://hls.newworldtv.com/nw-info-2/video/live.m3u8', logo: 'https://i.imgur.com/0W4GqFD.png', sort: 298 },
  { name: 'NW Info FR (Togo)', group: 'Afrique', playUrl: 'https://hls.newworldtv.com/nw-info/video/live.m3u8', logo: 'https://i.imgur.com/UDEY91v.png', sort: 299 },
  { name: 'NW Magazine (Togo)', group: 'Afrique', playUrl: 'https://hls.newworldtv.com/nw-magazine/video/live.m3u8', logo: 'https://i.imgur.com/RZNJZYN.png', sort: 300 },
  { name: 'Television Espoir 47 (Togo)', group: 'Afrique', playUrl: 'https://cdn140m.panaccess.com/HLS/Espoir47/index.m3u8', logo: 'https://i.imgur.com/utBh0xL.png', sort: 301 },
  // TN
  { name: 'El Watania 1 (Tunisie)', group: 'Afrique', playUrl: 'https://sw1.tanitweb.net/TunisiaTV/_definst_/watania1/chunklist.m3u8', logo: 'https://i.imgur.com/gNr2V14.png', sort: 302 },
  { name: 'Elyssa TV (Tunisie)', group: 'Afrique', playUrl: 'https://tv.elyssatv.com/live/master.m3u8', logo: 'https://tv.elyssatv.com/logo.png', sort: 303 },
  // TZ
  { name: 'Mahaasin TV (Tanzanie)', group: 'Afrique', playUrl: 'https://mahaasintv.livebox.co.in/mahaasintvhls/mahaasintv.m3u8', logo: 'https://i.imgur.com/wdfdKvC.png', sort: 304 },
  { name: 'Tanzania Safari Channel (Tanzanie)', group: 'Afrique', playUrl: 'https://stream-134630.castr.net/5fe35eae8c53540cab83659a/live_12bb7dc0590211f1951119e8afeb4224/index.m3u8', logo: 'https://i.imgur.com/fcLFYhn.png', sort: 305 },
  { name: 'TBC1 (Tanzanie)', group: 'Afrique', playUrl: 'https://stream-134630.castr.net/5fe35eae8c53540cab83659a/live_67aeec90584911f1ab60174d68f7c06e/index.fmp4.m3u8', logo: 'https://i.imgur.com/OmiVZ1u.png', sort: 306 },
  { name: 'TBC2 (Tanzanie)', group: 'Afrique', playUrl: 'https://stream-134630.castr.net/5fe35eae8c53540cab83659a/live_17ad3c50323511f08f79733d2dd68583/index.fmp4.m3u8', logo: 'https://i.imgur.com/VkUJt2q.png', sort: 307 },
  // UG
  { name: 'ACW UG TV (Ouganda)', group: 'Afrique', playUrl: 'https://live.acwugtv.com/hls/stream.m3u8', logo: 'https://i.imgur.com/8pzEmcJ.jpeg', sort: 308 },
  { name: 'Alpha Digital (Ouganda)', group: 'Afrique', playUrl: 'https://streamfi-alphatvdgtl1.zettawiseroutes.com:8181/hls/stream.m3u8', logo: 'https://i.imgur.com/sLt242H.png', sort: 309 },
  { name: 'BBS TV (Ouganda)', group: 'Afrique', playUrl: 'https://bbstv.ug/hls/ch01/index.m3u8', logo: 'https://i.imgur.com/Hub1AXv.png', sort: 310 },
  { name: 'BTV (Ouganda)', group: 'Afrique', playUrl: 'https://streamfi-alphadgtl1.zettawiseroutes.com:8181/hls/stream.m3u8', logo: 'https://i.imgur.com/rcHZ1al.png', sort: 311 },
  { name: 'Bukedde TV 1 (Ouganda)', group: 'Afrique', playUrl: 'https://stream.hydeinnovations.com/bukedde1flussonic/index.m3u8', logo: 'https://i.imgur.com/HFq5QlJ.png', sort: 312 },
  { name: 'Dream TV (Ouganda)', group: 'Afrique', playUrl: 'https://streamfi-dreamtv1.zettawiseroutes.com:8181/hls/stream.m3u8', logo: 'https://i.imgur.com/XRUDhqQ.png', sort: 313 },
  { name: 'FORT TV (Ouganda)', group: 'Afrique', playUrl: 'https://fort.co-works.org/memfs/87017643-274a-4bc0-a786-7767a0d159c2.m3u8', logo: 'https://i.ibb.co/4KN5zW9/fort-tv-logo-GENE.png', sort: 314 },
  { name: 'Glorious Times TV (Ouganda)', group: 'Afrique', playUrl: 'https://gttv-cdn.cybercdn.live/GTTV/Live/playlist.m3u8', logo: 'https://i.imgur.com/F3sH2Zt.jpeg', sort: 315 },
  { name: 'Gugudde TV (Ouganda)', group: 'Afrique', playUrl: 'https://jk3lzqq4lw79-hls-live.5centscdn.com/gugudde/c9a1fdac6e082dd89e7173244f34d7b3.sdp/chunks.m3u8', logo: 'https://i.imgur.com/XEakc6Q.png', sort: 316 },
  { name: 'KRC TV (Ouganda)', group: 'Afrique', playUrl: 'https://channels.ad-ug.com/live/ch03/index.m3u8', logo: 'https://i.imgur.com/8c9Uqks.jpeg', sort: 317 },
  { name: 'KSTV Uganda (Ouganda)', group: 'Afrique', playUrl: 'https://live.esteem.africa/kstv/hls/0/stream.m3u8', logo: 'https://i.imgur.com/MMPzPSl.png', sort: 318 },
  { name: 'KTV (Ouganda)', group: 'Afrique', playUrl: 'https://stream.kingdommediaug.com/ktv/video.m3u8', logo: 'https://i.imgur.com/IA8Srft.jpg', sort: 319 },
  { name: 'Rwenzori TV (Ouganda)', group: 'Afrique', playUrl: 'https://stream.rwenzoritv.com:3232/live/rwenzoritvlive.m3u8', logo: 'https://i.imgur.com/qo4QHfz.png', sort: 320 },
  { name: 'Salt TV (Ouganda)', group: 'Afrique', playUrl: 'https://stream.salttelevision.com/hls/stream.m3u8', logo: 'https://i.imgur.com/AK9nE6Y.png', sort: 321 },
  { name: 'Spark TV (Ouganda)', group: 'Afrique', playUrl: 'https://ams-2629.antmedia.cloud/LiveApp/streams/spark2026_adaptive.m3u8', logo: 'https://i.imgur.com/c4pthr9.png', sort: 322 },
  { name: 'Tayari West TV (Ouganda)', group: 'Afrique', playUrl: 'https://stream.hydeinnovations.com/tarari-west/index.m3u8', logo: 'https://i.imgur.com/tbnOtUZ.jpeg', sort: 323 },
  { name: 'Tooro TV (Ouganda)', group: 'Afrique', playUrl: 'https://media.hydeinnovations.com/Tooro_TV-srt/index.m3u8', logo: 'https://i.imgur.com/2bwPHgZ.png', sort: 324 },
  { name: 'TV West (Ouganda)', group: 'Afrique', playUrl: 'https://stream.hydeinnovations.com/tvwest-flussonic/index.m3u8', logo: 'https://i.imgur.com/EiJzkIz.png', sort: 325 },
  { name: 'Wan Luo TV (Ouganda)', group: 'Afrique', playUrl: 'https://stream.hydeinnovations.com/luotv-flussonic/index.m3u8', logo: 'https://i.imgur.com/4PUUp3E.png', sort: 326 },
  { name: 'Doxa TV (Ouganda)', group: 'Afrique', playUrl: 'https://streamfi-alphadgtl1.zettawiseroutes.com:8181/hls/stream_hd720.m3u8', logo: 'https://i.imgur.com/Lo3PJPA.png', sort: 327 },
  // ZA
  { name: 'GNF TV (Afrique du Sud)', group: 'Afrique', playUrl: 'https://oqgdrb8my4rm-hls-live.5centscdn.com/GNF02/bcea197d8b00f79cb716c6288a861000.sdp/playlist.m3u8', logo: 'https://i.imgur.com/vCB7u0e.png', sort: 328 },
  { name: 'NuView TV (Afrique du Sud)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_002/Stream/playlist.m3u8', logo: 'https://i.imgur.com/dYRJ7F0.png', sort: 329 },
  { name: 'ROV TV (Afrique du Sud)', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_012/Stream/playlist.m3u8', logo: 'https://i.imgur.com/sbeuEYY.png', sort: 330 },
  // Diffusions officielles gratuites publiées par les diffuseurs sur leurs chaînes YouTube.
  { name: 'Channels Television (Nigeria)', group: 'Afrique', playUrl: 'https://www.youtube.com/live/W8nThq62Vb4', logo: '', sort: 344 },
  { name: 'NTA Live (Nigeria)', group: 'Afrique', playUrl: 'https://www.youtube.com/channel/UCaiRlJZKn0bMRNutRWArrrg/live', logo: '', sort: 345 },
  { name: 'TVC News Live (Nigeria)', group: 'Afrique', playUrl: 'https://www.youtube.com/channel/UCgp4A6I8LCWrhUzn-5SbKvA/live', logo: '', sort: 346 },
  { name: 'Arise News Live (Nigeria)', group: 'Afrique', playUrl: 'https://www.youtube.com/channel/UCyEJX-kSj0kOOCS7Qlq2G7g/live', logo: '', sort: 347 },
  { name: 'JoyNews Live (Ghana)', group: 'Afrique', playUrl: 'https://www.youtube.com/channel/UChd1DEecCRlxaa0-hvPACCw/live', logo: '', sort: 348 },
  { name: 'KTN News Live (Kenya)', group: 'Afrique', playUrl: 'https://www.youtube.com/channel/UCKVsdeoHExltrWMuK0hOWmg/live', logo: '', sort: 349 },
];

// --- Migration du catalogue déjà semé -----------------------------------------
// Les URL des flux publics changent (ou meurent). Pour les bases déjà amorcées,
// on applique une fois par version les remplacements ci-dessous (clé
// `settings.catalog_version`). Incrémenter CATALOG_VERSION à chaque correction.
export const CATALOG_VERSION = 12;
// Renommages à appliquer (une fois par version) sur les chaînes déjà en base,
// identifiées par leur playUrl (idempotent).
export const CATALOG_RENAMES = [
  { playUrl: 'https://d2e1asnsl7br7b.cloudfront.net/7782e205e72f43aeb4a48ec97f66ebbe/index.m3u8', name: 'CNA (Channel News Asia)' },
];
export const CATALOG_URL_FIXES = [
  // France 24 : l'ancien master static.france24.com renvoyait vers un hôte Akamai mort.
  { from: 'https://static.france24.com/live/F24_FR_LO_HLS/live_web.m3u8', to: 'https://live.france24.com/hls/live/2037179/F24_FR_HI_HLS/master_2300.m3u8' },
  { from: 'https://static.france24.com/live/F24_EN_LO_HLS/live_web.m3u8', to: 'https://live.france24.com/hls/live/2037218/F24_EN_HI_HLS/master_2300.m3u8' },
  { from: 'https://static.france24.com/live/F24_AR_HI_HLS/live_web.m3u8', to: 'https://live.france24.com/hls/live/2037222/F24_AR_HI_HLS/master_2300.m3u8' },
  { from: 'https://static.france24.com/live/F24_ES_HI_HLS/live_web.m3u8', to: 'https://live.france24.com/hls/live/2037220/F24_ES_HI_HLS/master_2300.m3u8' },
];
// Logos à appliquer (une fois par version) aux chaînes déjà en base (identifiées par playUrl).
export const CATALOG_LOGO_FIXES = Object.fromEntries(
  DEFAULT_CHANNELS.filter((c) => c.logo).map((c) => [c.playUrl, c.logo])
);
// Chaînes à ajouter aux bases déjà semées (ids aléatoires, idempotent par playUrl).
// = toutes les entrées de DEFAULT_CHANNELS ayant sort >= 15 (CNews, CStar, v4 et chaînes africaines v10).
export const CATALOG_URL_ADD = DEFAULT_CHANNELS.filter((c) => Number(c.sort) >= 15);
// Flux morts à retirer des bases déjà semées.
export const CATALOG_URL_REMOVE = [
  'https://news.cgtn.com/resource/live/english/cgtn-news.m3u8', // live.cgtn.com ne répond plus
];
