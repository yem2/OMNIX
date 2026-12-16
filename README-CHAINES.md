# Chaînes TV – côté serveur (extrait d'omnix-web)

## Côté serveur (le cœur)
- `src/app/stream/route.ts`      : relais de flux signé (GET /stream?u&e&s). Suit 4 redirections max, réécrit les playlists HLS (.m3u8) pour que chaque segment repasse par le relais, gère Range.
- `src/app/stream/sign/route.ts` : POST /stream/sign, signe une URL de flux. Vérifie le jeton de l'utilisateur auprès du backend (`API_ORIGIN/api/users/me`).
- `src/lib/sign.ts`              : signature HMAC-SHA256 (STREAM_SECRET), validité 6 h.
- `src/lib/ssrf.ts`              : refuse localhost, réseaux privés, protocoles non http(s).
- `next.config.mjs`              : rewrite /api/* vers le backend (API_ORIGIN).
- `.env.example`                 : API_ORIGIN, NEXT_PUBLIC_MEDIA_ORIGIN, STREAM_SECRET (`openssl rand -hex 32`).

## Côté lecture (client)
- `src/lib/stream.ts` (appel de /stream/sign), `src/lib/m3u.ts` (parseur M3U), `src/components/Player.tsx` (hls.js, direct, relais auto), `src/app/iptv/page.tsx` (page TV), `src/lib/endpoints.ts` + `api.ts` + `auth.tsx` + `types.ts` (appels API, dont `tv/live/channels` et `tv/live/resolve`), CSS du lecteur dans `globals.css`/`extra.css`.

## Pour l'adapter à une autre application
1. Copier `src/app/stream/**` et `src/lib/{sign,ssrf}.ts`, définir `STREAM_SECRET`.
2. Dans `stream/sign/route.ts`, remplacer la vérification `/api/users/me` par l'authentification de votre application.
3. Si votre application n'est pas Next.js, la logique tient dans ces 4 fichiers (Node 18+, `fetch`, `crypto`, `dns`).
4. `npm install` (dépend de `next`, `react`, `hls.js`).

## Note
`layout.tsx` est simplifié (sans Nav ni branding). `useRequireAuth` redirige vers `/login` : ajoutez votre page de connexion ou adaptez `src/lib/auth.tsx`.
