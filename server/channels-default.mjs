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
];

// --- Migration du catalogue déjà semé -----------------------------------------
// Les URL des flux publics changent (ou meurent). Pour les bases déjà amorcées,
// on applique une fois par version les remplacements ci-dessous (clé
// `settings.catalog_version`). Incrémenter CATALOG_VERSION à chaque correction.
export const CATALOG_VERSION = 9;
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
// = toutes les entrées de DEFAULT_CHANNELS ayant sort >= 15 (CNews, CStar et v4).
export const CATALOG_URL_ADD = DEFAULT_CHANNELS.filter((c) => Number(c.sort) >= 15);
// Flux morts à retirer des bases déjà semées.
export const CATALOG_URL_REMOVE = [
  'https://news.cgtn.com/resource/live/english/cgtn-news.m3u8', // live.cgtn.com ne répond plus
];
