# Durcissement Vercel — OMNIX

Ce dépôt ne contient pas la configuration du projet Vercel ni le backend de données. Les changements ci-dessous sont donc des consignes d'exploitation, pas des modifications de la production. Ne pas activer de changement de branche, de base, de domaine ou de protection sans validation et test préalable.

## État constaté dans ce dépôt

- Application mise à niveau vers Next.js 16 et React 19. Aucun `vercel.json`, workflow CI, code de panneau `/omnix/admin/*`, schéma PostgreSQL ou backend de données n'est présent dans ce checkout.
- Les appels API exigent désormais une origine HTTPS explicitement fournie par `API_ORIGIN`; les URLs de l'ancien fournisseur sont bloquées. Sans backend OMNIX configuré, les fonctions sociales ne peuvent pas fonctionner.
- La page profil fournie est un composant client et ne lit pas `localStorage`. Les usages retrouvés concernent la playlist IPTV, le thème et des préférences d'application ; aucun accès profil serveur à `localStorage` n'a été trouvé.
- `/stream/sign` exige un bearer token et une origine configurée. Les URL de flux qui ciblent l'ancien domaine sont refusées. Les notifications push tiers sont désactivées et l'ancien service worker est retiré.

## Capacité de streaming simultané

Le relais `/stream` est une fonction Next.js/Vercel qui transmet le corps du flux sans le charger en mémoire (sauf la playlist HLS, qui est lue et réécrite). Cela évite une copie complète du média en RAM, mais ne garantit pas une capacité élevée : les limites de durée, connexions simultanées, bande passante et coût dépendent du plan Vercel et de la configuration. Les fonctions serverless ne sont généralement pas un bon point de sortie pour relayer un grand volume de vidéo en continu.

Pour une charge réelle multi-utilisateurs, garder l'application sur Vercel et faire servir la vidéo directement par l'origine légitime ou un CDN/HLS dédié ; n'utiliser le relais que lorsqu'il est nécessaire, faire passer playlists et segments par cache/CDN lorsque les droits et les jetons le permettent, et mesurer les sessions simultanées, débit, erreurs, latence et coûts avec un test de charge autorisé. Si un relais propriétaire est nécessaire, déployer un service média séparé sur une infrastructure persistante adaptée, avec limites de connexions, backpressure, métriques, health checks et politique d'arrêt — pas simplement augmenter `maxDuration`. Ne jamais mettre les secrets de flux ou de base dans le client.

## Actions Vercel — à appliquer dans le tableau de bord, d'abord en preview

1. **Accès public et domaine** : vérifier l'URL de production depuis une fenêtre privée. Si Vercel Deployment Protection est activée, confirmer la portée avant de la désactiver. Ajouter et valider le domaine personnalisé (DNS + certificat) avant de le communiquer ; garder les previews protégées.
2. **Branche de production** : dans les paramètres Git du projet, définir `main` comme branche de production. Protéger `main` sur GitHub (PR obligatoire, vérifications requises, pas de push direct). Faire d'abord un déploiement preview puis vérifier le domaine et le rollback avant toute bascule.
3. **Bases isolées** : créer une base et des identifiants dédiés aux previews. Définir les variables par environnement (Production vs Preview/Development) dans Vercel ; ne jamais recopier l'URL ou les identifiants de production dans Preview. Tester qu'une écriture preview ne modifie pas les données de production.
4. **TLS PostgreSQL** : appliquer `sslmode=verify-full` dans la configuration de connexion du backend/driver, avec le nom d'hôte correspondant au certificat et l'autorité de certification attendue. Tester la connexion avant le déploiement. Ne pas ajouter cette option à `API_ORIGIN` : ce n'est pas une connexion PostgreSQL.
5. **Région** : comparer la région d'exécution et la latence de bout en bout vers le backend/base avant de changer la région. Déplacer uniquement après mesure, vérification de compatibilité des fonctions et test de charge.
6. **Journalisation et alertes** : connecter une plateforme externe de suivi d'erreurs (par ex. Sentry) et configurer des alertes sur erreurs serveur, taux d'échec et disponibilité. Ne transmettre ni jetons ni secrets dans les journaux ; définir rétention et accès selon votre politique.

## À traiter côté backend / produit (absent de ce checkout)

- Fournir un backend OMNIX contrôlé par le propriétaire, son contrat API et ses migrations, puis configurer des URLs de Preview et Production séparées.
- Importer les chaînes historiques seulement depuis un export autorisé et vérifier les droits de diffusion avant publication. Un contrôle de disponibilité doit s'exécuter côté serveur avec délais courts, fréquence limitée, traitement des redirections et respect des limites des fournisseurs ; masquer temporairement les flux en échec plutôt que supprimer le catalogue.
- Pour chaque route admin, imposer l'autorisation côté serveur (pas seulement masquer l'interface), journaliser l'acteur, l'action, l'heure et le résultat sans secrets, et activer une MFA pour les comptes privilégiés. `ADMIN_USER_IDS` seul n'est pas une preuve d'autorisation ; aucune route admin n'est présente ici à auditer.
- Faire valider par un conseil compétent les droits de diffusion, les restrictions territoriales, la classification d'âge et les mentions légales avant d'exposer des chaînes payantes ou contenus 18+.

## Contrôle avant publication

- Build et tests automatisés réussis sur une preview.
- Preview reliée à des données de test seulement ; aucune clé ou valeur de secret dans les logs.
- Authentification, TV, pages sensibles et routes d'administration testées avec comptes autorisé et non autorisé.
- Accès public testé hors session Vercel, domaine HTTPS validé, alertes opérationnelles.
- Publication en production seulement après revue PR explicite et plan de retour arrière.
