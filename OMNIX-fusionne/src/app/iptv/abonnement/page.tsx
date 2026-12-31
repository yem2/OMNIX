'use client';
import { useEffect, useState } from 'react';
import { useRequireAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { E } from '@/lib/endpoints';

type Pkg = { id: string; code: string; name: string; deviceLimit: number; priceMinor: number; currency: string; period: 'month' | 'year'; features: string[] };
type Me = { subscription: { status: string; packageName: string; deviceLimit: number; currentPeriodEnd: string | null } | null; devices: { deviceId: string; name: string | null; lastSeen: string }[] };

function money(minor: number, currency: string) {
  try { return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(minor) + ' ' + currency; }
  catch { return `${minor} ${currency}`; }
}

const STATUS_LABEL: Record<string, string> = { pending: 'En attente', active: 'Actif', past_due: 'Paiement en retard', canceled: 'Résilié', expired: 'Expiré' };

/**
 * Formules OMNIX IPTV — affichage seul, aucun paiement branché pour l'instant
 * (voir iptv_subscriptions côté base : reste à 'pending' tant qu'aucun
 * prestataire de paiement n'est intégré). Le bouton « Souscrire » informe
 * plutôt que de lancer un paiement réel.
 */
export default function IptvAbonnement() {
  const { user } = useRequireAuth();
  const [plans, setPlans] = useState<Pkg[] | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!user) return;
    api<{ items: Pkg[] }>(E.iptvPlans).then((r) => setPlans(r.items)).catch((e) => setErr(e.message));
    api<Me>(E.iptvMe).then(setMe).catch(() => {});
  }, [user]);

  if (!user) return null;

  return (
    <>
      <h1>Abonnements IPTV</h1>

      {me?.subscription ? (
        <div className="card">
          <h2>Mon abonnement</h2>
          <p><b>{me.subscription.packageName}</b> — {STATUS_LABEL[me.subscription.status] ?? me.subscription.status}</p>
          {me.subscription.currentPeriodEnd && <p className="muted">Renouvellement : {new Date(me.subscription.currentPeriodEnd).toLocaleDateString('fr-FR')}</p>}
          <p className="muted">{me.devices.length} / {me.subscription.deviceLimit} appareil(s) utilisé(s)</p>
        </div>
      ) : (
        <p className="muted">Aucun abonnement actif pour l'instant — choisis une formule ci-dessous.</p>
      )}

      {err && <p className="err">{err}</p>}
      {!plans && !err && <p className="muted">Chargement…</p>}

      <div className="grid">
        {plans?.map((p) => (
          <div key={p.id} className="card">
            <h3>{p.name}</h3>
            <p style={{ fontSize: 22, fontWeight: 700 }}>{money(p.priceMinor, p.currency)}<small className="muted"> / {p.period === 'month' ? 'mois' : 'an'}</small></p>
            <ul>{p.features.map((f, i) => <li key={i}>{f}</li>)}</ul>
            <button className="btn ghost" disabled title="Paiement pas encore disponible">
              Bientôt disponible
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
