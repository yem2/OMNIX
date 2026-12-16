# Chaînes TV – côté serveur

## Backend natif OMNIX (recommandé)
- `server/store.mjs`      : stockage des chaînes (Postgres `tv_channels` si `DATABASE_URL`, sinon mémoire).
- `server/router.mjs`     : `GET /omnix/tv/live/channels?group=…`, `POST /omnix/tv/live/resolve { playUrl, quality }`
  → `{ url, quality, id, name, relay? }` (`relay` = chemin `/stream?u&e&s` signé HMAC si `STREAM_SECRET` est défini) ;
  admin : `GET|POST|DELETE /omnix/admin/channels`, `POST /omnix/admin/channels/bulk` (M3U), `PATCH|DELETE /omnix/admin/channels/:id`.
  Refuse localhost / adresses privées (anti-SSRF, mêmes règles que `src/lib/ssrf.ts`).
- `src/app/omnix/tv/[[...path]]/route.ts` : route handler Next (Vercel) qui sert ces endpoints sous `/omnix/*`.
- `/admin` (section « Chaînes TV en direct ») : ajout, import M3U/M3U8, activation, suppression.
- `src/lib/sign.ts`       : signature HMAC-SHA256 (STREAM_SECRET), validité 6 h — `relay = /stream?u=<url>&e=<exp>&s=<hmac>`.

## Catalogue par défaut (lecture immédiate)
- `server/channels-default.mjs` : chaînes publiques (Euronews FR/EN, Africanews, Africa 24, France 24 FR/EN/AR/ES, DW EN/DE/AR/ES/RU, CGTN) — flux libres édités par leurs diffuseurs.
- `store.ensureSeeded()` : au premier démarrage, si `tv_channels` est vide, insère ce catalogue **une seule fois**
  (marqueur `settings.channels_seeded`). Après un vidage volontaire dans `/admin`, la liste n'est pas re-remplie.
  Pour re-semer : supprimer le marqueur ou vider la table `tv_channels` et redémarrer la fonction.

## Lecture directe et repli relais
- Ordre essayé par `Player.tsx` : **direct** (hls.js) → **relais signé `/stream?u&e&s`** (`relay` renvoyé par `tv/live/resolve`)
  → `proxy` (`/stream/sign` / `NEXT_PUBLIC_RELAY_URL`) → reconnexion avec nouvelle URL et qualité dégradée.
- Un flux `http://` (injouable sur un site https) part directement sur le relais (le backend fournit alors
  un `relay` signé) ; si `STREAM_SECRET` est absent, `relay` est omis et le direct reste utilisé.
- `/stream` est implémenté avec `node:http(s)` (aucune dépendance `undici`) : il suit jusqu'à 4 redirections,
  réécrit les `.m3u8` (y compris `URI="…"` des pistes audio/sous-titres) et relaie les segments avec Range.
- Limite Vercel Hobby : une fonction serverless est coupée à 10 s ; le direct reste prioritaire, le relais sert
  de secours. Pour un live 24/7 passer par `server/relay.mjs` + `NEXT_PUBLIC_RELAY_URL`.

