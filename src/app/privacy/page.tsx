import Link from 'next/link';

export const metadata = { title: 'Confidentialité | OMNIX', description: 'Informations sur la confidentialité et la gestion des données OMNIX.' };

export default function PrivacyPage() {
  return <article className="card" style={{ maxWidth: 820, margin: '24px auto', padding: 24 }}>
    <h1>Confidentialité</h1>
    <p><strong>À compléter et valider avant publication.</strong> Cette page est un modèle d’information, pas un avis juridique. Le responsable du traitement doit y renseigner son identité légale, son adresse, son contact privacy, les prestataires réellement utilisés, les durées de conservation et la date d’entrée en vigueur.</p>
    <h2>Données et finalités</h2>
    <p>Selon les fonctionnalités utilisées, OMNIX peut traiter les informations de compte et de profil, les contenus que vous publiez, les messages, les données nécessaires à la sécurité et au fonctionnement du service, ainsi que les préférences de langue et de notification. Elles doivent être utilisées uniquement pour fournir les fonctionnalités demandées, protéger les comptes, prévenir les abus et respecter les obligations applicables.</p>
    <h2>Choix et droits</h2>
    <p>Les réglages de confidentialité, l’export et la demande de suppression sont accessibles dans Paramètres lorsqu’ils sont pris en charge par le serveur. Vous pouvez aussi contacter le responsable du traitement via <Link href="/support">le support</Link>. Une demande affichée comme envoyée n’est pas une preuve de suppression effective : le serveur doit la traiter et confirmer son résultat.</p>
    <h2>Notifications et contenus</h2>
    <p>Les notifications push nécessitent votre autorisation et peuvent être désactivées dans les réglages de l’appareil. Ne publiez pas d’informations sensibles que vous ne souhaitez pas partager. Les contenus et médias peuvent être transmis au service serveur configuré par l’exploitant.</p>
    <h2>Enfants, sécurité et conservation</h2>
    <p>Avant publication, définissez une classification d’âge, des contrôles adaptés aux mineurs, des règles de modération et un calendrier de conservation/suppression. Aucun service en ligne ne peut garantir une sécurité absolue ; les mesures techniques et les prestataires effectivement utilisés doivent être décrits ici.</p>
    <p><small>Version de préparation — date et coordonnées du responsable à renseigner avant toute diffusion publique.</small></p>
  </article>;
}
