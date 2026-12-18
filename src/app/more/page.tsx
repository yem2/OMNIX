'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icons';
import { fullName } from '@/lib/api';
import { useAuth, useRequireAuth } from '@/lib/auth';
import { BRAND } from '@/lib/brand';

const L = [['/profile/me', 'user', 'Mon profil'], ['/notifications', 'bell', 'Notifications'], ['/ai', 'spark', 'OMNIX AI — assistant'], ['/admin', 'shield', 'Super Admin'], ['/saved', 'bookmark', 'Enregistrés et aimés'], ['/activity', 'eye', 'Activité et visiteurs'], ['/iptv', 'tv', 'TV en direct'], ['/vod', 'play', 'VOD — films, séries & anime'], ['/music', 'music', 'Musique & audio'], ['/news', 'news', 'Actualités'], ['/market', 'store', 'Marketplace'], ['/communities', 'game', 'Jeux & communautés'], ['/files', 'folder', 'Stockage personnel'], ['/messages', 'chat', 'Messages'], ['/certification', 'crown', 'Certification'], ['/support', 'help', 'Support'], ['/settings', 'gear', 'Paramètres']];

const OFFERS = [
  { name: 'CHALLENGER', featured: false, services: ['Netflix', 'Amazon Prime', 'Crunchyroll / ADN', "Films d’animation", 'Films'] },
  { name: 'CHALLENGER PLUS', featured: true, services: ['Netflix', 'Amazon Prime', 'Crunchyroll / ADN', "Films d’animation", 'Films', 'Contenus enfants', 'Apple TV+'] },
  { name: 'CHALLENGER ULTRA', featured: false, services: ['Netflix', 'Amazon Prime', 'Crunchyroll / ADN', "Films d’animation", 'Films', 'Contenus enfants', 'Apple TV+', 'Disney Plus', 'HBO Max', 'OCS / Paramount+ / Starz / Hulu', 'Sex Appeal'] },
];

export default function More() {
  const { user } = useRequireAuth(); const { logout } = useAuth(); const router = useRouter();
  if (!user) return null;
  return (
    <>
      <Link href="/profile/me" className="card row"><Avatar user={user} size={52} /><div><b>{fullName(user)}</b><small>Voir mon profil</small></div></Link>
      <section className="plans-section" aria-labelledby="plans-title">
        <div className="plans-heading">
          <span className="plans-eyebrow"><Icon n="crown" size={15} /> LES OFFRES OMNIX</span>
          <h1 id="plans-title">Choisissez votre formule</h1>
          <p>Des univers de divertissement réunis dans une offre adaptée à vos envies.</p>
        </div>
        <div className="plans-grid">
          {OFFERS.map((offer) => (
            <article key={offer.name} className={`plan-card${offer.featured ? ' featured' : ''}`}>
              {offer.featured && <span className="plan-ribbon">LE PLUS POPULAIRE</span>}
              <h2>{offer.name}</h2>
              <p className="plan-summary">Une sélection de services et de contenus pour tous les goûts.</p>
              <ul>{offer.services.map((service) => <li key={service}><span aria-hidden="true">✓</span>{service}</li>)}</ul>
              <div className="plan-price">Tarifs à venir</div>
              <p className="plan-footnote">Disponibilité et conditions de chaque service à confirmer.</p>
            </article>
          ))}
        </div>
        <p className="plans-disclaimer">Les tarifs, modalités de souscription et disponibilités seront communiqués avant toute mise en vente. Les marques citées restent la propriété de leurs détenteurs.</p>
        <style jsx global>{`
          .plans-section{margin:18px 0 22px;min-width:0}
          .plans-heading{margin:0 2px 14px}
          .plans-eyebrow{display:inline-flex;align-items:center;gap:6px;color:var(--a);font-size:11px;font-weight:800;letter-spacing:.12em}
          .plans-heading h1{margin:7px 0 4px;font-size:clamp(23px,5vw,32px);line-height:1.15;letter-spacing:-.03em}
          .plans-heading p{margin:0;color:var(--mut);font-size:14px}
          .plans-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:stretch}
          .plan-card{position:relative;min-width:0;padding:18px 16px 16px;border:1px solid var(--line);border-radius:18px;background:linear-gradient(160deg,var(--card),var(--field));box-shadow:var(--sh);overflow:hidden}
          .plan-card.featured{border:1px solid #7c5cff;box-shadow:0 0 0 2px rgba(124,92,255,.13),var(--sh)}
          .plan-card h2{margin:0 0 8px;color:#f4c84a;font-size:clamp(16px,2vw,20px);font-weight:850;letter-spacing:.015em;line-height:1.2;overflow-wrap:anywhere}
          .plan-summary{min-height:40px;margin:0 0 14px;color:var(--mut);font-size:12px;line-height:1.45}
          .plan-card ul{display:grid;gap:10px;margin:0;padding:0;list-style:none}
          .plan-card li{display:flex;align-items:flex-start;gap:9px;min-width:0;font-size:13px;line-height:1.4;overflow-wrap:anywhere}
          .plan-card li span{flex:none;color:#40c7f4;font-weight:900}
          .plan-ribbon{display:block;margin:-18px -16px 13px;padding:7px 16px;background:linear-gradient(90deg,#7c5cff,#4b8cff);color:white;text-align:center;font-size:10px;font-weight:800;letter-spacing:.1em}
          .plan-price{margin-top:16px;padding-top:12px;border-top:1px solid var(--line);font-size:14px;font-weight:750}
          .plan-footnote{margin:4px 0 0;color:var(--mut);font-size:11px;line-height:1.4}
          .plans-disclaimer{margin:11px 2px 0;color:var(--mut);font-size:11px;line-height:1.5}
          @media(max-width:700px){.plans-grid{grid-template-columns:1fr;gap:10px}.plan-card{padding:16px}.plan-ribbon{margin:-16px -16px 12px}.plan-summary{min-height:0}.plan-card ul{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px 12px}}
          @media(max-width:380px){.plan-card ul{grid-template-columns:1fr}.plan-card li{font-size:13px}}
        `}</style>
      </section>
      <section className="card menu">
        {L.map(([h, i, t]) => <Link key={h} href={h} className="row"><span className="mi"><Icon n={i} size={20} /></span><b>{t}</b><Icon n="chevron" size={18} /></Link>)}
        <button className="row" onClick={async () => { await logout(); router.replace('/login'); }}><span className="mi"><Icon n="out" size={20} /></span><b>Se déconnecter</b></button>
      </section>
      <p className="foot">{BRAND.name}<br />Auteur : {BRAND.author}</p>
    </>
  );
}
