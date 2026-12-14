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

## Pas encore porté

Appels audio/vidéo, streaming/drames, notifications push, connexion Google.
