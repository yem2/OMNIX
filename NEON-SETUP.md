# Raccordement Neon à OMNIX — préparation sans modification de production

## Conclusion de l'audit du dépôt

Ce dépôt est le frontend Next.js. Il n'inclut ni serveur API OMNIX, ni pilote PostgreSQL, ni schéma ou migrations. Les appels `/api/*` ne sont proxyfiés que vers l'origine HTTPS explicitement configurée via `API_ORIGIN`; l'ancien fournisseur est refusé dans le code. **Ne pas ajouter `DATABASE_URL` à ce frontend en espérant déplacer la base** : le backend qui possède les données doit lui-même être modifié pour utiliser Neon. Il ne faut pas pointer le backend de production vers une base vide avant import/migration et validation.

## Constat Vercel (lecture seule)

Le projet Vercel `omnix-web` est présent. Sa configuration expose déjà des noms de variables PostgreSQL/Neon, notamment `DATABASE_URL` et `POSTGRES_PRISMA_URL`, et certaines variables d'intégration sont ciblées pour Preview et Production. Les métadonnées Vercel associent plusieurs clés à une intégration de stockage (et montrent des variables de base ciblant Preview et Production). Cela indique qu'une intégration PostgreSQL/Neon a déjà été provisionnée dans le projet Vercel, mais ne permet pas de confirmer le compte/projet/branche Neon correspondant, si Preview et Production utilisent des bases distinctes, ni si le backend OMNIX l'utilise ou si les migrations sont faites. **Aucune valeur de variable n'a été consultée intentionnellement, copiée ou modifiée.** Ne remplace pas la connexion de Production avant d'avoir confirmé l'identité des bases côté Neon et identifié le backend qui effectue les requêtes.

## Protection appliquée dans ce dépôt

Le proxy `/api/*` n'a plus d'origine par défaut. Les origines qui ciblent le domaine de l'ancien fournisseur sont ignorées/refusées dans toutes les configurations ; `/stream/sign` renvoie 503 sans origine valide. Les médias provenant de ce domaine sont supprimés et les chaînes TV ne peuvent pas être chargées depuis ce domaine. Le service worker push et sa dépendance SDK ont été désactivés. Une origine autorisée doit être HTTPS ; HTTP est toléré uniquement pour localhost en développement local. Cela coupe ce chemin de communication, mais ne crée pas une base Neon de test et les fonctions sociales restent indisponibles sans backend OMNIX propre.

## Configuration cible

Créer deux projets/bases Neon distincts :

- **Production** : données migrées/validées, accès limité au backend de production.
- **Preview/Development** : données de test seulement, jamais un clone de secrets ou données personnelles de production.

Dans Vercel, définir les variables uniquement pour l'environnement où elles servent, sous l'onglet **Settings → Environment Variables** :

| Nom | Environnement | Usage |
|---|---|---|
| `DATABASE_URL` | Production / Preview séparément | Connexion PostgreSQL privée du backend. Valeur de la base Neon correspondante. |
| `API_ORIGIN` | Production / Preview séparément | Origine HTTP du backend OMNIX. Ce n'est pas une URL PostgreSQL. |

Ne préfixer aucune de ces variables par `NEXT_PUBLIC_`. Ne jamais commiter leurs valeurs, les coller dans des journaux, ni réutiliser `DATABASE_URL` de production en Preview. Si le backend exige d'autres noms de variables, utiliser les noms documentés par ce backend au lieu d'inventer un alias.

## Connexion et migrations — côté dépôt backend

1. Identifier le backend actuellement derrière `API_ORIGIN`, son framework, son pilote SQL/ORM et la version PostgreSQL requise.
2. Créer la base Preview Neon et y appliquer les migrations existantes ; valider les parcours backend sur ces données non sensibles.
3. Configurer le pool de connexions recommandé par Neon pour le runtime/serverless. Conserver le mode direct pour les outils de migration si le pilote/outil l'exige. Limiter `max` selon les quotas Neon et la concurrence effective ; éviter un pool par requête.
4. Exiger TLS et validation de certificat (`sslmode=verify-full`) avec l'hôte/certificat fournis par Neon et vérifier la compatibilité du pilote. Ne pas désactiver la validation TLS pour faire fonctionner une connexion.
5. Tester lectures/écritures, transactions, migrations et reconnexions sur Preview. Vérifier les limites de connexions Neon et observer l'utilisation pendant un test de charge.
6. Pour Production, prendre une sauvegarde/point de restauration, migrer les données de façon contrôlée, comparer les comptes/échantillons et tester le backend avec la nouvelle base hors trafic public.
7. Faire une revue explicite, changer `DATABASE_URL` de production uniquement dans le projet backend, déployer avec un plan de retour à l'ancienne base, puis vérifier métriques et erreurs. Garder les previews isolées.

## Ce qui manque pour exécuter le raccordement

- Le dépôt/accès au code du backend ciblé par `API_ORIGIN` et sa procédure de migration.
- Une base Neon créée dans le compte de l'utilisateur et sa valeur de connexion, saisie directement dans le coffre de secrets du backend/Vercel (pas dans le chat ni dans Git).
- La confirmation du nom du projet Vercel/backend auquel appliquer les variables, et le feu vert explicite avant toute modification de production.

Aucun compte Neon, secret, schéma ou donnée n'est présent dans ce dépôt. Aucune base ou variable d'environnement n'a été créée ni modifiée par ce guide.
