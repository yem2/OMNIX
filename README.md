# Formulaire de connexion — emplacement corrigé

## Ce qui a changé par rapport à la fois précédente

1. **Chemins corrects** : tout se place sous `OMNIX-fusionne/src/...`, pas à
   la racine du dépôt.
2. **Rebranché sur votre vrai système d'auth** : `AuthForm.tsx` utilise
   maintenant `useAuth()` depuis `@/lib/auth` (login, register, et la
   double authentification/MFA déjà en place dans le projet), au lieu d'un
   système séparé. L'auto-connexion après inscription fonctionne parce que
   `register()` du projet le fait déjà en interne.

## Où copier, précisément (dans `OMNIX-fusionne/`)

```
src/app/login/page.tsx            → REMPLACE la page de connexion existante
src/app/login/login.module.css    → nouveau
src/components/auth/AuthForm.tsx           → nouveau dossier à créer
src/components/auth/AuthForm.module.css    → nouveau
src/components/auth/AuthLanding.tsx        → nouveau
src/components/auth/AuthLanding.module.css → nouveau
src/components/auth/PhoneField.tsx         → nouveau
src/components/auth/countryCodes.ts        → nouveau
```

Rien à toucher dans `src/lib/auth.tsx` — il est réutilisé tel quel.

## Un point à décider

`src/app/register/page.tsx` existe toujours séparément, avec l'ancien
style. Mon nouveau formulaire gère déjà l'inscription (onglet "Créer un
compte" sur la même page `/login`). Deux options :
- Rediriger `/register` vers `/login` (une ligne : `redirect('/login')`
  dans `src/app/register/page.tsx`).
- Laisser les deux pages coexister pour l'instant.

Dis-moi ce que tu préfères, ou fais le choix toi-même si c'est simple à
trancher de ton côté.
