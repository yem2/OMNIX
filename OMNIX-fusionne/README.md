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

## Installation Docker et écrans adaptatifs

Docker sert à construire et exécuter OMNIX sur un serveur ou un ordinateur équipé de Docker ; il ne s’installe pas automatiquement sur les téléphones/tablettes des visiteurs. Les visiteurs utilisent l’application web responsive/PWA dans leur navigateur, quel que soit le format d’écran. Pour lancer le conteneur :

```bash
cp .env.example .env
# Renseigner au minimum les paramètres de production nécessaires dans .env
# (ADMIN_USER_IDS, DATABASE_URL, STREAM_SECRET, API_ORIGIN selon votre configuration).
docker compose up --build -d
```

L’interface écoute sur `http://localhost:3000` par défaut. Définir `OMNIX_PORT` pour choisir un autre port. `docker compose logs -f omnix` affiche les journaux et `docker compose down` arrête le service. Les secrets ne doivent pas être ajoutés à l’image ni commités. Pour une installation publique, exposer le service via HTTPS avec un reverse proxy et fournir une base PostgreSQL persistante ; sans `DATABASE_URL`, le mode mémoire n’est pas persistant.

## TV en direct

Les chaînes sont désormais servies **nativement par OMNIX** (`/omnix/tv/*`, stockage Postgres via `DATABASE_URL` ou mémoire en démo) et se gèrent depuis `/admin` (section « Chaînes TV en direct ») : ajout unitaire (nom, groupe, logo, URL du flux) ou import d'une playlist M3U/M3U8 (texte ou fichier, doublons ignorés), activation/désactivation, suppression. Endpoints : `GET /omnix/tv/live/channels?group=…` → `{ items: [{ id, name, group, logo, playUrl }] }`, `POST /omnix/tv/live/resolve { playUrl, quality }` → `{ url, quality, id, name }` ; côté admin : `GET|POST|DELETE /omnix/admin/channels`, `POST /omnix/admin/channels/bulk`, `PATCH|DELETE /omnix/admin/channels/:id`.

Playlists M3U/M3U8 importées côté lecteur aussi. Lecture HLS calée sur le bord du direct (badge « EN DIRECT », bouton « Revenir au direct », reprise automatique après coupure). Si le navigateur bloque un flux (http ou CORS), le lecteur bascule sur un relais serveur signé (`/stream`) qui refuse les adresses privées.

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

- **Langue (i18n)** : `src/lib/i18n.tsx` + `src/lib/locales/*.json` (fr/en/es/pt/ar pour l'instant — l'APK a 88 langues de ressources Android, pas directement réutilisables ici ; ajoute un fichier JSON par langue pour étendre). L'en-tête `X-Request-Lang` (vu dans le dex) est maintenant envoyé sur chaque appel API.
- **Notifications push (Firebase)** : `src/lib/firebase.ts` + `public/firebase-messaging-sw.js`, activable depuis Réglages. Nécessite `npm i` (ajoute `firebase`) et les variables `NEXT_PUBLIC_FIREBASE_*` dans `.env.local` — **remplace les identifiants Firebase par ceux de ton propre projet avant la prod** (voir la note dans `.env.example`), ceux trouvés dans `base.apk` appartiennent au projet `uniespace-6ee1d` d'origine.
- **Temps réel (Socket.IO)** : `src/lib/realtime.tsx`, connexion automatique une fois connecté (variable `NEXT_PUBLIC_REALTIME_URL`). Les noms d'événements (`notification`, `message`, …) sont déduits des chemins `/socket.io`/`/engine.io` du dex, pas confirmés — à ajuster avec ton backend.
- **Appels (scaffold)** : `src/lib/calls.tsx` pose la connexion WebSocket `/ws/calls/` + WebRTC et un bandeau d'appel entrant, mais le protocole exact de signalisation n'est pas visible dans les chaînes extraites. C'est une base à brancher, pas une implémentation terminée.

## Volontairement laissé de côté

- **Agrégateur de films/séries en streaming** (deep-link `uniespace://drama/...`, domaines `movieboxonline.net`, `french-streaming.tv`, `edge.narto-drama.com`, `h5.aoneroom.com` vus dans le dex) : je n'ai pas ajouté cette partie. Ce sont des sites de streaming de contenus très probablement non-licenciés, et construire un relais vers eux pose un problème de droit d'auteur — je préfère ne pas l'implémenter. La fonctionnalité TV en direct (M3U/HLS, chaînes légitimes) reste disponible.
- Connexion Google (Sign-In) : non ajoutée dans cette passe (nécessite ton propre client OAuth, pas celui de l'APK d'origine).

