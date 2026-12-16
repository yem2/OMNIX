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

  // --- Info : langues Euronews, Al Jazeera, BBC, BFM, Franceinfo, LCI, LCP, Bloomberg ---
  { name: 'Euronews (DE)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/euronews-de/25027/index.m3u8', logo: null, sort: 17 },
  { name: 'Euronews (ES)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/euronews-es/25053/index.m3u8', logo: null, sort: 18 },
  { name: 'Euronews (IT)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/euronews-it/25085/index.m3u8', logo: null, sort: 19 },
  { name: 'Euronews (PT)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/euronews-pt/25040/index.m3u8', logo: null, sort: 20 },
  { name: 'Al Jazeera (AR)', group: 'Info', playUrl: 'https://live-hls-web-aja.getaj.net/AJA/index.m3u8', logo: null, sort: 21 },
  { name: 'Al Jazeera (EN)', group: 'Info', playUrl: 'https://live-hls-apps-aje-fa.getaj.net/AJE/index.m3u8', logo: null, sort: 22 },
  { name: 'BBC News', group: 'Info', playUrl: 'https://n-5-1.eu.cdn-redge.media/livehls/oeu/mt/live/bbc_news/live.livx/playlist.m3u8', logo: null, sort: 23 },
  { name: 'Africanews (EN)', group: 'Info', playUrl: 'https://cdn-euronews.akamaized.net/live/eds/africanews-en/25049/index.m3u8', logo: null, sort: 24 },
  { name: 'BFM TV', group: 'Info', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/bfm_tv/live.livx/playlist.m3u8', logo: null, sort: 25 },
  { name: 'Franceinfo', group: 'Info', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/france_info/live.livx/playlist.m3u8', logo: null, sort: 26 },
  { name: 'LCI', group: 'Info', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/lci/live.livx/playlist.m3u8', logo: null, sort: 27 },
  { name: 'LCP', group: 'Info', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/lcp/live.livx/playlist.m3u8', logo: null, sort: 28 },
  { name: 'Bloomberg TV Europe', group: 'Info', playUrl: 'https://www.bloomberg.com/media-manifest/streams/eu.m3u8', logo: null, sort: 29 },
  { name: 'TV5Monde (FBS)', group: 'Info', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/tv5_monde_fbs/live.livx/playlist.m3u8', logo: null, sort: 30 },

  // --- TNT & divertissement (France) ---
  { name: 'TF1', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/tf1/live.livx/playlist.m3u8', logo: null, sort: 31 },
  { name: 'France 2', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/france_2/live.livx/playlist.m3u8', logo: null, sort: 32 },
  { name: 'France 3', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/france_3/live.livx/playlist.m3u8', logo: null, sort: 33 },
  { name: 'France 4', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/france_4/live.livx/playlist.m3u8', logo: null, sort: 34 },
  { name: 'France 5', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/france_5/live.livx/playlist.m3u8', logo: null, sort: 35 },
  { name: 'M6', group: 'Divertissement', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/m6_fr/live.livx/playlist.m3u8', logo: null, sort: 36 },
  { name: 'W9', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/w9_fr/live.livx/playlist.m3u8', logo: null, sort: 37 },
  { name: 'TMC', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/tmc_fr/live.livx/playlist.m3u8', logo: null, sort: 38 },
  { name: 'TFX', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/tfx/live.livx/playlist.m3u8', logo: null, sort: 39 },
  { name: '6ter', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/6ter_fr/live.livx/playlist.m3u8', logo: null, sort: 40 },
  { name: 'T18', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/t18/live.livx/playlist.m3u8', logo: null, sort: 41 },
  { name: 'Arte', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/arte_fr/live.livx/playlist.m3u8', logo: null, sort: 42 },
  { name: 'Paris Première', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/paris_premiere/live.livx/playlist.m3u8', logo: null, sort: 43 },
  { name: 'TV Breizh', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/tv_breizh/live.livx/playlist.m3u8', logo: null, sort: 44 },
  { name: 'Comedy Central', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/comedy_central/live.livx/playlist.m3u8', logo: null, sort: 45 },
  { name: 'Crime District', group: 'Divertissement', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/crime_district/live.livx/playlist.m3u8', logo: null, sort: 46 },

  // --- Cinéma & Séries ---
  { name: 'AB1', group: 'Cinéma & Séries', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/ab1/live.livx/playlist.m3u8', logo: null, sort: 47 },
  { name: 'Action', group: 'Cinéma & Séries', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/action/live.livx/playlist.m3u8', logo: null, sort: 48 },
  { name: 'Série Club', group: 'Cinéma & Séries', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/serie_club/live.livx/playlist.m3u8', logo: null, sort: 49 },
  { name: 'Teva', group: 'Cinéma & Séries', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/teva/live.livx/playlist.m3u8', logo: null, sort: 50 },
  { name: 'NOVO19', group: 'Cinéma & Séries', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/novo_19/live.livx/playlist.m3u8', logo: null, sort: 51 },

  // --- Jeunesse ---
  { name: 'Gulli', group: 'Jeunesse', playUrl: 'https://n-5-2.eu.cdn-redge.media/livehls/oeu/mt/live/gulli/live.livx/playlist.m3u8', logo: null, sort: 52 },
  { name: 'Nickelodeon', group: 'Jeunesse', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/nickelodeon/live.livx/playlist.m3u8', logo: null, sort: 53 },
  { name: 'Nickelodeon Junior', group: 'Jeunesse', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/nickelodeon_junior/live.livx/playlist.m3u8', logo: null, sort: 54 },
  { name: 'Mangas', group: 'Jeunesse', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/mangas/live.livx/playlist.m3u8', logo: null, sort: 55 },

  // --- Sport ---
  { name: 'Eurosport 1', group: 'Sport', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/eurosport_1/live.livx/playlist.m3u8', logo: null, sort: 56 },
  { name: 'Eurosport 2', group: 'Sport', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/eurosport_2/live.livx/playlist.m3u8', logo: null, sort: 57 },
  { name: "L'Équipe", group: 'Sport', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/l_equipe/live.livx/playlist.m3u8', logo: null, sort: 58 },
  { name: 'Automoto', group: 'Sport', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/automoto/live.livx/playlist.m3u8', logo: null, sort: 59 },
  { name: 'Trace Sport Stars', group: 'Sport', playUrl: 'https://mumbai-edge.smartplaytv.in/TraceSport/index.m3u8', logo: null, sort: 60 },
  { name: 'Africa 24 Sport', group: 'Sport', playUrl: 'https://africa24.vedge.infomaniak.com/livecast/ik:africa24sport/manifest.m3u8', logo: null, sort: 61 },

  // --- Documentaire & découverte ---
  { name: 'RMC Découverte', group: 'Documentaire', playUrl: 'https://d16zzycxcd0m0r.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-hixvx5kymecr9/RMC_Decouverte_FR.m3u8', logo: null, sort: 62 },
  { name: 'RMC Story', group: 'Documentaire', playUrl: 'https://d15aro46bnpfm8.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-fqkqiax1078up/RMC_Story_FR.m3u8', logo: null, sort: 63 },
  { name: 'RMC Life', group: 'Documentaire', playUrl: 'https://d3dcdjv6dx07iz.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-eaaww2dyp3iih/RMC_Life_FR.m3u8', logo: null, sort: 64 },
  { name: 'Animaux', group: 'Documentaire', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/animaux/live.livx/playlist.m3u8', logo: null, sort: 65 },
  { name: 'Histoire TV', group: 'Documentaire', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/histoire/live.livx/playlist.m3u8', logo: null, sort: 66 },
  { name: 'Ushuaïa TV', group: 'Documentaire', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/ushuaia/live.livx/playlist.m3u8', logo: null, sort: 67 },
  { name: 'Science & Vie TV', group: 'Documentaire', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/science_et_vie/live.livx/playlist.m3u8', logo: null, sort: 68 },
  { name: "Toute l'Histoire", group: 'Documentaire', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/toute_lhistoire/live.livx/playlist.m3u8', logo: null, sort: 69 },
  { name: 'MyZen TV', group: 'Documentaire', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/myzen_tv/live.livx/playlist.m3u8', logo: null, sort: 70 },
  { name: 'Chasse & Pêche', group: 'Documentaire', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/chasse_et_peche/live.livx/playlist.m3u8', logo: null, sort: 71 },

  // --- Musique ---
  { name: 'M6 Music', group: 'Musique', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/m6_music_hits/live.livx/playlist.m3u8', logo: null, sort: 72 },
  { name: 'MTV (FR)', group: 'Musique', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/mtv/live.livx/playlist.m3u8', logo: null, sort: 73 },
  { name: 'MGG TV', group: 'Musique', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/mgg_tv/live.livx/playlist.m3u8', logo: null, sort: 74 },
  { name: 'Mélody', group: 'Musique', playUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/melody/live.livx/playlist.m3u8', logo: null, sort: 75 },

  // --- Afrique & Cameroun ---
  { name: 'CRTV', group: 'Afrique', playUrl: 'https://10gb1.acangroup.org:1929/crtv/crtv_all/playlist.m3u8', logo: null, sort: 76 },
  { name: 'CRTV News', group: 'Afrique', playUrl: 'https://live1.acangroup.org:1929/publiclive/crtv_news/playlist.m3u8', logo: null, sort: 77 },
  { name: 'CRTV Sports', group: 'Afrique', playUrl: 'https://live1.acangroup.org:1929/publiclive/crtv_sport/playlist.m3u8', logo: null, sort: 78 },
  { name: 'CAM 10 TV', group: 'Afrique', playUrl: 'https://stream.it-innov.com/cam10tv/index.m3u8', logo: null, sort: 79 },
  { name: 'Dream Channel', group: 'Afrique', playUrl: 'https://webtv.dreamtv.cm/memfs/e4f1dd84-8a47-4164-add4-d024efd9a1fa.m3u8', logo: null, sort: 80 },
  { name: 'Laura Dave Media TV', group: 'Afrique', playUrl: 'https://streaming.lauradavemedia.com/ldm/index.m3u8', logo: null, sort: 81 },
  { name: 'Allo Ciné', group: 'Afrique', playUrl: 'https://d1yl6bf4hrzbr0.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-5km3zs4zs9sp0/allo.m3u8', logo: null, sort: 82 },
  { name: 'RTVC (Côte d\u2019Ivoire)', group: 'Afrique', playUrl: 'https://cdn140m.panaccess.com/HLS/RTVC/index.m3u8', logo: null, sort: 83 },
  { name: 'Ivoire Channel', group: 'Afrique', playUrl: 'https://video1.getstreamhosting.com:1936/8244/8244/playlist.m3u8', logo: null, sort: 84 },
  { name: '7 Info', group: 'Afrique', playUrl: 'https://stream.7info.net/live/7info/index.m3u8', logo: null, sort: 85 },
  { name: 'GMS TV (Sénégal)', group: 'Afrique', playUrl: 'https://acasmedia6.acangroup.org/gmstv/gmstv_output/playlist.m3u8', logo: null, sort: 86 },

  // --- Afrique anglophone (flux HLS publiés par les diffuseurs) ---
  { name: 'News Central (Nigeria)', group: 'Afrique', playUrl: 'https://wf.newscentral.ng:8443/hls/stream.m3u8', logo: null, sort: 87 },
  { name: 'Wazobia Max TV', group: 'Afrique', playUrl: 'https://wazobia.live:8333/channel/wmax.m3u8', logo: null, sort: 88 },
  { name: 'TV3 (Ghana)', group: 'Afrique', playUrl: 'https://cdn.adesaplus.com/TV3/index.m3u8', logo: null, sort: 89 },
  { name: 'Adinkra TV', group: 'Afrique', playUrl: 'https://59d39900ebfb8.streamlock.net/adinkratvny/adinkratvny/playlist.m3u8', logo: null, sort: 90 },
  { name: 'AP TV (Ghana)', group: 'Afrique', playUrl: 'https://59nyqg8elwap-hls-live.5centscdn.com/APTV/85c20905211659d143febd7c32592ee0.sdp/playlist.m3u8', logo: null, sort: 91 },
  { name: 'K24 (Kenya)', group: 'Afrique', playUrl: 'https://livecdn.premiumfree.tv/afxpstr/K24Backup/index.m3u8', logo: null, sort: 92 },
  { name: 'Akili Kids! (Kenya)', group: 'Jeunesse', playUrl: 'https://m6.livecdn.io/akilikids.co.ke/akilikids.smil/playlist.m3u8', logo: null, sort: 93 },
  { name: 'Kameme TV (Kenya)', group: 'Afrique', playUrl: 'https://kamemetv.co.ke/hls/ktv.m3u8', logo: null, sort: 94 },
  { name: 'WildEarth', group: 'Documentaire', playUrl: 'https://cdn-ue1-prod.tsv2.amagi.tv/linear/amg01290-wildearth-oando/playlist.m3u8', logo: null, sort: 95 },
  { name: 'LN24 (Afrique du Sud)', group: 'Info', playUrl: 'https://cdnstack.internetmultimediaonline.org/ln24/ln24.stream/playlist.m3u8', logo: null, sort: 96 },
  { name: 'SABC News', group: 'Info', playUrl: 'https://sabconetanw.cdn.mangomolo.com/news/smil:news.stream.smil/master.m3u8', logo: null, sort: 97 },
  { name: 'Silverbird News 24', group: 'Info', playUrl: 'https://tc1-atunwadigital.streamguys1.com/silverbird/silverbirdtv/playlist.m3u8', logo: null, sort: 98 },
  { name: 'G-eye TV', group: 'Afrique', playUrl: 'https://online.geyetv.com/hls/stream.m3u8', logo: null, sort: 99 },
  { name: 'Faith Africa', group: 'Afrique', playUrl: 'https://faithnow-hls.secdn.net/faithnow-holland-channel/play/FaithAfrica.smil/playlist.m3u8', logo: null, sort: 100 },
  { name: 'PPP TV (Kenya)', group: 'Afrique', playUrl: 'https://video.pppfan.com/hls/master.m3u8', logo: null, sort: 101 },
  { name: 'BOK TV (Afrique du Sud)', group: 'Afrique', playUrl: 'https://livestream2.bokradio.co.za/hls/Bok5c.m3u8', logo: null, sort: 102 },
  { name: 'Homebase TV', group: 'Afrique', playUrl: 'https://viewmedia7219.bozztv.com/wmedia/viewmedia100/web_022/Stream/playlist.m3u8', logo: null, sort: 103 },
  { name: 'Hope Channel Africa', group: 'Afrique', playUrl: 'https://jstre.am/live/jsl:i1onRBELcGV.m3u8', logo: null, sort: 104 },
  { name: 'Superscreen TV (Nigeria)', group: 'Afrique', playUrl: 'https://video1.getstreamhosting.com:1936/8398/8398/playlist.m3u8', logo: null, sort: 105 },
  { name: 'Morning Cloud TV', group: 'Afrique', playUrl: 'https://livecdn.live247stream.com/mc/tv/playlist.m3u8', logo: null, sort: 106 },

  // --- Info internationale (anglais, flux officiels) ---
  { name: 'TRT World', group: 'Info', playUrl: 'https://tv-trtworld.medya.trt.com.tr/master.m3u8', logo: null, sort: 107 },
  { name: 'CNA (Channel News Asia)', group: 'Info', playUrl: 'https://d2e1asnsl7br7b.cloudfront.net/7782e205e72f43aeb4a48ec97f66ebbe/index.m3u8', logo: null, sort: 108 },
];

// --- Migration du catalogue déjà semé -----------------------------------------
// Les URL des flux publics changent (ou meurent). Pour les bases déjà amorcées,
// on applique une fois par version les remplacements ci-dessous (clé
// `settings.catalog_version`). Incrémenter CATALOG_VERSION à chaque correction.
export const CATALOG_VERSION = 6;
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
// Chaînes à ajouter aux bases déjà semées (ids aléatoires, idempotent par playUrl).
// = toutes les entrées de DEFAULT_CHANNELS ayant sort >= 15 (CNews, CStar et v4).
export const CATALOG_URL_ADD = DEFAULT_CHANNELS.filter((c) => Number(c.sort) >= 15);
// Flux morts à retirer des bases déjà semées.
export const CATALOG_URL_REMOVE = [
  'https://news.cgtn.com/resource/live/english/cgtn-news.m3u8', // live.cgtn.com ne répond plus
];
