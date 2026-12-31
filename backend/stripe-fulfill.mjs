// Stripe fulfillment shared with the platform relay mount (/api/pay/relay in
// worker.mjs). fulfillStripeEvent receives an ALREADY VERIFIED Stripe event:
// lib/shipsite-relay.mjs has checked the OWNER_RELAY_SECRET signature, the
// livemode flag, the shipsite_project_id tag and event-id dedupe (in
// shipsite_relay_events) before calling. No Stripe-Signature or relay-secret
// check happens here — the function would accept anything it is handed.
//
// The site's own /api/pay/webhook stays the Waffo handler (backend/pay.mjs).
// Both paths write the same tables with the same rules: the orders row, the
// users row (tier / credits / plan_until) and the pay_events ledger, deduped
// by order/business effect so a redelivery never double-grants.
import { PAYMENT_TIERS } from "./waffo.mjs";

const PACK_TIER = "pack-50";
const PACK_CREDITS = 50;

function nowIso() {
  return new Date().toISOString();
}

function usdAmount(cents) {
  const n = Number(cents);
  if (!Number.isFinite(n)) return null;
  return Math.round(n) / 100;
}

function isoFromUnix(seconds) {
  const n = Number(seconds);
  if (!Number.isFinite(n) || n <= 0) return null;
  return new Date(n * 1000).toISOString();
}

function eventObjectId(event) {
  return String(event?.id ?? "");
}

// One delivery per Stripe event, across both receivers: the relay dedupes by
// event id in shipsite_relay_events, this ledger keeps the site's own record
// (and dedupes refund business-effects that carry no order of their own).
async function firstTimeEvent(db, kind, eventId, orderId) {
  if (!db || !eventId) return true;
  try {
    const inserted = await db
      .prepare("INSERT OR IGNORE INTO pay_events (event_type, event_id, order_id, processed_at) VALUES (?, ?, ?, ?)")
      .bind(kind, eventId, orderId ?? "", nowIso())
      .run();
    return (inserted?.meta?.changes ?? 0) !== 0;
  } catch {
    return true; // a ledger hiccup must not drop a verified payment
  }
}

async function orderRow(db, orderId) {
  if (!db || !orderId) return null;
  try {
    return await db
      .prepare("SELECT id, status, tier, email, product FROM orders WHERE id = ? OR provider_ref = ? LIMIT 1")
      .bind(orderId, orderId)
      .first();
  } catch {
    return null;
  }
}

async function writeOrder(db, { id, tier, product, email, status, amountUsd }) {
  if (!db || !id) return null;
  const existing = await orderRow(db, id);
  if (existing) {
    await db
      .prepare("UPDATE orders SET status = ?, amount_usd = COALESCE(?, amount_usd) WHERE id = ?")
      .bind(status, amountUsd ?? null, existing.id)
      .run();
    return { row: existing, fresh: false };
  }
  await db
    .prepare(
      "INSERT INTO orders (id, user_id, email, provider, product, tier, status, amount_usd, provider_ref, created_at) VALUES (?, NULL, ?, 'stripe', ?, ?, ?, ?, ?, ?)",
    )
    .bind(id, email ?? null, product ?? null, tier ?? null, status, amountUsd ?? null, id, nowIso())
    .run();
  return { row: null, fresh: true };
}

async function ensureUserRow(db, email) {
  if (!db || !email) return;
  const existing = await db.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
  if (existing) return;
  await db
    .prepare("INSERT INTO users (id, email, tier, credits, created_at) VALUES (?, ?, 'free', 0, ?)")
    .bind(`u_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`, email, nowIso())
    .run();
}

// The entitlement rules the Waffo webhook applies, applied identically here:
// the pack adds its credits once per completed order, a plan sets the tier
// (plan_until is written by the cancel path, never by the grant).
async function grantPurchase(db, { email, tier, orderId }) {
  if (!db || !email) return;
  const def = PAYMENT_TIERS[tier] ?? null;
  if (!def) return;
  await ensureUserRow(db, email);
  if (def.kind === "onetime") {
    await db.prepare("UPDATE users SET credits = credits + ? WHERE email = ?").bind(PACK_CREDITS, email).run();
  } else {
    await db.prepare("UPDATE users SET tier = ?, plan_until = NULL WHERE email = ?").bind(tier, email).run();
  }
}

function orderRefFrom(meta, session) {
  return String(meta?.order_id ?? session?.client_reference_id ?? "").trim() || null;
}