## Fonctionnalités ajoutées depuis l'APK (mise à jour 3)

Chemins d'API vérifiés dans le dex (`src/lib/endpoints.ts`, ceux marqués « ? » ont un verbe ou des champs déduits) :

- **Commentaires** sur publications et reels (liste, ajout, j'aime, suppression, signalement) : `components/Comments.tsx`.
- **Publications** : enregistrer, supprimer ses posts, partager, signaler, hashtags cliquables (`/tag/[tag]`), page **Enregistrés et aimés** (`/saved`).
- **Recherche d'utilisateurs** (`search/users`) dans Explorer.
- **Reels** : commentaires, enregistrer, republier, comptage des vues.
- **Messagerie** : onglets Discussions / Demandes / Archivées, groupes (création, renommer, quitter), épingler, archiver, lu / non lu, accepter ou refuser une demande, messages éphémères, pièces jointes, réponse à un message (double-clic), badge de messages non lus.
- **Activité et visiteurs** (`/activity`), **Certification** (`/certification`), **Support** (`/support`), ping de présence (`users/me/heartbeat`).

Non repris : l'agrégateur de films/séries (`drama/*`, `narto/*`, `streaming/social/*`, voir plus haut), la connexion Google (`auth/google/link`, nécessite ton propre client OAuth), la recherche de lieux et les GIF (`gifs/*`, `places/search`) qui dépendent de services tiers non documentés dans l'APK.

## Backend propre : comptes sur Postgres (Neon)

Par défaut, l'inscription, la connexion et le profil passent par l'API d'origine (`unie.space`). Pour héberger ton propre backend :

1. Crée une base Postgres sur Neon et copie l'URL de connexion (avec `?sslmode=require`).
2. Dans les variables d'environnement Vercel (jamais dans le dépôt), renseigne :
   - `DATABASE_URL` : l'URL Neon ;
   - `AUTH_SECRET` : `openssl rand -hex 32` ;
   - `OMNIX_AUTH=local` et `NEXT_PUBLIC_OMNIX_AUTH=local`.
3. Redéploie. Les tables (`omnix_accounts`, `omnix_sessions`, `omnix_media`) sont créées automatiquement.

Routes : `POST /omnix/auth/register|login|refresh|logout`, `GET|PATCH /omnix/users/me`, `GET /omnix/users/:id`, `POST /omnix/users/me/avatar|cover` (multipart, n'importe quel nom de champ), `GET /omnix/media/:id`.

Tests : `npm run test:server` (PGlite, sans réseau, 31 cas). Jetons d'accès de 15 minutes, jetons de rafraîchissement de 30 jours, rotation à chaque usage.

Lot 2 (réseau social, `server/social.mjs`) : fil (`feed`, pagination par curseur), publications (texte et image ; vidéo refusée en 501), likes, sauvegardes, « aimés » / « enregistrés », commentaires (activables/désactivables, likes, suppression par l'auteur ou l'auteur de la publication), abonnements et compteurs, suggestions, recherche de comptes, blocages (masquent les contenus dans les deux sens), signalements.

Garde-fous et détails de fonctionnement :
- **Fil** : les comptes suivis passent en premier, puis les autres publications publiques (curseur à 3 champs, sans doublon).
- **Suppression** : une publication supprimée disparaît du fil et son image est effacée de la base, sauf si un avatar ou une couverture l'utilise encore.
- **Photos de publication** : redimensionnées et compressées côté navigateur (JPEG ≤ 3,5 Mo), ce qui reste sous la limite de 4,5 Mo des fonctions Vercel.
- **Anti-force brute** : 5 échecs de connexion par adresse e-mail et 30 par adresse IP en 15 minutes (réponse 429). Le compteur d'e-mail se réinitialise à la prochaine connexion réussie. Limite connue : un attaquant peut bloquer temporairement un compte connu pendant 15 minutes.
- **Messagerie** : branchée sur les comptes propres (conversations, messages, non lus, lecture), testée en HTTP réel.

**Pas encore couvert** par le backend propre : reels, stories, notifications, activité et visiteurs, publication de vidéos (demande un stockage objet : Vercel Blob, Cloudflare R2 ou S3), vérification e-mail et double authentification (TOTP). Ces appels continuent d'aller vers l'API d'origine ou renvoient 404 tant qu'ils ne sont pas implémentés.