## Relais signé (extrait omnix-web)
- `src/app/stream/route.ts`      : relais de flux signé (GET /stream?u&e&s). Suit 4 redirections max, réécrit les playlists HLS (.m3u8) pour que chaque segment repasse par le relais, gère Range, épingle l'IP publique (`pinnedFetch`, anti-DNS-rebinding).
- `src/app/stream/sign/route.ts` : POST /stream/sign, signe une URL de flux. Vérifie le jeton de l'utilisateur auprès du backend (`API_ORIGIN/api/users/me`).
- `src/lib/sign.ts`              : signature HMAC-SHA256 (STREAM_SECRET), validité 6 h.
- `src/lib/ssrf.ts`              : refuse localhost, réseaux privés, protocoles non http(s).
- `server/relay.mjs`             : relais autonome 24/7 (`/proxy?u=…`), même logique anti-SSRF, pour les flux live hors Vercel (`NEXT_PUBLIC_RELAY_URL`).
- `next.config.mjs`              : rewrite /api/* vers le backend (API_ORIGIN).
- `.env.example`                 : API_ORIGIN, NEXT_PUBLIC_MEDIA_ORIGIN, STREAM_SECRET (`openssl rand -hex 32`).

## Côté lecture (client)
- `src/lib/stream.ts` (appel de /stream/sign ou NEXT_PUBLIC_RELAY_URL), `src/lib/m3u.ts` (parseur M3U), `src/components/Player.tsx` (hls.js, direct, relais auto, reconnexion), `src/app/iptv/page.tsx` (page TV), `src/lib/endpoints.ts` + `api.ts` + `auth.tsx` + `types.ts` (appels API, dont `tv/live/channels` et `tv/live/resolve`), CSS du lecteur dans `globals.css`/`extra.css`.

## Pour l'adapter à une autre application
1. Copier `src/app/stream/**` et `src/lib/{sign,ssrf}.ts`, définir `STREAM_SECRET`.
2. Dans `stream/sign/route.ts`, remplacer la vérification `/api/users/me` par l'authentification de votre application.
3. Si votre application n'est pas Next.js, la logique tient dans ces 4 fichiers (Node 18+, `fetch`, `crypto`, `dns`).
4. `npm install` (dépend de `next`, `react`, `hls.js`).

## Note
`layout.tsx` de l'extrait d'origine était simplifié (sans Nav ni branding) ; dans OMNIX, le layout complet est conservé. `useRequireAuth` redirige vers `/login`.

## Logos des chaînes
- Chaque entrée de `DEFAULT_CHANNELS` porte un `logo` (URL HTTPS de l'image ; 107/108 chaînes — G-eye TV sans logo).
- `CATALOG_VERSION = 7` + `CATALOG_LOGO_FIXES` : `applyCatalogFixes()` applique les logos aux bases déjà semées
  (idempotent, une fois par version). Le logo est exposé par `/omnix/tv/live/channels`, `/omnix/tv/my-channels`
  et `/omnix/tv/status`.
- Repli dans l'interface (`/iptv`) : si le logo manque ou échoue à charger, une pastille colorée affiche les
  initiales de la chaîne (couleur dérivée du nom) — la chaîne reste identifiable.

## Demandes de chaînes traitées par le SaaS (chaîne envoyée dans le compte)
- `POST /omnix/tv/requests { channelName, requestedUrl?, note?, language? }` (tout utilisateur connecté).
  - Si la chaîne existe déjà (URL ou nom, tolérant aux accents/« (…) ») : la demande est **immédiatement acceptée**
    (`status: 'approved', accepted: true`) et la chaîne apparaît dans « Mes chaînes ».
  - Sinon la demande est `pending` ; OMNIX la traite :
    - `PUT /omnix/admin/channel-requests/:id { status: 'approved', url }` crée la chaîne live (ou réutilise l'existante)
      et lie `channel_requests.channel_id` ; le demandeur l'obtient via `GET /omnix/tv/my-channels`
      (table `tv_channels.owner_id`, colonnes `channel_requests.processed_at/channel_id`).
    - `POST /omnix/admin/channels { name, playUrl, … }` accepte automatiquement toute demande `pending` dont le nom
      correspond.
  - `GET /omnix/tv/requests` : suivi de SES demandes (statut, message). `GET /omnix/tv/my-channels` : chaînes
    personnelles + chaînes issues de ses demandes acceptées.
- Catalogue public (`GET /omnix/tv/live/channels` sans `ownerId`) : chaînes globales uniquement ; avec
  l'utilisateur courant : globales + ses chaînes personnelles.
- Le catalogue public `/omnix/tv/status` expose `logo`.

## Musique, actualités, marketplace, communautés, stockage, appels
- `GET /omnix/music/items` (catalogue `music_items`, seed `DEFAULT_MUSIC`), `GET /omnix/music/items/:id/tracks`,
  `POST /omnix/music/items/:id/resolve { track? }` — pistes MP3 réelles résolues par `server/archive-audio.mjs`
  (Musopen, Live Music Archive, LibriVox ; cache 6 h). Admin : `GET|POST|DELETE /omnix/admin/music`.
- `GET /omnix/news/items?rubrique&source&q` — agrégat RSS public (Africanews, RFI Afrique, France 24, BBC Afrique), cache 10 min.
- `GET|POST /omnix/market/listings`, `GET|PUT|DELETE /omnix/market/listings/:id` (collection `omnix_docs` `market`).
- `GET|POST /omnix/communities/items`, `GET|DELETE /omnix/communities/items/:id`, `POST|DELETE …/join`,
  `GET|POST …/posts` (collection `communities`).
- `GET|POST /omnix/files/items`, `GET|PUT|DELETE /omnix/files/items/:id(+/download)` — stockage personnel (1,5 Mo/fichier,
  quota 20 Mo, base64 dans `omnix_docs` `files`, propriétaire vérifié).
- Signalisation d'appels sans WebSocket : `POST /omnix/calls/start`, `GET /omnix/calls/incoming`,
  `GET|DELETE /omnix/calls/:id`, `POST /omnix/calls/:id/{accept,answer,ice,decline,hangup}` (collection `calls`).
  Le client (`src/lib/calls.tsx`) utilise ce relais par polling ~1,2 s automatiquement quand
  `NEXT_PUBLIC_REALTIME_URL` n'est pas défini ; le WebSocket `/ws/calls` reste prioritaire s'il est configuré.
