'use client';
import { useCallback, useEffect, useState } from 'react';
import Icon from '@/components/Icons';
import { useRequireAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { E } from '@/lib/endpoints';
import { DEFAULT_PLANS, type OmnixPlan, type OmnixPlanId } from '@/lib/plans';

type Offer = { amountMinor: number; currency: string; recurring: { interval: string } | null };
type PlusState = { configured: boolean; hasAccess: boolean; subscription: any; termsUrl: string | null; refundUrl: string | null; offers: Record<string, Offer> | null };
type Invoice = { id: number; plan_id: string; amount_minor: number; currency: string; status: string; invoice_url?: string | null; receipt_url?: string | null; created_at: string };
const PLAN_IDS = new Set(DEFAULT_PLANS.map((plan) => plan.id));
const validPlans = (items: unknown): items is OmnixPlan[] => Array.isArray(items) && items.length === DEFAULT_PLANS.length && items.every((plan: any) => PLAN_IDS.has(plan?.id) && Array.isArray(plan?.benefits));
function money(minor: number, currency: string) {
  try {
    const digits = new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(minor / 10 ** digits);
  } catch { return `${minor} ${currency}`; }
}

export default function PlusPage() {
  const { user } = useRequireAuth();
  const [plans, setPlans] = useState<OmnixPlan[]>(DEFAULT_PLANS);
  const [state, setState] = useState<PlusState | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [s, inv] = await Promise.all([api<PlusState>(E.plusStatus), api<{ items: Invoice[] }>(E.plusInvoices)]);
      setState(s); setInvoices(Array.isArray(inv?.items) ? inv.items : []);
    } catch (e: any) { setErr(e?.message || 'Impossible de lire l’état OMNIX+.'); }
  }, [user]);
  useEffect(() => {
    let alive = true;
    api<{ items?: unknown }>(E.publicPlans).then((response) => {
      if (alive && validPlans(response?.items)) setPlans(response.items.filter((plan) => plan.active));
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  useEffect(() => { void load(); }, [load]);
  if (!user) return null;

  const checkout = async (planId: OmnixPlanId) => {
    setErr(''); setBusy(planId);
    try {
      const result = await api<{ url: string }>(E.plusCheckout, { body: { planId, acceptTerms: accepted } });
      if (!result?.url || !result.url.startsWith('https://checkout.stripe.com/')) throw new Error('Lien de paiement invalide.');
      window.location.assign(result.url);
    } catch (e: any) { setErr(e?.message || 'Le paiement n’a pas pu être démarré.'); }
    finally { setBusy(''); }
  };
  const portal = async () => {
    setErr(''); setBusy('portal');
    try {
      const result = await api<{ url: string }>(E.plusPortal, { body: {} });
      if (!result?.url || !result.url.startsWith('https://billing.stripe.com/')) throw new Error('Lien de gestion invalide.');
      window.location.assign(result.url);
    } catch (e: any) { setErr(e?.message || 'Le portail de facturation n’a pas pu être ouvert.'); }
    finally { setBusy(''); }
  };
  const planName = (id: string) => plans.find((p) => p.id === id)?.name || id;

  return (
    <main className="plus-page" aria-labelledby="plus-title">
      <header className="plus-heading">
        <span className="plans-eyebrow"><Icon n="crown" size={16} /> OMNIX+</span>
        <h1 id="plus-title">Choisis ta formule</h1>
        <p>Les paiements ne s’ouvrent que lorsque Stripe, les tarifs, la fiscalité et les documents requis sont correctement configurés en production.</p>
      </header>

      <section aria-label="Modules OMNIX Plus" style={{ marginBottom: 20 }}>
        <div className="grid">
          <a href="/iptv" className="card" style={{ textDecoration: 'none', color: 'inherit' }}>
            <Icon n="tv" size={22} /><h3 style={{ margin: '8px 0 2px' }}>TV en direct</h3><p className="muted" style={{ margin: 0, fontSize: 13 }}>Chaînes publiques gratuites</p>
          </a>
          <a href="/vod" className="card" style={{ textDecoration: 'none', color: 'inherit' }}>
            <Icon n="reel" size={22} /><h3 style={{ margin: '8px 0 2px' }}>Films & séries</h3><p className="muted" style={{ margin: 0, fontSize: 13 }}>Catalogue domaine public</p>
          </a>
          <a href="/films" className="card" style={{ textDecoration: 'none', color: 'inherit' }}>
            <Icon n="reel" size={22} /><h3 style={{ margin: '8px 0 2px' }}>Découverte</h3><p className="muted" style={{ margin: 0, fontSize: 13 }}>Fiches, notes, où regarder</p>
          </a>
          <a href="/iptv/abonnement" className="card" style={{ textDecoration: 'none', color: 'inherit' }}>
            <Icon n="crown" size={22} /><h3 style={{ margin: '8px 0 2px' }}>Abonnements IPTV</h3><p className="muted" style={{ margin: 0, fontSize: 13 }}>Formules & appareils</p>
          </a>
        </div>
      </section>

      {state?.hasAccess && <section className="card" aria-label="Abonnement actif">
        <h2>OMNIX+ actif · {planName(state.subscription.plan_id)}</h2>
        <p>{state.subscription.lifetime ? 'Accès à vie' : state.subscription.current_period_end ? `Période payée jusqu’au ${new Date(state.subscription.current_period_end).toLocaleDateString('fr-FR')}` : 'Abonnement actif'}</p>
        <button className="btn ghost" onClick={portal} disabled={busy === 'portal'}>{busy === 'portal' ? 'Ouverture…' : 'Gérer mon abonnement et mes paiements'}</button>
      </section>}

      <section className="plus-offers" aria-label="Formules OMNIX Plus">
        {!state && <p className="muted">Vérification de la disponibilité du paiement…</p>}
        <div className="plans-grid">
          {plans.map((plan) => {
            const offer = state?.offers?.[plan.id];
            const canBuy = !!state?.configured && !state.hasAccess && !!offer && !!state.termsUrl && !!state.refundUrl;
            return <article className={`plan-card${plan.featured ? ' featured' : ''}`} key={plan.id}>
              {plan.featured && <span className="plan-ribbon">ENGAGEMENT 12 MOIS</span>}
              <h2>{plan.name}</h2>
              <p className="plan-summary">{plan.description}</p>
              <p className="plus-duration">{plan.duration}</p>
              <div className="plan-price">{offer ? money(offer.amountMinor, offer.currency) : 'Tarif indisponible'}</div>
              <p className="plus-term"><b>Facturation :</b> {plan.billingMode === 'one-time' ? 'Paiement unique' : plan.billingMode === 'annual' ? 'Récurrente, chaque année' : 'Récurrente, chaque mois'}</p>
              <ul>{plan.benefits.map((benefit) => <li key={benefit}><span aria-hidden="true">✓</span>{benefit}</li>)}</ul>
              <button className="btn" type="button" disabled={!canBuy || !!busy || !accepted} onClick={() => void checkout(plan.id)}>
                {busy === plan.id ? 'Redirection sécurisée…' : canBuy ? 'Continuer vers le paiement sécurisé' : 'Paiement indisponible'}
              </button>
            </article>;
          })}
        </div>
        {state?.configured && state.termsUrl && state.refundUrl && !state.hasAccess && <label className="card row" style={{ alignItems: 'flex-start', gap: 10 }}>
          <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} style={{ width: 18, marginTop: 2 }} />
          <span>J’ai lu et j’accepte les <a href={state.termsUrl} target="_blank" rel="noreferrer">conditions de vente</a> et la <a href={state.refundUrl} target="_blank" rel="noreferrer">politique de remboursement</a>. Le prix, la devise et la périodicité de la formule sélectionnée seront affichés et confirmés par Stripe avant paiement.</span>
        </label>}
        {!state?.configured && <div className="card"><b>Vente désactivée — configuration incomplète</b><p className="muted">Aucun paiement ni droit premium n’est simulé. Un administrateur doit encore configurer et valider le compte Stripe live, les trois prix, les taxes, le portail client, les notifications et les documents légaux.</p></div>}
        {err && <p className="err" role="alert">{err}</p>}
      </section>

      <section className="plus-policy" aria-labelledby="plus-policy-title">
        <div className="plus-section-heading"><div><span className="plans-eyebrow"><Icon n="shield" size={15} /> TRANSPARENCE</span><h2 id="plus-policy-title">Mon compte OMNIX+</h2></div></div>
        <div className="plus-policy-grid">
          <article className="card"><h3>Statut du paiement</h3><p>{state?.subscription ? `${planName(state.subscription.plan_id)} · ${state.subscription.status}` : state ? 'Aucun abonnement enregistré.' : 'Chargement…'}</p>{state?.subscription?.status === 'past_due' && <p className="err">Paiement en attente/échoué : utilise le portail de facturation pour mettre à jour le moyen de paiement.</p>}</article>
          <article className="card"><h3>Factures et historique</h3>{invoices.length ? <ul>{invoices.map((invoice) => <li key={invoice.id}>{new Date(invoice.created_at).toLocaleDateString('fr-FR')} · {planName(invoice.plan_id)} · {money(Number(invoice.amount_minor), invoice.currency)} · {invoice.status}{invoice.invoice_url && <> — <a href={invoice.invoice_url} target="_blank" rel="noreferrer">Facture</a></>}{invoice.receipt_url && <> · <a href={invoice.receipt_url} target="_blank" rel="noreferrer">Reçu</a></>}</li>)}</ul> : <p className="muted">Aucune transaction enregistrée.</p>}</article>
          <article className="card"><h3>Accès et résiliation</h3><p>Le statut d’accès est confirmé par le serveur à partir des notifications signées de Stripe, jamais depuis le navigateur. Si tu résilies, l’accès reste actif jusqu’à la fin de la période payée selon le statut envoyé par Stripe.</p>{state?.subscription?.stripe_customer_id && <button className="btn ghost" onClick={portal} disabled={!!busy}>Gérer ou résilier dans le portail Stripe</button>}</article>
        </div>
      </section>
      <p className="plans-disclaimer">Les contenus/avantages exclusifs ne sont pas encore définis dans OMNIX+. Les produits vidéo tiers, tarifs, territoires et droits restent indépendants et ne sont pas inclus sans accord documenté.</p>
    </main>
  );
}