async function fulfillCheckout(db, event) {
  const session = event?.data?.object ?? null;
  if (!session) return false;
  const meta = session.metadata ?? {};
  // An unpaid session stays pending: async payment lands through
  // checkout.session.async_payment_succeeded (payment_status=paid).
  const status = String(session.payment_status ?? "unpaid");
  if (status !== "paid") return { received: true, pending: true };

  const tier = String(meta.shipsite_tier_id ?? "").trim() || null;
  const orderRef = orderRefFrom(meta, session);
  const email =
    session.customer_details?.email ?? session.customer_email ?? null;
  const amountUsd = usdAmount(session.amount_total);

  const existing = await orderRow(db, orderRef ?? session.id);
  // Business-effect dedupe: an order already paid is not granted twice.
  if (existing?.status === "paid" || existing?.status === "canceling") {
    return { received: true, duplicate: true };
  }
  const effectiveTier = tier ?? existing?.tier ?? null;
  const buyer = email ?? existing?.email ?? null;
  if (!effectiveTier || !PAYMENT_TIERS[effectiveTier]) {
    // Unverifiable: acknowledge, grant nothing (owner-accounts.md).
    return { received: true, unverified: true };
  }
  await writeOrder(db, {
    id: orderRef ?? session.id,
    tier: effectiveTier,
    product: session.line_items?.data?.[0]?.price?.product ?? existing?.product ?? null,
    email: buyer,
    status: "paid",
    amountUsd,
  });
  await grantPurchase(db, { email: buyer, tier: effectiveTier, orderId: orderRef ?? session.id });
  return { received: true };
}

async function fulfillRefund(db, event) {
  const charge = event?.data?.object ?? null;
  if (!charge) return false;
  const meta = charge.metadata ?? {};
  const orderRef = orderRefFrom(meta, charge) ?? String(charge.payment_intent ?? "");
  const refundId = String(charge.refunds?.data?.[0]?.id ?? event?.id ?? "");
  const existing = await orderRow(db, orderRef);
  if (!existing || existing.status !== "paid") {
    // A refund that matches no paid order of this project: acknowledge
    // without side effects (never grant, never revert twice).
    return { received: true, ignored: true };
  }
  if (!(await firstTimeEvent(db, "stripe_refund", refundId, existing.id))) {
    return { received: true, duplicate: true };
  }
  await db.prepare("UPDATE orders SET status = 'refunded' WHERE id = ?").bind(existing.id).run();
  const email = existing.email;
  if (email) {
    if (existing.tier === PACK_TIER) {
      await db.prepare("UPDATE users SET credits = MAX(0, credits - ?) WHERE email = ?").bind(PACK_CREDITS, email).run();
    } else {
      await db.prepare("UPDATE users SET tier = 'free', plan_until = NULL WHERE email = ?").bind(email).run();
    }
  }
  return { received: true };
}

async function fulfillSubscriptionDeleted(db, event) {
  const subscription = event?.data?.object ?? null;
  if (!subscription) return false;
  const meta = subscription.metadata ?? {};
  const orderRef = orderRefFrom(meta, subscription);
  const existing = await orderRow(db, orderRef);
  if (!existing || (existing.status !== "paid" && existing.status !== "canceling")) {
    return { received: true, ignored: true };
  }
  await db.prepare("UPDATE orders SET status = 'canceling' WHERE id = ?").bind(existing.id).run();
  const email = existing.email;
  if (email) {
    const periodEnd = isoFromUnix(subscription.current_period_end ?? subscription.items?.data?.[0]?.current_period_end);
    if (periodEnd) {
      // Cancelling stops the next charge; the plan stays active to the end
      // of the period already paid for (the webhook's rule, kept here).
      await db.prepare("UPDATE users SET plan_until = ? WHERE email = ?").bind(periodEnd, email).run();
    } else {
      await db.prepare("UPDATE users SET tier = 'free', plan_until = NULL WHERE email = ?").bind(email).run();
    }
  }
  return { received: true };
}

// Verifies nothing; fulfills a verified Stripe event. Returns a result object
// only after the DB writes commit; throws on failure so the relay answers
// non-2xx and the platform retries.
export async function fulfillStripeEvent(event, env) {
  const db = env?.DB ?? null;
  if (!db) return false;
  const type = String(event?.type ?? "");
  const eventId = eventObjectId(event);
  const result = await (async () => {
    if (type === "checkout.session.completed" || type === "checkout.session.async_payment_succeeded") {
      return fulfillCheckout(db, event);
    }
    if (type === "charge.refunded") {
      return fulfillRefund(db, event);
    }
    if (type === "customer.subscription.deleted") {
      return fulfillSubscriptionDeleted(db, event);
    }
    // Unrelated notifications are acknowledged without side effects.
    return { received: true, ignored: true };
  })();
  await firstTimeEvent(db, `stripe_${type || "unknown"}`, eventId, null);
  return result;
}
