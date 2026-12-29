# Formulaire de connexion / inscription — OMNIX

## Ce qui est livré

```
app/login/page.tsx                          page complète (landing + formulaire)
app/login/login.css                         jetons de design (palette violet/bleu)
components/auth/AuthLanding.tsx(+.module.css)   colonne de gauche : explique l'app
components/auth/AuthForm.tsx(+.module.css)      le formulaire lui-même
components/auth/PhoneField.tsx              champ téléphone + sélecteur de pays
components/auth/countryCodes.ts             liste des indicatifs (Cameroun +237 par défaut)
lib/auth-client.ts                          appelle /api/auth/login et /api/auth/register
```

## Comment chaque demande a été traitée

- **Landing qui explique l'app** : colonne de gauche (`AuthLanding`), visible dès
  l'arrivée sur la page, avant même de remplir quoi que ce soit.
- **Champs alignés et de même taille** : tous les inputs (texte, mot de passe,
  téléphone) partagent la même hauteur (`--field-h: 50px`) et la même largeur
  à 100% de leur colonne — garanti par une seule règle CSS (`.input`,
  `.phoneRow`) appliquée partout.
- **On sait quoi remplir et à quel moment** : chaque champ a un libellé
  au-dessus (jamais seulement un placeholder qui disparaît), un indice sous
  le champ téléphone qui rappelle le format attendu, et le formulaire
  n'affiche les champs d'inscription (nom d'utilisateur, téléphone) que dans
  l'onglet "Créer un compte" — pas de champs inutiles à l'écran.
- **Connexion automatique après inscription** : `register()` dans
  `auth-client.ts` stocke directement le jeton renvoyé par l'API, puis
  `AuthForm` redirige immédiatement vers `/`, sans repasser par l'écran de
  connexion.
- **Indicatif +237 (Cameroun) par défaut, au lieu de +225** : voir
  `countryCodes.ts`, `DEFAULT_COUNTRY` est le Cameroun. Le sélecteur permet
  de choisir parmi 12 pays (ouvert à en ajouter d'autres).
- **Message d'erreur téléphone cohérent avec le pays choisi** :
  `validatePhone()` compare la longueur du numéro à ce qui est attendu pour
  le pays sélectionné, et affiche *"Un numéro {pays} doit compter {n}
  chiffres après {indicatif}"* — jamais un message générique qui mentionnerait
  un mauvais pays.
- **Expérience allégée** : un seul écran, bascule connexion/inscription sans
  rechargement, aucun champ superflu, validation inline au lieu de pop-ups
  bloquantes, bouton désactivé pendant l'envoi plutôt qu'un rechargement de
  page.

## Installation

1. Copier les fichiers dans ton projet en respectant l'arborescence ci-dessus.
2. Appliquer `CORRECTIF-register-route-phone.diff` (ajoute le téléphone à
   l'inscription — la colonne `phone` existe déjà sur Neon).
3. Vérifier que `/api/auth/login` et `/api/auth/register` répondent bien
   `{ accessToken, user }` — c'est le contrat attendu par `auth-client.ts`.

## Prochaines étapes possibles

- Validation du téléphone par SMS (code à usage unique) avant de finaliser
  l'inscription, si tu veux garantir que le numéro existe vraiment.
- "Mot de passe oublié" (pas encore dans ce formulaire).
- Connexion via un fournisseur externe (Google, etc.) si souhaité plus tard.
