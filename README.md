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

## À vérifier avec votre backend

Les chemins et verbes HTTP viennent de l'APK. Les noms de champs d'envoi de fichiers (`content`, `image`/`video`, `media`, `caption`, `file`) et les valeurs de `purpose` (`VERIFY_EMAIL`, `PASSWORD_RESET`) sont déduits : tout est centralisé dans `src/lib/endpoints.ts` et les pages concernées.

## Nouveau dans cette mise à jour

- **Langue (i18n)** : `src/lib/i18n.ts` + `src/lib/locales/*.json` (fr/en/es/pt/ar pour l'instant — l'APK a 88 langues de ressources Android, pas directement réutilisables ici ; ajoute un fichier JSON par langue pour étendre). L'en-tête `X-Request-Lang` (vu dans le dex) est maintenant envoyé sur chaque appel API.
- **Notifications push (Firebase)** : `src/lib/firebase.ts` + `public/firebase-messaging-sw.js`, activable depuis Réglages. Nécessite `npm i` (ajoute `firebase`) et les variables `NEXT_PUBLIC_FIREBASE_*` dans `.env.local` — **remplace les identifiants Firebase par ceux de ton propre projet avant la prod** (voir la note dans `.env.example`), ceux trouvés dans `base.apk` appartiennent au projet `uniespace-6ee1d` d'origine.
- **Temps réel (Socket.IO)** : `src/lib/realtime.ts`, connexion automatique une fois connecté (variable `NEXT_PUBLIC_REALTIME_URL`). Les noms d'événements (`notification`, `message`, …) sont déduits des chemins `/socket.io`/`/engine.io` du dex, pas confirmés — à ajuster avec ton backend.
- **Appels (scaffold)** : `src/lib/calls.ts` pose la connexion WebSocket `/ws/calls/` + WebRTC et un bandeau d'appel entrant, mais le protocole exact de signalisation n'est pas visible dans les chaînes extraites. C'est une base à brancher, pas une implémentation terminée.

## Volontairement laissé de côté

- **Agrégateur de films/séries en streaming** (deep-link `uniespace://drama/...`, domaines `movieboxonline.net`, `french-streaming.tv`, `edge.narto-drama.com`, `h5.aoneroom.com` vus dans le dex) : je n'ai pas ajouté cette partie. Ce sont des sites de streaming de contenus très probablement non-licenciés, et construire un relais vers eux pose un problème de droit d'auteur — je préfère ne pas l'implémenter. La fonctionnalité TV en direct (M3U/HLS, chaînes légitimes) reste disponible.
- Connexion Google (Sign-In) : non ajoutée dans cette passe (nécessite ton propre client OAuth, pas celui de l'APK d'origine).
