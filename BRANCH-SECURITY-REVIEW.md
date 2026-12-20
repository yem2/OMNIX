# Revue sécurité et consolidation des branches OMNIX

Audit lecture seule des références GitHub présentes le 20 décembre 2026. Aucun secret ou contenu de valeur de variable n'est reproduit ici.

## Branches / PR

- `main` est sur `1079bb6`.
- `arena/0256f437-omnix` descend de `main` et ajoute une implémentation serveur (`server/*.mjs`), des route handlers `/omnix/*`, une intégration PostgreSQL `pg` et des écrans supplémentaires. Sa différence avec `main` est très large : 229 fichiers, avec de nombreuses suppressions d'artefacts d'extraction APK et de copies de composants. Ce n'est pas une fusion triviale.
- `arena/0ac01e29-omnix` et `arena/82dc7f46-omnix` n'ont pas d'ancêtre commun trouvé avec `main` ou `arena/0256f437-omnix`. Leurs PR ouvertes (#1 et #2) sont marquées `CONFLICTING` par GitHub.
- La branche active de cette session reste `arena/6a5424ff-omnix`. Ce rapport ne modifie aucune branche GitHub et ne fusionne aucune PR.

## Points bloquants trouvés dans le backend candidat `arena/0256f437-omnix`

1. **Dépendance d'identité vers le service interdit** : `server/identity.mjs` utilise une origine API externe par défaut et appelle `/api/users/me` pour établir l'identité. La supprimer sans remplacer l'authentification rend les routes privées inutilisables ; la garder viole l'exigence de ne plus communiquer avec ce tiers.
2. **TLS PostgreSQL non vérifié** : `server/store.mjs` construit le pool `pg` avec `rejectUnauthorized: false` pour une URL en `sslmode=require`. Le chiffrement est alors demandé, mais le certificat du serveur n'est pas authentifié correctement. Avant production, imposer la vérification du certificat/nom d'hôte (équivalent `verify-full`) selon le pilote et la connexion Neon.
3. **Repli mémoire sur panne DB** : `getStore()` passe en `MemoryStore` après échec PostgreSQL. En production, cela peut donner l'illusion que les écritures ont réussi puis les perdre au redémarrage. Le démarrage prod devrait échouer / renvoyer une erreur contrôlée si `DATABASE_URL` est attendu mais inaccessible ; le mode mémoire doit être limité explicitement aux tests.
4. **Relais et sondes de flux** : le relais indépendant épingle une IP après résolution DNS, ce qui est une bonne base anti-rebinding, mais les plages IPv4/IPv6 non publiques doivent être revues exhaustivement et testées, ainsi que la validation de chaque redirection. Le limiteur mémoire n'est pas partagé entre instances.
5. **SQL** : de nombreuses requêtes observées utilisent les paramètres PostgreSQL `$1`, mais aucun audit exhaustif des filtres dynamiques, autorisations par ressource, transactions et migrations n'a été fait. On ne peut pas déclarer le backend sûr contre l'injection SQL sur la seule base d'un grep.

## Plan de consolidation recommandé

1. Traiter `arena/0256f437-omnix` comme candidat backend à auditer, pas comme une release automatiquement fiable.
2. Remplacer l'identité externe par une authentification OMNIX maîtrisée (ou par un IdP choisi et documenté), migrer les comptes/tokens de façon contrôlée et mettre à jour toutes les routes client.
3. Créer une branche/base Neon Preview distincte, corriger TLS, supprimer le fallback mémoire en production, ajouter sauvegardes, migrations versionnées, limites de pool et alertes.
4. Exécuter les tests sécurité/API, vérifier les droits admin côté serveur, tester les attaques SSRF/SQLi/CSRF et le rollback.
5. Résoudre les conflits des PR #1 et #2 par revue fichier par fichier. Ne pas merger en masse : ces PR sont actuellement conflictuelles et les changements comportent des suppressions importantes.
6. Après revue, ouvrir un PR depuis la branche active de travail vers `main`, faire passer les contrôles requis et fusionner via le processus de revue. Ne publier en production qu'après validation fonctionnelle du nouvel auth et des données.
