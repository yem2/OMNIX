// OMNIX+ billing: Stripe Checkout/Portal, signed webhooks, and server-side entitlement records.
// Payment is intentionally fail-closed until live Stripe, prices, legal URLs, and tax are configured.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ApiError, getStore } from './store.mjs';

const PRICE_ENV = { monthly: 'STRIPE_PRICE_PLUS_MONTHLY', annual: 'STRIPE_PRICE_PLUS_ANNUAL', lifetime: 'STRIPE_PRICE_PLUS_LIFETIME' };
const allowedStates = new Set(['pending', 'active', 'past_due', 'canceled', 'unpaid', 'expired']);
const stripeKey = () => process.env.STRIPE_SECRET_KEY || '';
const appUrl = () => String(process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || '').replace(/\/+$/, '');
const ready = () => {
  const key = stripeKey();
  const prod = process.env.NODE_ENV === 'production';
  return !!key && (!prod || key.startsWith('sk_live_')) && !!process.env.STRIPE_WEBHOOK_SECRET &&
    Object.values(PRICE_ENV).every((keyName) => /^price_[A-Za-z0-9]+$/.test(process.env[keyName] || '')) &&
    /^https:\/\//i.test(appUrl()) && /^https:\/\//i.test(process.env.OMNIX_PLUS_TERMS_URL || '') &&
    /^https:\/\//i.test(process.env.OMNIX_PLUS_REFUND_POLICY_URL || '') && !!process.env.OMNIX_PLUS_TERMS_VERSION &&
    process.env.STRIPE_AUTOMATIC_TAX_ENABLED === 'true' &&
    /^bpc_[A-Za-z0-9]+$/.test(process.env.STRIPE_PORTAL_CONFIGURATION_ID || '') &&
    process.env.STRIPE_CUSTOMER_EMAILS_ENABLED === 'true' &&
    process.env.STRIPE_ANNUAL_REMINDERS_ENABLED === 'true' &&
    process.env.OMNIX_PLUS_DISPUTE_WORKFLOW_ENABLED === 'true' &&
    process.env.OMNIX_PLUS_MONITORING_ENABLED === 'true';
};
function requireUid(ctx) { if (!ctx.uid) throw new ApiError(ctx.identityError ? 503 : 401, ctx.identityError ? 'Identité temporairement indisponible' : 'Authentification requise'); }
async function pgStore() {
  const store = await getStore();
  if (!store.pool) throw new ApiError(503, 'La facturation OMNIX+ nécessite la base PostgreSQL de production');
  return store;
}
function checkStripe(res, data) {
  if (!res.ok) throw new ApiError(502, data?.error?.message || `Stripe a répondu HTTP ${res.status}`);
  return data;
}
async function stripeGet(path) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, { headers: { Authorization: `Bearer ${stripeKey()}` }, cache: 'no-store', signal: AbortSignal.timeout(12000) });
  return checkStripe(res, await res.json().catch(() => null));
}
async function stripePost(path, values) {
  const form = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== null) form.set(key, String(value));
  const res = await fetch(`https://api.stripe.com/v1/${path}`, { method: 'POST', headers: { Authorization: `Bearer ${stripeKey()}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form, signal: AbortSignal.timeout(12000) });
  return checkStripe(res, await res.json().catch(() => null));
}
function verifiedEvent(raw, signature) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET || '';
  if (!secret || !signature) throw new ApiError(400, 'Signature Stripe manquante');
  const parts = signature.split(',').map((x) => x.trim().split('='));
  const ts = parts.find(([k]) => k === 't')?.[1];
  const signatures = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!ts || Math.abs(Date.now() / 1000 - Number(ts)) > 300) throw new ApiError(400, 'Signature Stripe expirée ou invalide');
  const expected = createHmac('sha256', secret).update(`${ts}.`).update(raw).digest();
  const valid = signatures.some((value) => {
    if (!/^[a-f0-9]{64}$/i.test(value)) return false;
    const actual = Buffer.from(value, 'hex');
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  });
  if (!valid) throw new ApiError(400, 'Signature Stripe invalide');
  try { return JSON.parse(raw.toString('utf8')); } catch { throw new ApiError(400, 'Événement Stripe invalide'); }
}

async function processEvent(store, event) {
  const client = await store.pool.connect();
  try {
    await client.query('BEGIN');
    const inserted = await client.query('INSERT INTO omnix_plus_events (event_id, event_type) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING event_id', [event.id, event.type]);
    if (!inserted.rowCount) { await client.query('COMMIT'); return { received: true, duplicate: true }; }
    const obj = event.data?.object || {};
    const session = event.type === 'checkout.session.completed' ? obj : null;
    let uid = session?.client_reference_id || session?.metadata?.user_id || null;
    const subId = session?.subscription || obj.subscription || obj.parent?.subscription_details?.subscription || obj.id;
    const customer = session?.customer || obj.customer || null;
    const metadata = obj.metadata || obj.parent?.subscription_details?.metadata || {};
    const planId = session?.metadata?.plan_id || metadata.plan_id || null;
    const periodEnd = obj.current_period_end ? new Date(Number(obj.current_period_end) * 1000) :
      (obj.lines?.data?.[0]?.period?.end ? new Date(Number(obj.lines.data[0].period.end) * 1000) : null);

    if (session && uid && ['monthly', 'annual', 'lifetime'].includes(planId)) {
      const paid = session.payment_status === 'paid' || session.payment_status === 'no_payment_required';
      const isLife = planId === 'lifetime';
      const status = paid && isLife ? 'active' : paid ? 'active' : 'pending';
      await client.query(`INSERT INTO omnix_plus_subscriptions (user_id, plan_id, status, started_at, current_period_end, stripe_customer_id, stripe_subscription_id, stripe_checkout_session_id, lifetime)
        VALUES ($1,$2,$3,CASE WHEN $3='active' THEN now() ELSE NULL END,$4,$5,$6,$7,$8)
        ON CONFLICT (user_id) DO UPDATE SET plan_id=EXCLUDED.plan_id, status=EXCLUDED.status,
        started_at=COALESCE(omnix_plus_subscriptions.started_at, EXCLUDED.started_at), current_period_end=EXCLUDED.current_period_end,
        stripe_customer_id=COALESCE(EXCLUDED.stripe_customer_id, omnix_plus_subscriptions.stripe_customer_id),
        stripe_subscription_id=COALESCE(EXCLUDED.stripe_subscription_id, omnix_plus_subscriptions.stripe_subscription_id),
        stripe_checkout_session_id=EXCLUDED.stripe_checkout_session_id, lifetime=EXCLUDED.lifetime, updated_at=now()`,
      [uid, planId, status, periodEnd, customer, session.subscription || null, session.id, isLife]);
      // For lifetime offers the Checkout session enables Stripe's invoice creation; the
      // corresponding invoice.paid event is the single auditable transaction row.
    }
    if (event.type === 'checkout.session.expired') {
      await client.query(`UPDATE omnix_plus_subscriptions SET status='expired', updated_at=now()
        WHERE stripe_checkout_session_id=$1 AND status='pending'`, [obj.id]);
    }
    if (event.type === 'charge.refunded') {
      const paymentIntent = typeof obj.payment_intent === 'string' ? obj.payment_intent : obj.payment_intent?.id;
      const transaction = await client.query('SELECT user_id,amount_minor FROM omnix_plus_transactions WHERE stripe_payment_intent_id=$1 LIMIT 1 FOR UPDATE', [paymentIntent || '']);
      const uid = transaction.rows[0]?.user_id;
      const fullyRefunded = !!obj.refunded || Number(obj.amount_refunded || 0) >= Number(transaction.rows[0]?.amount_minor || 0);
      await client.query(`INSERT INTO omnix_plus_refunds (charge_id,payment_intent_id,user_id,amount_refunded,fully_refunded,event_id)
        VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (charge_id) DO UPDATE SET user_id=COALESCE(EXCLUDED.user_id,omnix_plus_refunds.user_id),
        amount_refunded=GREATEST(omnix_plus_refunds.amount_refunded,EXCLUDED.amount_refunded),fully_refunded=omnix_plus_refunds.fully_refunded,event_id=EXCLUDED.event_id,updated_at=now()`,
      [obj.id, paymentIntent || null, uid, Number(obj.amount_refunded) || 0, fullyRefunded, event.id]);
      if (uid && fullyRefunded) {
        await client.query("UPDATE omnix_plus_transactions SET status='refunded' WHERE stripe_payment_intent_id=$1", [paymentIntent]);
        await client.query("UPDATE omnix_plus_subscriptions SET status='expired',updated_at=now() WHERE user_id=$1 AND lifetime=true", [uid]);
      }
    }
    if (['charge.dispute.created', 'charge.dispute.updated', 'charge.dispute.closed'].includes(event.type)) {
      const paymentIntent = typeof obj.payment_intent === 'string' ? obj.payment_intent : obj.payment_intent?.id;
      const transaction = await client.query('SELECT user_id FROM omnix_plus_transactions WHERE stripe_payment_intent_id=$1 LIMIT 1', [paymentIntent || '']);
      await client.query(`INSERT INTO omnix_plus_disputes (dispute_id,payment_intent_id,user_id,status,amount_minor,currency,evidence_due_by,event_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (dispute_id) DO UPDATE SET status=EXCLUDED.status,
        evidence_due_by=EXCLUDED.evidence_due_by,event_id=EXCLUDED.event_id,updated_at=now()`,
      [obj.id, paymentIntent || null, transaction.rows[0]?.user_id || null, obj.status || event.type, Number(obj.amount) || 0, String(obj.currency || '').toUpperCase(), obj.evidence_details?.due_by ? new Date(Number(obj.evidence_details.due_by) * 1000) : null, event.id]);
    }
    if (event.type === 'invoice.paid' || event.type === 'invoice.payment_failed') {
      const invoice = obj;
      const subscriptionId = invoice.subscription || invoice.parent?.subscription_details?.subscription;
      const found = await client.query('SELECT user_id, plan_id FROM omnix_plus_subscriptions WHERE stripe_subscription_id=$1 FOR UPDATE', [subscriptionId || '']);
      uid = found.rows[0]?.user_id || invoice.metadata?.user_id || null;
      if (uid) {
        const status = event.type === 'invoice.paid' ? 'active' : 'past_due';
        await client.query(`UPDATE omnix_plus_subscriptions SET status=$2, current_period_end=COALESCE($3,current_period_end), updated_at=now() WHERE user_id=$1`, [uid, status, periodEnd]);
        await writeTransaction(client, { event, uid, planId: found.rows[0]?.plan_id || invoice.metadata?.plan_id, obj: invoice, status: event.type === 'invoice.paid' ? 'paid' : 'failed' });
      }
    }
    if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
      const status = event.type === 'customer.subscription.deleted' ? 'canceled' :
        (obj.status === 'active' || obj.status === 'trialing' ? 'active' : obj.status === 'incomplete_expired' ? 'expired' : (allowedStates.has(obj.status) ? obj.status : 'pending'));
      const priceId = obj.items?.data?.[0]?.price?.id;
      const changedPlan = Object.entries(PRICE_ENV).find(([, envName]) => process.env[envName] && process.env[envName] === priceId)?.[0] || null;
      await client.query(`UPDATE omnix_plus_subscriptions SET status=$2, current_period_end=$3, cancel_at_period_end=$4,
        plan_id=COALESCE($5,plan_id), updated_at=now() WHERE stripe_subscription_id=$1`, [obj.id, status, periodEnd, !!obj.cancel_at_period_end, changedPlan]);
    }
    await client.query('COMMIT');
    return { received: true };
  } catch (e) { try { await client.query('ROLLBACK'); } catch {} throw e; }
  finally { client.release(); }
}
async function writeTransaction(client, { event, uid, planId, obj, status }) {
  const amount = Number(obj.amount_total ?? obj.amount_paid ?? obj.amount_due ?? 0);
  await client.query(`INSERT INTO omnix_plus_transactions (event_id, user_id, plan_id, stripe_invoice_id, stripe_payment_intent_id, amount_minor, currency, status, invoice_url, receipt_url)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (event_id) DO NOTHING`,
  [event.id, uid, planId, obj.invoice || null, obj.payment_intent || null, amount, String(obj.currency || 'xof').toUpperCase(), status, obj.hosted_invoice_url || null, obj.receipt_url || null]);
  if (obj.payment_intent) {
    const refund = await client.query('SELECT fully_refunded FROM omnix_plus_refunds WHERE payment_intent_id=$1 ORDER BY updated_at DESC LIMIT 1', [obj.payment_intent]);
    if (refund.rows[0]?.fully_refunded) {
      await client.query("UPDATE omnix_plus_transactions SET status='refunded' WHERE event_id=$1", [event.id]);
      await client.query("UPDATE omnix_plus_subscriptions SET status='expired',updated_at=now() WHERE user_id=$1 AND lifetime=true", [uid]);
    }
  }
}

async function readJson(ctx) {
  try { return JSON.parse(await ctx.text()); } catch { throw new ApiError(400, 'JSON invalide'); }
}

export async function omnixPlusRoute(method, path, ctx) {
  const isWebhook = path.endsWith('/webhook');
  if (isWebhook && method === 'POST') {
    if (!process.env.STRIPE_WEBHOOK_SECRET) throw new ApiError(503, 'Webhook Stripe non configuré');
    const raw = await ctx.raw();
    const event = verifiedEvent(raw, ctx.stripeSignature || '');
    const store = await pgStore();
    return await processEvent(store, event);
  }
  requireUid(ctx);
  if (path.endsWith('/status') && method === 'GET') {
    const store = await pgStore();
    const { rows } = await store.pool.query('SELECT plan_id,status,started_at,current_period_end,cancel_at_period_end,lifetime FROM omnix_plus_subscriptions WHERE user_id=$1', [ctx.uid]);
    const s = rows[0] || null;
    const configured = ready();
    const access = !!s && s.status === 'active' && (s.lifetime || !s.current_period_end || new Date(s.current_period_end).getTime() > Date.now());
    let offers = null;
    if (configured) {
      offers = {};
      for (const [planId, envName] of Object.entries(PRICE_ENV)) {
        const price = await stripeGet(`prices/${encodeURIComponent(process.env[envName])}`);
        const intervalValid = planId === 'monthly' ? price?.recurring?.interval === 'month' : planId === 'annual' ? price?.recurring?.interval === 'year' : !price?.recurring;
        if (!price?.active || (!Number.isInteger(price.unit_amount) || price.unit_amount <= 0) || !price?.currency || !intervalValid) throw new ApiError(503, `Le tarif Stripe ${planId} est inactif ou ne correspond pas à la périodicité prévue`);
        offers[planId] = { amountMinor: price.unit_amount, currency: String(price.currency).toUpperCase(), recurring: price.recurring || null };
      }
    }
    return { configured, subscription: s, hasAccess: access, termsUrl: process.env.OMNIX_PLUS_TERMS_URL || null, refundUrl: process.env.OMNIX_PLUS_REFUND_POLICY_URL || null, termsVersion: process.env.OMNIX_PLUS_TERMS_VERSION || null, offers };
  }
  if (path.endsWith('/invoices') && method === 'GET') {
    const store = await pgStore();
    const { rows } = await store.pool.query('SELECT id,plan_id,amount_minor,currency,status,invoice_url,receipt_url,created_at FROM omnix_plus_transactions WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100', [ctx.uid]);
    return { items: rows };
  }
  if (path.endsWith('/checkout') && method === 'POST') {
    if (!ready()) throw new ApiError(503, 'OMNIX+ n’est pas encore ouvert : configuration de paiement, prix, fiscalité et documents légaux incomplets.');
    const body = await readJson(ctx);
    const planId = String(body.planId || '');
    if (!PRICE_ENV[planId]) throw new ApiError(400, 'Formule OMNIX+ invalide');
    if (body.acceptTerms !== true) throw new ApiError(400, 'Accepte les conditions de vente avant de poursuivre');
    const store = await pgStore();
    const plansConfig = await store.docGet('site_config', 'plans');
    const selectedPlan = Array.isArray(plansConfig?.items) ? plansConfig.items.find((p) => p.id === planId) : null;
    if (!selectedPlan || selectedPlan.active !== true) throw new ApiError(403, 'Les paiements de cette formule sont désactivés par l’administration.');
    const client = await store.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtext('omnix_plus_checkout:' || $1))", [ctx.uid]);
      const { rows } = await client.query('SELECT status,current_period_end,lifetime,stripe_customer_id FROM omnix_plus_subscriptions WHERE user_id=$1 FOR UPDATE', [ctx.uid]);
      const current = rows[0];
      if (current && (current.lifetime || ['active', 'pending', 'past_due', 'unpaid'].includes(current.status) && (!current.current_period_end || new Date(current.current_period_end).getTime() > Date.now()))) throw new ApiError(409, 'Un abonnement OMNIX+ est déjà actif ou en cours sur ce compte. Gère-le depuis le portail de facturation.');
      const mode = planId === 'lifetime' ? 'payment' : 'subscription';
      const values = {
        mode,
        'line_items[0][price]': process.env[PRICE_ENV[planId]], 'line_items[0][quantity]': 1,
        success_url: `${appUrl()}/plus?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appUrl()}/plus?checkout=cancelled`,
        client_reference_id: ctx.uid,
        'metadata[user_id]': ctx.uid, 'metadata[plan_id]': planId, 'metadata[terms_version]': process.env.OMNIX_PLUS_TERMS_VERSION,
        'metadata[terms_accepted_at]': new Date().toISOString(),
        'subscription_data[metadata][user_id]': mode === 'subscription' ? ctx.uid : undefined,
        'subscription_data[metadata][plan_id]': mode === 'subscription' ? planId : undefined,
        'invoice_creation[enabled]': mode === 'payment' ? 'true' : undefined,
        'invoice_creation[invoice_data][metadata][user_id]': mode === 'payment' ? ctx.uid : undefined,
        'invoice_creation[invoice_data][metadata][plan_id]': mode === 'payment' ? planId : undefined,
        'consent_collection[terms_of_service]': 'required',
        'automatic_tax[enabled]': 'true',
        customer: current?.stripe_customer_id || undefined,
        customer_creation: mode === 'payment' && !current?.stripe_customer_id ? 'always' : undefined,
      };
      const result = await stripePost('checkout/sessions', values);
      if (!result?.url || !result.url.startsWith('https://checkout.stripe.com/')) throw new ApiError(502, 'Stripe n’a pas retourné une session de paiement valide');
      await client.query(`INSERT INTO omnix_plus_subscriptions (user_id,plan_id,status,stripe_customer_id,stripe_checkout_session_id,lifetime)
        VALUES ($1,$2,'pending',$3,$4,false) ON CONFLICT (user_id) DO UPDATE SET plan_id=EXCLUDED.plan_id,status='pending',
        stripe_customer_id=COALESCE(EXCLUDED.stripe_customer_id,omnix_plus_subscriptions.stripe_customer_id),
        stripe_checkout_session_id=EXCLUDED.stripe_checkout_session_id,lifetime=false,updated_at=now()`,
      [ctx.uid, planId, current?.stripe_customer_id || null, result.id]);
      await client.query('INSERT INTO omnix_plus_consents (user_id,plan_id,terms_version,terms_url,refund_policy_url) VALUES ($1,$2,$3,$4,$5)',
        [ctx.uid, planId, process.env.OMNIX_PLUS_TERMS_VERSION, process.env.OMNIX_PLUS_TERMS_URL, process.env.OMNIX_PLUS_REFUND_POLICY_URL]);
      await client.query('COMMIT');
      return { url: result.url };
    } catch (e) { try { await client.query('ROLLBACK'); } catch {} throw e; }
    finally { client.release(); }
  }
  if (path.endsWith('/portal') && method === 'POST') {
    if (!stripeKey() || (process.env.NODE_ENV === 'production' && !stripeKey().startsWith('sk_live_'))) throw new ApiError(503, 'Portail de paiement non configuré en production');
    const store = await pgStore();
    const { rows } = await store.pool.query('SELECT stripe_customer_id FROM omnix_plus_subscriptions WHERE user_id=$1', [ctx.uid]);
    const customer = rows[0]?.stripe_customer_id;
    if (!customer) throw new ApiError(404, 'Aucun compte de paiement associé');
    const returnUrl = appUrl();
    if (!/^https:\/\//i.test(returnUrl)) throw new ApiError(503, 'APP_URL HTTPS non configurée');
    const result = await stripePost('billing_portal/sessions', { customer, configuration: process.env.STRIPE_PORTAL_CONFIGURATION_ID, return_url: `${returnUrl}/plus` });
    if (!result?.url || !/^https:\/\/billing\.stripe\.com\//.test(result.url)) throw new ApiError(502, 'Stripe n’a pas retourné de lien de portail valide');
    return { url: result.url };
  }
  throw new ApiError(404, `OMNIX+ : ${method} ${path}`);
}

export async function requireOmnixPlus(uid) {
  if (!uid) throw new ApiError(401, 'Authentification requise');
  const store = await pgStore();
  const { rows } = await store.pool.query(`SELECT status,current_period_end,lifetime FROM omnix_plus_subscriptions WHERE user_id=$1`, [uid]);
  const s = rows[0];
  if (!s || s.status !== 'active' || (!s.lifetime && s.current_period_end && new Date(s.current_period_end).getTime() <= Date.now())) throw new ApiError(403, 'Un abonnement OMNIX+ actif est requis');
  return true;
}
