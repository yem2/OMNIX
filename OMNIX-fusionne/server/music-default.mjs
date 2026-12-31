// OMNIX — catalogue musical par défaut (streaming musical).
// Sources exclusivement libres : Musopen (classique, domaine public / CC), Live Music
// Archive (concerts publiés par les artistes, collection etree), LibriVox / Bibliboom
// (livres audio domaine public) — tout est hébergé sur Internet Archive en MP3, sans DRM.
export const MUSIC_CATALOG_VERSION = 1;
export const MUSIC_CATEGORIES = ['Classique', 'Concerts', 'Livres audio'];

export const DEFAULT_MUSIC = [
  // --- Classique (Musopen) ---
  { archiveId: 'musopen-chopin', title: 'Intégrale Chopin (Musopen)', artist: 'Frédéric Chopin', category: 'Classique', license: 'Domaine public / CC', description: 'Collection complète des œuvres de Chopin enregistrées pour Musopen.' },
  { archiveId: 'Musopen-Libre', title: 'Musopen — Musique classique libre', artist: 'Divers', category: 'Classique', license: 'Domaine public / CC', description: 'Sélection d’œuvres classiques libres de droits.' },
  { archiveId: 'MusopenChopinWaltzOp69no1', title: 'Valse Op. 69 n°1 en la bémol', artist: 'F. Chopin (Luke Faulkner)', category: 'Classique', license: 'Domain public / CC', description: 'Valse de Chopin interprétée par Luke Faulkner.' },
  { archiveId: 'musopen-brahms-symphony-premix', title: 'Symphonie de Brahms (premix)', artist: 'Johannes Brahms', category: 'Classique', license: 'Domaine public / CC', description: 'Enregistrement Musopen de la symphonie de Brahms.' },

  // --- Concerts (Live Music Archive, publiés par les artistes) ---
  { archiveId: 'oar2006-01-14.mix.flac16', title: 'Live at Madison Square Garden (2006-01-14)', artist: 'O.A.R.', category: 'Concerts', license: 'Live Music Archive (diffusion autorisée par l’artiste)', description: 'Concert live complet publié par le groupe.' },
  { archiveId: 'gd77-05-08.sbd.hicks.4982.sbeok.shnf', title: 'Live at Barton Hall, Cornell (1977-05-08)', artist: 'Grateful Dead', category: 'Concerts', license: 'Live Music Archive (diffusion autorisée par l’artiste)', description: 'Concert culte du Grateful Dead, autorisé à la diffusion.' },
  { archiveId: 'jj2008-06-14.mk4', title: 'Live at Bonnaroo (2008-06-14)', artist: 'Jack Johnson', category: 'Concerts', license: 'Live Music Archive (diffusion autorisée par l’artiste)', description: 'Concert enregistré au festival Bonnaroo.' },
  { archiveId: 'gd73-06-10.sbd.hollister.174.sbeok.shnf', title: 'Live at Robert F. Kennedy Stadium (1973-06-10)', artist: 'Grateful Dead', category: 'Concerts', license: 'Live Music Archive', description: 'Concert live de 1973.' },

  // --- Livres audio (domaine public) ---
  { archiveId: 'les_anciens_canadiens_2203_librivox', title: 'Les anciens canadiens', artist: 'Philippe Aubert de Gaspé', category: 'Livres audio', license: 'Domaine public (LibriVox)', description: 'Roman québécois lu par des bénévoles de LibriVox.' },
  { archiveId: 'MauriceLeblancLaiguilleCreuse01', title: 'L’Aiguille creuse', artist: 'Maurice Leblanc', category: 'Livres audio', license: 'Domaine public', description: 'Aventure d’Arsène Lupin, lecture libre.' },
  { archiveId: 'LePortraitDeDorianGray_119', title: 'Le Portrait de Dorian Gray', artist: 'Oscar Wilde', category: 'Livres audio', license: 'Domaine public', description: 'Roman lu intégralement.' },
  { archiveId: 'GastonLerouxLaDoubleVieDeTheophrasteLonguet', title: 'La Double Vie de Théophraste Longuet', artist: 'Gaston Leroux', category: 'Livres audio', license: 'Domaine public', description: 'Roman fantastique de Gaston Leroux.' },
  { archiveId: 'LesPetitesFillesModles', title: 'Les Petites Filles modèles', artist: 'Comtesse de Ségur', category: 'Livres audio', license: 'Domaine public', description: 'Classique de la littérature jeunesse.' },
];

DEFAULT_MUSIC.forEach((t, i) => { t.sort = i + 1; t.key = `archive:${t.archiveId}`; });
