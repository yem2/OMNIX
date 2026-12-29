# OMNIX+ — checklist de mise en vente

## État dans le dépôt

Le parcours applicatif contient désormais les routes serveur de Checkout/Customer Portal, un webhook Stripe signé et idempotent, un registre PostgreSQL de souscriptions/événements/transactions et une vérification de droit côté serveur (`requireOmnixPlus`). Le navigateur ne peut pas activer un droit en modifiant son stockage local. Les formules restent verrouillées tant que le prérequis ci-dessous n’est pas complet. Aucun prix ni identifiant Stripe n’est codé en dur.

Aucun contenu OMNIX+ exclusif n’est encore défini dans le catalogue. Les routes de contenu existantes restent ouvertes à leurs utilisateurs selon leurs règles propres : ne pas les qualifier de contenu premium avant d’avoir défini et appliqué une politique d’accès.

## Préparation requise dans Stripe (à faire par le titulaire du compte)

1. En environnement test, créer trois produits/prix : mensuel récurrent (intervalle `month`), annuel récurrent (`year`) et à vie (paiement unique). Choisir les prix, devises, pays servis et règles de remboursement; ne pas publier de prix indicatifs comme des prix définitifs.
2. Configurer Stripe Tax pour les territoires servis et vérifier les obligations de facturation locales.
3. Activer le Customer Portal et créer une configuration qui autorise les changements de formule et la résiliation à la fin de période.
4. Configurer les courriels client Stripe (reçus/factures, paiements échoués) et les notifications de renouvellement annuel. Vérifier les textes, la langue et les délais depuis le tableau Stripe.
5. Préparer les pages publiques réelles des conditions de vente et de la politique de remboursement, puis les faire vérifier pour les pays de vente. Ce dépôt ne remplace pas un avis juridique, ne définit pas le droit de rétractation et ne fabrique pas de mentions d’entreprise.
6. Configurer le webhook `https://<domaine-OMNIX>/omnix/plus/webhook` avec `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`, `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`, `charge.refunded`. Conserver son secret uniquement dans les variables d’environnement Vercel.
7. Rejouer les événements, vérifier déduplication, renouvellements, changement de formule, résiliation jusqu’à la fin de période, paiements refusés, 3-D Secure et écarts de webhook avant ouverture aux clients.

## Variables à configurer côté serveur

Ne jamais mettre de clé secrète dans le code, une variable `NEXT_PUBLIC_*`, un ticket ou une conversation.

- `STRIPE_SECRET_KEY` : clé secrète; en production elle doit commencer par `sk_live_`.
- `STRIPE_WEBHOOK_SECRET` : secret `whsec_` propre à l’endpoint de webhook.
- `STRIPE_PRICE_PLUS_MONTHLY`, `STRIPE_PRICE_PLUS_ANNUAL`, `STRIPE_PRICE_PLUS_LIFETIME` : identifiants `price_...` actifs et de périodicité vérifiée.
- `STRIPE_PORTAL_CONFIGURATION_ID` : configuration `bpc_...` réellement activée dans Stripe.
- `STRIPE_AUTOMATIC_TAX_ENABLED=true` : uniquement après configuration/activation de Stripe Tax.
- `STRIPE_CUSTOMER_EMAILS_ENABLED=true` et `STRIPE_ANNUAL_REMINDERS_ENABLED=true` : déclarations d’exploitation à activer et vérifier dans Stripe Dashboard (le code ne peut pas vérifier leur configuration de compte).
- `OMNIX_PLUS_DISPUTE_WORKFLOW_ENABLED=true` et `OMNIX_PLUS_MONITORING_ENABLED=true` : à renseigner seulement après avoir assigné une personne/équipe aux litiges et installé des métriques/alertes réelles; le backend enregistre les événements de contestation, mais ne peut pas attester à lui seul de l’existence d’un astreinte ou d’un destinataire d’alerte.
- `APP_URL` : origine HTTPS du site de production.
- `OMNIX_PLUS_TERMS_URL` et `OMNIX_PLUS_REFUND_POLICY_URL` : URL HTTPS des documents complets et publiés.
- `OMNIX_PLUS_TERMS_VERSION` : version/date identifiable des conditions acceptées; chaque consentement au checkout est journalisé en base.
- `DATABASE_URL` : PostgreSQL de production. Les tables OMNIX+ sont créées par la migration idempotente du store.

La page ne rend les tarifs provenant de Stripe et n’autorise Checkout qu’après contrôle de ces prérequis. Les secrets `sk_live_...` et `whsec_...` doivent être ajoutés directement dans Vercel, jamais fournis dans le chat.

## Limites à lever avant ouverture réelle

- Les réglages Stripe, la création des produits, les e-mails, Stripe Tax, l’activation du portail et les documents légaux sont des actions de compte externe; ils ne peuvent pas être réalisés ni attestés depuis le dépôt.
- La surveillance des taux de conversion, churn, paiements échoués et alertes seuils nécessite une décision sur les métriques, les seuils, le destinataire et un outil de monitoring. Aucun chiffre n’est simulé.
- Les litiges doivent être traités dans le Dashboard Stripe selon leurs échéances. Un traitement opérationnel/alerte de contestation doit être raccordé avant d’affirmer que le processus de chargeback est en place.
- Avant de vendre, définir les avantages réellement premium et appeler `requireOmnixPlus(uid)` dans chaque route serveur qui les délivre. Il n’y a actuellement aucun contenu payant/privé OMNIX+ à protéger.
- Les prix, territoires, fiscalité, facturation, politique de remboursement, renonciation éventuelle au droit de rétractation et modalités exactes de l’offre à vie restent à valider par l’éditeur.
