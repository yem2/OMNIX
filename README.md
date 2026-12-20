# OMNIX – The Digital Universe (Jores)

Application web progressive (PWA) : réseau social, reels, messages, stories et TV en direct.
Auteur : **YEMTE NOUBISSIE JORES**. Next.js 16 (App Router) + React 19 + TypeScript, installable sur téléphone, tablette et ordinateur.

## Démarrer

```bash
npm install
cp .env.example .env.local
npm run dev
```

Le frontend n'inclut pas le backend ni le schéma de base. Sans `API_ORIGIN` dédié, les appels API restent locaux et échouent sans backend ; l'origine tierce historique est explicitement bloquée. En production, configure uniquement l'origine HTTPS de ton propre backend et `STREAM_SECRET` dans le coffre Vercel. Ne renseigne pas `NEXT_PUBLIC_MEDIA_ORIGIN` vers un service tiers non contrôlé. Les previews ne doivent pointer que vers un backend et une base de test distincts.

## TV en direct

Chaînes de l'API (`tv/live/channels` + `tv/live/resolve`) et playlists M3U/M3U8 importées. Lecture HLS calée sur le bord du direct (badge « EN DIRECT », bouton « Revenir au direct », reprise automatique après coupure). Si le navigateur bloque un flux (http ou CORS), le lecteur bascule sur un relais serveur signé (`/stream`) qui refuse les adresses privées.

## À vérifier avec votre backend

Les chemins et verbes HTTP viennent de l'APK. Les noms de champs d'envoi de fichiers (`content`, `image`/`video`, `media`, `caption`, `file`) et les valeurs de `purpose` (`VERIFY_EMAIL`, `PASSWORD_RESET`) sont déduits : tout est centralisé dans `src/lib/endpoints.ts` et les pages concernées.

## Nouveau dans cette mise à jour

- **Langue (i18n)** : `src/lib/i18n.ts` + `src/lib/locales/*.json` (fr/en/es/pt/ar pour l'instant — l'APK a 88 langues de ressources Android, pas directement réutilisables ici ; ajoute un fichier JSON par langue pour étendre). L'en-tête `X-Request-Lang` (vu dans le dex) est maintenant envoyé sur chaque appel API.
- **Notifications push** : désactivées jusqu'à la configuration d'un fournisseur contrôlé par OMNIX. Le worker push historique a été neutralisé ; aucun SDK ni identifiant Firebase tiers n'est livré.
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
