# Backend OMNIX — reprise et sécurité

## Ce qui est inclus dans cette branche

Le backend de `origin/arena/0256f437-omnix` est maintenant présent sous `server/` et ses routes métier sont raccordées au catch-all Next.js `/api/*`. Les endpoints login/inscription/session sont gérés localement dans `src/lib/server/auth.ts`; les routes privées obtiennent leur utilisateur depuis un cookie de session OMNIX vérifié en base, jamais depuis un en-tête d'identité envoyé par le navigateur. Les anciennes identités et jetons ne sont pas repris.

Le pool PostgreSQL impose `sslmode=verify-full` et la validation de certificat, est borné, et le stockage backend ne bascule plus silencieusement en mémoire lorsque PostgreSQL est absent ou en panne. La mémoire est autorisée uniquement pour test explicitement activé. L'identité autonome et la signalisation ne délèguent plus à une API tierce; la signalisation reste volontairement fermée jusqu'à un mécanisme first-party adapté aux cookies HttpOnly.

## Données et migration

Les comptes OMNIX sont créés dans `omnix_accounts`, distincts des autres services. Pas de migration d'identités, de jetons, ni de comptes historiques. Les migrations backend existantes sont additives (`CREATE TABLE IF NOT EXISTS`) et les graines utilisent des inserts/versions; aucune commande `DROP`, troncature ou purge n'est ajoutée. Malgré cela, ne jamais connecter Preview à la base Production: les migrations et synchronisations de catalogue peuvent écrire dans la base sélectionnée.

L'environnement Vercel montre une intégration PostgreSQL/Neon déjà présente avec variables sensibles ciblées sur Preview et Production. Les valeurs de connexion n'ont pas été révélées ni utilisées; cette seule métadonnée ne prouve pas que les branches Neon sont isolées ni que les données actuelles résident dans la même base. Aucune migration ou requête n'a été exécutée sur Neon.

## Préparation Preview nécessaire

1. Dans Neon, confirmer le projet et la branche Preview dédiés, et que la branche Production n'est pas utilisée par les variables Preview. Si le compte n'a pas de branche Preview isolée, créer une branche de base distincte depuis un snapshot approprié; ne pas copier de données personnelles en clair dans un test public.
2. Dans les variables Vercel du projet `omnix-web`, associer `DATABASE_URL` Preview à la connexion pooled de cette branche (connexion nonpoolée seulement si l'outil de migration l'exige). Ne pas modifier les cibles Production.
3. Activer `OMNIX_ALLOW_SIGNUP=true` uniquement pour le déploiement Preview après isolement confirmé. Ne jamais l'activer pour Production par défaut.
4. Déployer la branche de travail en Preview, vérifier le nom de la base côté Neon avant d'envoyer la première requête applicative, puis tester création de compte, login, rotation refresh, logout, isolation CSRF, droits sociaux/admin et une panne DB simulée. Effectuer les tests de lecture/écriture sur données factices.
5. Mesurer la concurrence, les connexions Neon, les expirations et le comportement après redémarrage; vérifier les migrations sans suppression et faire une restauration depuis un point de restauration Preview.

## Bloqueurs avant toute publication

- Confirmation vérifiable de l'isolation de Neon Preview par rapport à Production.
- Compte de test OMNIX, sans données personnelles réelles.
- Fournisseur e-mail pour récupération de compte et vérification; MFA non implémentée dans ce socle.
- Revue des autorisations et tests d'intégration de chaque route métier; l'intégration du routeur ne signifie pas qu'un audit de toutes les autorisations est terminé.
- Validation explicite avant tout changement Production ou fusion/publication.

Le build local Next.js passe. Sans accès sécurisé à une connexion Neon Preview identifiée et vérifiable, aucune requête SQL, migration, déploiement ou opération sur une base n'est faite depuis ce dépôt.
