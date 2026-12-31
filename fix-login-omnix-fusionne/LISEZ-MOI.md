# Pourquoi rien n'a changé (et comment corriger)

## La cause

Le site en production (`omnix-web-chi.vercel.app`) est construit par Vercel **depuis la
branche `main`**, et **depuis le commit « fusion », l'application ne se trouve plus à la
racine du dépôt : elle est dans le dossier `OMNIX-fusionne/`**.

Or les fichiers que tu as uploadés le 31/12 sont arrivés **à la racine du dépôt** :

```
src/app/login/page.tsx              ← racine (non compilé)
src/components/auth/AuthForm.tsx    ← racine (non compilé)
app/login/page.tsx                  ← racine (non compilé)
components/auth/...                 ← racine (non compilé)
lib/auth-client.ts                  ← racine (non compilé)
```

Vercel ne compile que `OMNIX-fusionne/`. Ces fichiers sont donc tout simplement **absents du
build** : le déploiement s'est bien terminé (READY), mais avec le ancien `/login`.
D'où « aucun changement ».

Preuves vérifiées :
- Déploiement Vercel de `main` (commit `33befc3`, 31/12 13:41) → `READY / PROMOTED`.
- Le site live sert `OMNIX-fusionne/src/app/robots.ts` et `sitemap.xml` (routes `/games`,
  `/vod`, `/news`… qui n'existent que dans `OMNIX-fusionne`).
- `/login` sur le site live affiche bien l'ancien formulaire.

## La correction

Les fichiers doivent être placés **dans `OMNIX-fusionne/`** sur la branche `main` :

```
OMNIX-fusionne/src/app/login/page.tsx            (écrase l'existant)
OMNIX-fusionne/src/app/login/login.module.css    (nouveau)
OMNIX-fusionne/src/components/auth/AuthForm.tsx
OMNIX-fusionne/src/components/auth/AuthForm.module.css
OMNIX-fusionne/src/components/auth/AuthLanding.tsx
OMNIX-fusionne/src/components/auth/AuthLanding.module.css
OMNIX-fusionne/src/components/auth/PhoneField.tsx
OMNIX-fusionne/src/components/auth/countryCodes.ts
```

Les fichiers sont déjà rassemblés ici, avec le bon chemin :
`fix-login-omnix-fusionne/OMNIX-fusionne/src/…`

## Étapes sur GitHub (branche `main`)

1. Sur GitHub, ouvre le dépôt `yem2/OMNIX` → dossier `OMNIX-fusionne` → `src` → `components`.
2. Crée le dossier `auth` (bouton **Add file → Create new file**, nom du fichier :
   `OMNIX-fusionne/src/components/auth/AuthForm.tsx`, colle le contenu, valide).
3. Une fois le dossier `auth` créé, va dedans et utilise **Add file → Upload files** pour y
   déposer les 5 autres fichiers (`AuthForm.module.css`, `AuthLanding.tsx`,
   `AuthLanding.module.css`, `PhoneField.tsx`, `countryCodes.ts`).
4. Va dans `OMNIX-fusionne/src/app/login/` et **upload `page.tsx` + `login.module.css`**
   (écrase `page.tsx`).
5. Pousse / valide sur `main` → Vercel redéploie automatiquement (environ 1 min).

## Optionnel

- Supprimer les doublons laissés à la racine (`app/`, `components/`, `lib/`, `src/`,
  `CORRECTIF-register-route-phone.diff`) : ce ne sont que des résidus, jamais compilés.
- `OMNIX-fusionne/src/app/register/page.tsx` reste l'ancienne page d'inscription. Soit on
  le redirige vers `/login` (une ligne : `redirect('/login')`), soit on le laisse.

## Note sur cette session

Cette session Arena est rattachée à la branche `arena/131ee7b7-omnix` : je ne peux pas
pousser sur `main`. Les fichiers ci-dessus sont prêts à être déposés à l'endroit indiqué.
