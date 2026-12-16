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
