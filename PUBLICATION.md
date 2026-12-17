# Préparation à la publication et modèle économique OMNIX

État établi par scan du dépôt le 17 décembre 2026. Ce document ne certifie pas une conformité App Store / Google Play. Les règles changent : faire une revue juridique et revalider les exigences des stores juste avant soumission.

## Ce qui existe dans le dépôt

- Le dépôt produit une application web/PWA, pas à lui seul un binaire iOS/Android prêt à soumettre. Une enveloppe native ou un portage, les signatures, les fiches store et une revue sur appareils réels restent nécessaires.
- Le build initial était bloqué par des dépendances web absentes, des types/API non synchronisés et une configuration TypeScript incluant des doublons racine obsolètes. Ces écarts ont été corrigés pour rendre le build reproductible.
- Plusieurs chemins d’API ajoutés au registre côté client pour restaurer le typage (certification, activité, conversations, signalements, support) sont des hypothèses de routes. Il faut impérativement les confirmer avec le backend réel avant production; ce dépôt ne contient pas l’API serveur.

- Application Next.js/PWA avec comptes, profils, publications, messagerie, notifications, IPTV et réglages.
- Fonctions de blocage, préférences de confidentialité, export et demande de suppression côté interface — il faut vérifier leur exécution réelle dans le backend.
- Cette passe ajoute des pages de préparation `/privacy` et `/terms`, liées à l’inscription. Elles sont volontairement identifiées comme brouillons : elles ne doivent pas être présentées comme des textes légaux définitifs.
- Le proxy de flux applique des contrôles anti-SSRF aux destinations et aux redirections. Ces contrôles ne remplacent pas un audit réseau contre le DNS rebinding, les abus de débit et les attaques par déni de service.

## Assistant CMD super-admin

L’interface d’administration est désormais une conversation en langage naturel, et le routeur exécute uniquement les actions explicitement prises en charge par l’agent. Le modèle conversationnel compatible OpenAI utilise d’abord `AI_API_URL`, `AI_API_KEY` et éventuellement `AI_MODEL`. En leur absence, le serveur peut utiliser les variables du Vercel/Neon AI Gateway (`NEON_AI_GATEWAY_BASE_URL`, `NEON_AI_GATEWAY_TOKEN`) déjà liées au projet. Ces secrets restent exclusivement côté serveur. Sans URL et jeton disponibles dans l’environnement d’exécution, seules les intentions locales reconnues répondent utilement; l’application ne doit pas le présenter comme un assistant général comparable à Claude.

Sécurité d’activation : définir `ADMIN_USER_IDS` avec les identifiants utilisateur exacts autorisés et un `DATABASE_URL` PostgreSQL persistant. Si l’un manque, les fonctions d’administration restent bloquées. L’identité des requêtes doit être vérifiée via le jeton auprès de `API_ORIGIN`; ne jamais activer les modes de confiance d’en-têtes en production. Tester les droits, les refus, les actions destructrices et les connexions du backend avant ouverture.

## Bloqueurs avant publication

1. **Juridique et vie privée** — renseigner l’entité éditrice, les contacts, finalités, bases légales, prestataires/sous-traitants, transferts internationaux, conservation, droits et procédure de plainte. Publier une politique accessible depuis l’application et une URL web publique. Mettre en œuvre les demandes de suppression du compte et de données sur le serveur, pas seulement un bouton côté client.
2. **Contenus générés par les utilisateurs** — documenter les règles, prévoir signalement de contenu/utilisateur, blocage, modération, délais de traitement et recours. Tester le flux complet et la sécurité des mineurs.
3. **Âge et sécurité** — déterminer les marchés et catégories d’âge, adapter l’accès au contenu et les contrôles parentaux, renseigner les classifications de contenu. L’inscription actuelle demande une date de naissance mais ce dépôt ne prouve pas qu’un contrôle d’âge robuste est appliqué côté serveur.
4. **Droits médias** — ne proposer que des flux TV, musiques, images et vidéos avec les licences nécessaires. Le relais technique ne confère aucun droit de diffusion. Vérifier chaque source et retirer les flux signalés comme illicites.
5. **Achats** — aucun système de paiement, abonnement, reçu, restauration d’achat ou validation d’entitlement n’est implémenté dans ce dépôt. Pour vendre des biens/fonctionnalités numériques dans des apps natives, intégrer et valider les systèmes de facturation exigés par le store concerné et sa région. N’annoncer aucun abonnement payant avant ce travail.
6. **Données déclarées aux stores** — établir un inventaire réel des données collectées par l’app, le backend, Firebase et les autres SDK, puis remplir les formulaires de confidentialité/data safety conformément aux pratiques effectives. Le dépôt seul ne permet pas de vérifier la configuration de production.
7. **Qualité et exploitation** — configurer les domaines définitifs, HTTPS, secrets et environnements; tester erreurs réseau, accessibilité, langues, appareils, permissions push, restauration de session, modération, sauvegarde et reprise; surveiller disponibilité, coûts et incidents. Remplacer les valeurs d’exemple et secrets de développement.

## Modèle de revenus à valider

Pistes raisonnables à tester avec des utilisateurs : abonnement premium (stockage ou outils supplémentaires), forfaits créateurs/communautés et sponsoring/annonces respectueuses de la vie privée. Établir les coûts variables (serveur, stockage, bande passante vidéo, CDN, modération, taxes et frais de store), tester la volonté de payer, proposer une offre claire et mesurer rétention et marge nette. Les annonces personnalisées exigent notamment une base légale et des consentements appropriés; éviter le suivi publicitaire par défaut.

La rentabilité ne peut pas être garantie par le code. À ce stade, OMNIX n’a pas de facturation implémentée dans le dépôt et le prix, les droits médias, les frais d’infrastructure et le volume d’utilisateurs ne sont pas connus. L’intégration commerciale doit se faire après choix des marchés, entité contractante, prestataire de paiement et règles de facturation, avec validation côté serveur et tests d’annulation/remboursement.
