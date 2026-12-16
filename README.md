# OMNIX – The Digital Universe (Jores)

Application web progressive (PWA) : réseau social, reels, messages, stories et TV en direct.
Auteur : **YEMTE NOUBISSIE JORES**. Next.js 14 (App Router) + TypeScript, installable sur téléphone, tablette et ordinateur.

## Démarrer

```bash
npm install
cp .env.example .env.local
npm run dev
```

Variables : `API_ORIGIN`, `NEXT_PUBLIC_MEDIA_ORIGIN`, `STREAM_SECRET` (chaîne aléatoire, `openssl rand -hex 32`).
Déploiement : pousser sur GitHub, importer le dépôt dans Vercel, renseigner ces variables.

## TV en direct

Chaînes de l'API (`tv/live/channels` + `tv/live/resolve`) et playlists M3U/M3U8 importées. Lecture HLS calée sur le bord du direct (badge « EN DIRECT », bouton « Revenir au direct », reprise automatique après coupure). Si le navigateur bloque un flux (http ou CORS), le lecteur bascule sur un relais serveur signé (`/stream`) qui refuse les adresses privées.

## Super Admin & messagerie auto-hébergées (OMNIX)

Le frontend proxie `/api/*` vers `unie.space` (origine d'origine), mais celle-ci ne gère
pas la création de conversation (`Cannot POST /api/messages/conversations`). OMNIX intercepte
désormais `/api/messages/*` et `/api/admin/*` et les sert via son propre backend :

- `server/api.mjs` — petit serveur Node (HTTP, sans framework) : messagerie (conversations,
  messages, pièces jointes, épingler/archiver/lu, groupes) + Super Admin (stats, utilisateurs,
  annonces, paramètres).
- Base de données : **Postgres** si `DATABASE_URL` est défini (via `pg`), sinon **stockage en
  mémoire** (démo, perdu au redémarrage). Les tables sont créées automatiquement au démarrage.
- Lancement : `npm run omnix-api` (écoute sur `:4000` par défaut). En prod, lance-le côté
  serveur (comme `server/relay.mjs` et `server/signaling.mjs`) et renseigne `OMNIX_API_URL`
  (build) + `ADMIN_USER_IDS` (sécurité du `/admin`).
- Le serveur identifie l'utilisateur via l'en-tête `X-User-Id` envoyé par le frontend
  (dérivé de la session unie.space côté client), sans avoir à décoder le JWT.

## À vérifier avec votre backend

Les chemins et verbes HTTP viennent de l'APK. Les noms de champs d'envoi de fichiers (`content`, `image`/`video`, `media`, `caption`, `file`) et les valeurs de `purpose` (`VERIFY_EMAIL`, `PASSWORD_RESET`) sont déduits : tout est centralisé dans `src/lib/endpoints.ts` et les pages concernées.

## Nouveau dans cette mise à jour

- **Langue (i18n)** : `src/lib/i18n.ts` + `src/lib/locales/*.json` (fr/en/es/pt/ar pour l'instant — l'APK a 88 langues de ressources Android, pas directement réutilisables ici ; ajoute un fichier JSON par langue pour étendre). L'en-tête `X-Request-Lang` (vu dans le dex) est maintenant envoyé sur chaque appel API.
- **Notifications push (Firebase)** : `src/lib/firebase.ts` + `public/firebase-messaging-sw.js`, activable depuis Réglages. Nécessite `npm i` (ajoute `firebase`) et les variables `NEXT_PUBLIC_FIREBASE_*` dans `.env.local` — **remplace les identifiants Firebase par ceux de ton propre projet avant la prod** (voir la note dans `.env.example`), ceux trouvés dans `base.apk` appartiennent au projet `uniespace-6ee1d` d'origine.
- **Temps réel (Socket.IO)** : `src/lib/realtime.ts`, connexion automatique une fois connecté (variable `NEXT_PUBLIC_REALTIME_URL`). Les noms d'événements (`notification`, `message`, …) sont déduits des chemins `/socket.io`/`/engine.io` du dex, pas confirmés — à ajuster avec ton backend.
- **Appels (scaffold)** : `src/lib/calls.ts` pose la connexion WebSocket `/ws/calls/` + WebRTC et un bandeau d'appel entrant, mais le protocole exact de signalisation n'est pas visible dans les chaînes extraites. C'est une base à brancher, pas une implémentation terminée.

## Films & séries (nouveau — catalogue légal, pas de streaming)

- `src/app/films/page.tsx` + `src/app/films/[type]/[id]/page.tsx` : tendances, recherche, fiche détail (affiche, synopsis, note, casting via genres) et section **« Où regarder »** listant les plateformes légales (abonnement/location/achat) renvoyées par TMDB/JustWatch pour la région, avec lien vers la page TMDB complète.
- Backend : `src/app/api/tmdb/[...path]/route.ts`, un proxy serveur qui ajoute `TMDB_API_KEY` (clé gratuite sur themoviedb.org, gardée côté serveur — jamais `NEXT_PUBLIC_`). Ce proxy est résolu par Next avant la réécriture générique `/api/:path*` → `API_ORIGIN`, donc pas de conflit avec le backend OMNIX.
- **OMNIX ne diffuse aucun flux vidéo de film/série** : c'est un catalogue/découverte, pas un lecteur. Voir la section suivante pour le pourquoi.

## TV en direct — renforcée

- Favoris (❤️ sur chaque chaîne, persistés en local, remontés en tête de liste) et bouton « Reprendre » pour relancer la dernière chaîne regardée.

## Volontairement laissé de côté

- **Agrégateur de films/séries en streaming non-licencié** (deep-link `uniespace://drama/...`, domaines `movieboxonline.net`, `french-streaming.tv`, `edge.narto-drama.com`, `h5.aoneroom.com` vus dans le dex) : non implémenté et ne le sera pas dans ce dépôt — ce sont des sites qui diffusent très probablement des contenus protégés sans licence, et relayer leurs flux pose un problème de droit d'auteur. La page « Films & séries » ci-dessus couvre la découverte légale ; la TV en direct (M3U/HLS, chaînes que tu fournis toi-même) reste le seul lecteur vidéo de l'app.
- Connexion Google (Sign-In) : non ajoutée dans cette passe (nécessite ton propre client OAuth, pas celui de l'APK d'origine).
