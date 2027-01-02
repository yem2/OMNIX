// OMNIX — catalogue VOD par défaut (films, séries, animation, anime, classiques 18+).
// Toutes les entrées pointent vers des œuvres du DOMAINE PUBLIC ou sous licence
// Creative Commons hébergées sur Internet Archive (archive.org), lisibles en HTTPS
// sans DRM (MP4/H.264) par le lecteur web. Aucune source piratée, aucun contournement
// de DRM : les catalogues payants (Crunchyroll, Canal+ VOD…) ne sont pas intégrés.
//
// Chaque entrée est identifiée par `archiveId` (identifiant archive.org). La résolution
// du fichier MP4 réel est faite côté serveur (voir server/vod-archive.mjs) car tous les
// items n'ont pas la même convention de nommage.
export const VOD_CATALOG_VERSION = 2;

export const VOD_CATEGORIES = ['Films', 'Action & Aventure', 'Séries', 'Animation', 'Anime', 'Documentaires', 'Classiques 18+'];

// Catégories à accès restreint (avertissement 18+ côté interface).
export const isVodAgeGated = (category) => /18\+\s*$/.test(String(category || ''));

export const DEFAULT_VOD = [
  // --- Films (domaine public / CC) ---
  { archiveId: 'his_girl_friday', title: 'La Dame du vendredi (His Girl Friday)', category: 'Films', kind: 'movie', year: 1940, license: 'Domaine public', description: 'Comédie de Howard Hawks (1940) avec Cary Grant et Rosalind Russell : une rédactrice en chef reconquiert son ex-mari autour d’un scoop.' },
  { archiveId: 'TheStranger_0', title: 'Le Criminel (The Stranger)', category: 'Films', kind: 'movie', year: 1946, license: 'Domaine public', description: 'Film noir d’Orson Welles (1946) : un criminel nazi refait sa vie dans une petite ville américaine.' },
  { archiveId: 'ScarletStreet', title: 'La Rue rouge (Scarlet Street)', category: 'Films', kind: 'movie', year: 1945, license: 'Domaine public', description: 'Film noir de Fritz Lang (1945) avec Edward G. Robinson, sur la fascination et la trahison.' },
  { archiveId: 'CarnivalofSouls', title: 'Carnival of Souls', category: 'Films', kind: 'movie', year: 1962, license: 'Domaine public', description: 'Film d’horreur culte de Herk Harvey (1962), entre rêve et réalité après un accident de voiture.' },
  { archiveId: 'Detour', title: 'Detour', category: 'Films', kind: 'movie', year: 1945, license: 'Domaine public', description: 'Film noir d’Edgar G. Ulmer (1945) : un pianiste fauché prend l’auto-stop et se retrouve dans une spirale criminelle.' },
  { archiveId: 'The_General_Buster_Keaton', title: 'Le Mécano de la Générale (The General)', category: 'Films', kind: 'movie', year: 1926, license: 'Domaine public', description: 'Classique du burlesque de et avec Buster Keaton (1926) : une locomotive poursuivie par l’armée confédérée.' },
  { archiveId: 'MyManGodfrey1936', title: 'Mon homme Godfrey (My Man Godfrey)', category: 'Films', kind: 'movie', year: 1936, license: 'Domaine public', description: 'Comédie américaine de Gregory La Cava (1936), nommée aux Oscars, avec William Powell et Carole Lombard.' },
  { archiveId: 'Nosferatu_DVD_quality', title: 'Nosferatu le vampire', category: 'Films', kind: 'movie', year: 1922, license: 'Domaine public', description: 'Chef-d’œuvre expressionniste de F. W. Murnau (1922), première adaptation non autorisée de Dracula.' },
  { archiveId: 'The_Little_Shop_of_Horrors.mpeg', title: 'La Petite Boutique des horreurs (The Little Shop of Horrors)', category: 'Films', kind: 'movie', year: 1960, license: 'Domaine public', description: 'Comédie horrifique de Roger Corman (1960) tournée en deux jours, avec une plante carnivore affamée.' },
  { archiveId: 'doa_ipod', title: 'Mort ou vif (D.O.A.)', category: 'Films', kind: 'movie', year: 1955, license: 'Domaine public', description: 'Film noir de Rudolph Maté (1955) : un comptable empoisonné enquête sur son propre meurtre.' },
  { archiveId: 'The_Pied_Piper_of_Hamelin', title: 'Le Joueur de flûte de Hamelin', category: 'Films', kind: 'movie', year: 1957, license: 'Domaine public', description: 'Conte musical télévisé (1957) avec Van Johnson, adaptation du conte allemand.' },
  { archiveId: 'VoyagetothePlanetofPrehistoricWomen', title: 'Voyage vers la planète des femmes préhistoriques', category: 'Films', kind: 'movie', year: 1967, license: 'Domaine public', description: 'Science-fiction culte (1967) de Peter Bogdanovich, remake de « Planeta Bur ».' },
  { archiveId: 'JungleBook', title: 'Le Livre de la jungle (1942)', category: 'Films', kind: 'movie', year: 1942, license: 'Domaine public', description: 'Adaptation live de Zoltan Korda (1942) du récit de Rudyard Kipling, avec Sabu.' },
  { archiveId: 'dressed_to_kill', title: 'Sherlock Holmes : Dressed to Kill', category: 'Films', kind: 'movie', year: 1946, license: 'Domaine public', description: 'Enquête de Sherlock Holmes (Basil Rathbone, 1946) sur des boîtes à musique codées.' },
  { archiveId: 'abraham_lincoln', title: 'Abraham Lincoln', category: 'Films', kind: 'movie', year: 1930, license: 'Domaine public', description: 'Biographie filmée de D. W. Griffith (1930) avec Walter Huston dans le rôle-titre.' },
  { archiveId: 'charlie_chaplin_film_fest', title: 'Charlie Chaplin Festival', category: 'Films', kind: 'movie', year: 1938, license: 'Domaine public', description: 'Compilation de quatre courts-métrages de Charlie Chaplin (1916-1917).' },
  { archiveId: 'Sita_Sings_the_Blues', title: 'Sita Sings the Blues', category: 'Films', kind: 'movie', year: 2008, license: 'Creative Commons (CC0)', description: 'Long-métrage d’animation de Nina Paley (2008) : le Ramayana raconté sur des chansons des années 1920.' },
  { archiveId: 'CC_1916_10_02_ThePawnshop', title: 'Chaplin : The Pawnshop', category: 'Films', kind: 'short', year: 1916, license: 'Domaine public', description: 'Court-métrage de Charlie Chaplin (1916) tourné pour la Mutual Film Corporation.' },
  { archiveId: 'CC_1916_12_04_TheRink', title: 'Chaplin : The Rink', category: 'Films', kind: 'short', year: 1916, license: 'Domaine public', description: 'Court-métrage de Charlie Chaplin (1916) : Charlot patineur de salon.' },
  { archiveId: 'CC_1916_05_15_TheFloorwalker', title: 'Chaplin : The Floorwalker', category: 'Films', kind: 'short', year: 1916, license: 'Domaine public', description: 'Court-métrage de Charlie Chaplin (1916) dans un grand magasin.' },

  // --- Action & Aventure (domaine public) ---
  { archiveId: 'TheThiefOfBagdad1924', title: 'Le Voleur de Bagdad (The Thief of Bagdad)', category: 'Action & Aventure', kind: 'movie', year: 1924, license: 'Domaine public', description: 'Épopée fantastique de Raoul Walsh (1924) avec Douglas Fairbanks : un voleur de Bagdad part conquérir la main d’une princesse.' },
  { archiveId: 'TheScarletPimpernel', title: 'Le Mouron rouge (The Scarlet Pimpernel)', category: 'Action & Aventure', kind: 'movie', year: 1934, license: 'Domaine public', description: 'Film d’aventure (1934) : un aristocrate anglais sauve des condamnés de la Terreur révolutionnaire.' },
  { archiveId: 'ThePrisonerOfZenda', title: 'Le Prisonnier de Zenda (The Prisoner of Zenda)', category: 'Action & Aventure', kind: 'movie', year: 1922, license: 'Domaine public', description: 'Cape et épée (1922) : un gentleman prend la place du roi de Ruritanie.' },
  { archiveId: 'TheMostDangerousGame', title: 'Les Chasses du comte Zaroff (The Most Dangerous Game)', category: 'Action & Aventure', kind: 'movie', year: 1932, license: 'Domaine public', description: 'Film d’aventure culte (1932) : un chasseur naufragé devient le gibier d’un comte sadique.' },
  { archiveId: 'TheGeneral', title: 'Le Mécano de la Generale (The General)', category: 'Action & Aventure', kind: 'movie', year: 1927, license: 'Domaine public', description: 'Poursuite ferroviaire burlesque de Buster Keaton (1927).' },
  { archiveId: 'TheLostWorld1925', title: 'Le Monde perdu (The Lost World)', category: 'Action & Aventure', kind: 'movie', year: 1925, license: 'Domaine public', description: 'Aventure à effets spéciaux (1925) : une expédition découvre des dinosaures sur un plateau isolé.' },
  { archiveId: 'TheAdventuresOfRobinhood', title: 'Les Aventures de Robin des Bois (The Adventures of Robin Hood)', category: 'Action & Aventure', kind: 'movie', year: 1938, license: 'Domaine public', description: 'Cape et épée légendaire : Robin des Bois affronte le shérif de Nottingham.' },

  // --- Documentaires (domaine public) ---
  { archiveId: 'NanookOfTheNorth', title: 'Nanouk l’Esquimau (Nanook of the North)', category: 'Documentaires', kind: 'movie', year: 1922, license: 'Domaine public', description: 'Documentaire ethnographique fondateur de Robert Flaherty (1922).' },
  { archiveId: 'BerlinSymphonyofaGreatCity', title: 'Berlin : Symphonie d’une grande ville', category: 'Documentaires', kind: 'movie', year: 1927, license: 'Domaine public', description: 'Documentaire expérimental de Walter Ruttmann (1927) sur une journée à Berlin.' },

  // --- Séries (épisodes multiples : l’interface propose le choix de l’épisode) ---
  { archiveId: 'theloneranger_201705', title: 'The Lone Ranger', category: 'Séries', kind: 'series', year: 1949, license: 'Domaine public', description: 'Série western classique (1949) : le justicier masqué et son fidèle Tonto.' },
  { archiveId: 'Bonanza_pd', title: 'Bonanza', category: 'Séries', kind: 'series', year: 1959, license: 'Domaine public', description: 'Western familial (1959) : la famille Cartwright et le ranch Ponderosa.' },
  { archiveId: 'SherlockHolmes1954', title: 'The Adventures of Sherlock Holmes', category: 'Séries', kind: 'series', year: 1954, license: 'Domaine public', description: 'Série britannique (1954) avec Ronald Howard dans le rôle de Sherlock Holmes.' },
  { archiveId: 'You_Bet_Your_Life_Groucho', title: 'You Bet Your Life with Groucho Marx', category: 'Séries', kind: 'series', year: 1950, license: 'Domaine public', description: 'Quiz-show culte animé par Groucho Marx (années 1950).' },
  { archiveId: 'tateseason1', title: 'Tate', category: 'Séries', kind: 'series', year: 1960, license: 'Domaine public', description: 'Série western (1960) avec David McLean dans le rôle d’un tireur blessé à la guerre.' },
  { archiveId: 'Cavalcade_Of_Stars', title: 'Cavalcade of Stars', category: 'Séries', kind: 'series', year: 1951, license: 'Domaine public', description: 'Programme de variétés (1951) avec Jackie Gleason, ancêtre de « The Honeymooners ».' },

  // --- Animation (dessins animés classiques) ---
  { archiveId: 'Popeye_forPresident', title: 'Popeye for President', category: 'Animation', kind: 'short', year: 1956, license: 'Domaine public', description: 'Dessin animé de Popeye (1956) : le marin se présente à l’élection présidentielle.' },
  { archiveId: 'Popeye_meetsSinbadtheSailor', title: 'Popeye rencontre Sindbad le marin', category: 'Animation', kind: 'short', year: 1936, license: 'Domaine public', description: 'Court-métrage Fleischer (1936) : Popeye affronte le géant Bluto dans un décor des Mille et une nuits.' },
  { archiveId: 'Popeye_Cooking_With_Gags_1954', title: 'Popeye : Cooking With Gags', category: 'Animation', kind: 'short', year: 1954, license: 'Domaine public', description: 'Dessin animé de Popeye (1954) : la cuisine tourne à la farce.' },
  { archiveId: 'Popeye_Nearlyweds', title: 'Popeye : Nearlyweds', category: 'Animation', kind: 'short', year: 1956, license: 'Domaine public', description: 'Dessin animé de Popeye (1956) : mariage imminent et gags en série.' },
  { archiveId: 'bb_snow_white', title: 'Betty Boop : Snow White', category: 'Animation', kind: 'short', year: 1933, license: 'Domaine public', description: 'Court-métrage Fleischer (1933) avec Betty Boop et Koko the Clown, sur une musique de Cab Calloway.' },
  { archiveId: 'bb_minnie_the_moocher', title: 'Betty Boop : Minnie the Moocher', category: 'Animation', kind: 'short', year: 1932, license: 'Domaine public', description: 'Court-métrage Fleischer (1932) avec Cab Calloway et sa chanson éponyme.' },
  { archiveId: 'superman_1941', title: 'Superman (1941)', category: 'Animation', kind: 'short', year: 1941, license: 'Domaine public', description: 'Premier dessin animé Superman des studios Fleischer (1941).' },

  // --- Anime (œuvres historiques du domaine public) ---
  { archiveId: 'katsudo-shashin-1907', title: 'Katsudō Shashin (1907)', category: 'Anime', kind: 'short', year: 1907, license: 'Domaine public', description: 'Le plus ancien film d’animation japonais connu (1907), conservé par la ville de Kyoto.' },
  { archiveId: 'failedsamurai1917krazytoonsprint', title: 'Namakura Gatana (1917)', category: 'Anime', kind: 'short', year: 1917, license: 'Domaine public', description: '« L’épée émoussée » (1917) de Jun’ichi Kōuchi : l’un des plus anciens dessins animés japonais conservés.' },
  { archiveId: 'momotaro-no-umiwashi-1943', title: 'Momotaro no Umiwashi (1943)', category: 'Anime', kind: 'short', year: 1943, license: 'Domaine public', description: '« L’Aigle de mer » (1943) de Mitsuyo Seo, premier long-métrage d’animation japonais.' },
  { archiveId: 'momotaro-umi-no-shinpei-1945', title: 'Momotaro : Umi no Shinpei (1945)', category: 'Anime', kind: 'movie', year: 1945, license: 'Domaine public', description: '« Le Divin soldat de la mer » (1945), anime de propagande de Mitsuyo Seo, influente sur le manga moderne.' },

  // --- Classiques 18+ (films d’exploitation / éducation sexuelle vintage, domaine public) ---
  { archiveId: 'sex_madness', title: 'Sex Madness (1938)', category: 'Classiques 18+', kind: 'movie', year: 1938, license: 'Domaine public', description: 'Film d’exploitation américain de 1938 sur les maladies vénériennes — un classique « cautionary film » de l’époque, sans contenu explicite.' },
  { archiveId: 'Test_Tube_Babies_1948', title: 'Test Tube Babies (1948)', category: 'Classiques 18+', kind: 'movie', year: 1948, license: 'Domaine public', description: 'Film d’éducation sexuelle de 1948 autour de l’insémination artificielle.' },
  { archiveId: 'TheRoadToRuin_457', title: 'The Road to Ruin (1934)', category: 'Classiques 18+', kind: 'movie', year: 1934, license: 'Domaine public', description: 'Film d’exploitation américain (1934) : un « avertissement moral » sur la jeunesse et la délinquance.' },
  { archiveId: 'Marihuana-the_Devils_Weed', title: 'Marihuana (1936)', category: 'Classiques 18+', kind: 'movie', year: 1936, license: 'Domaine public', description: 'Film de propagande anti-cannabis de 1936, classique du cinéma d’exploitation.' },
  { archiveId: 'reefer_madness1938', title: 'Reefer Madness (1938)', category: 'Classiques 18+', kind: 'movie', year: 1938, license: 'Domaine public', description: 'Le plus célèbre des films anti-marijuana (1936-1938), devenu culte par son outrance.' },
  { archiveId: 'The_Cocaine_Fiends', title: 'The Cocaine Fiends (1935)', category: 'Classiques 18+', kind: 'movie', year: 1935, license: 'Domaine public', description: 'Film d’avertissement (1935) sur la cocaïne, typique des « vice films » de l’époque.' },
];

// Assigne un ordre d’affichage stable et une clé unique par entrée.
DEFAULT_VOD.forEach((it, i) => {
  it.sort = i + 1;
  it.key = `archive:${it.archiveId}`;
});
