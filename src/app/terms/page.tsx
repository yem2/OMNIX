import Link from 'next/link';

export const metadata = { title: 'Conditions d’utilisation | OMNIX', description: 'Règles d’utilisation du service OMNIX.' };

export default function TermsPage() {
  return <article className="card" style={{ maxWidth: 820, margin: '24px auto', padding: 24 }}>
    <h1>Conditions d’utilisation</h1>
    <p><strong>Version de préparation — à faire valider avant publication.</strong> Les coordonnées de l’éditeur, la juridiction applicable, les procédures de réclamation et les conditions commerciales doivent être complétées par l’exploitant.</p>
    <h2>Utilisation du service</h2>
    <p>Vous devez fournir des informations de compte exactes, protéger vos identifiants et utiliser OMNIX conformément aux lois applicables. Il est interdit de harceler, frauder, contourner les protections, diffuser des contenus illégaux ou porter atteinte aux droits d’autrui.</p>
    <h2>Contenus et signalements</h2>
    <p>Vous conservez les droits que vous détenez sur vos contenus et devez disposer des autorisations nécessaires pour les publier. N’utilisez que des flux et médias que vous êtes autorisé à consulter ou partager. Les utilisateurs doivent pouvoir signaler les contenus et comptes problématiques ; l’exploitant doit mettre en place une procédure de modération et de recours adaptée avant publication.</p>
    <h2>Fonctionnalités et disponibilité</h2>
    <p>Les fonctionnalités peuvent dépendre de services tiers ou du serveur OMNIX. L’accès peut être interrompu pour maintenance, sécurité ou obligations légales. Les règles de facturation, résiliation et remboursement doivent être affichées avant toute vente ou souscription.</p>
    <h2>Compte et contact</h2>
    <p>Vous pouvez utiliser les options de gestion du compte dans Paramètres et contacter <Link href="/support">le support</Link>. Les modalités légales de suppression, suspension et recours doivent être précisées par l’exploitant.</p>
    <p><small>Ne pas considérer cette ébauche comme des conditions juridiques finalisées. Date d’effet, entité éditrice et contact : à renseigner.</small></p>
  </article>;
}
