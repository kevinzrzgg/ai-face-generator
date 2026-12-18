// Abandoned-checkout recovery (owner request orq_rhdosi41re). The pay funnel
// (backend/pay.mjs) records checkout_open/started/completed, but an order
// that sits 'pending' forever is invisible in the aggregate: nobody can tell
// WHO abandoned payment. This routine runs from worker.mjs's scheduled
// handler and does exactly two things:
//   1. marks: one shipsite_events pay event "checkout_abandoned" per pending
//      order older than 24h that has no later order for the same buyer and
//      product (the guard re-checks for an existing event, so it is written
//      at most once per order whatever the schedule);
//   2. reminds: for such an order, exactly one email — but only when ALL of
//      (a) emailReady(env) (backend/email.mjs), (b) the buyer's explicit
//      reminder_consent on their users row (NULL/missing/0 = no consent),
//      (c) no "checkout_reminder_sent" event for that order yet — hold.
//      When any condition is missing, nothing is sent and nobody is
//      contacted: no guessed or enriched contact data, ever.
// Everything fails soft: a broken scan or send is logged, never thrown into
// the schedule; each order is processed in its own try/catch.
import { emailReady, sendEmail } from "./email.mjs";
import { TIERS } from "./pay.mjs";

const ABANDONED_AFTER_HOURS = 24;
// One scan per run; the schedule re-runs it, the guards keep the writes idempotent.
const SCAN_LIMIT = 200;

async function insertPayEvent(env, name, props) {
  const id = `evs_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  await env.DB.prepare(
    "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)",
  ).bind(id, name, "", JSON.stringify(props ?? {}).slice(0, 2000), new Date().toISOString(), "").run();
}

// props is JSON text, so the exact quoted token '"order":"<id>"' can only be
// this order's own event (order ids are hex/uuid, never contain quotes).
async function hasPayEventForOrder(env, name, orderId) {
  const row = await env.DB.prepare(
    "SELECT id FROM shipsite_events WHERE name = ? AND instr(props, ?) > 0 LIMIT 1",
  ).bind(name, `"order":"${orderId}"`).first();
  return Boolean(row);
}

// Pending orders older than the cutoff whose buyer+product has no later
// order: the buyer gave up on this one. Null-safe buyer key (COALESCE +
// IS): checkout always stores user_id and email, an order missing both has
// no buyer identity and stands alone.
async function abandonedOrders(env, cutoffIso) {
  const result = await env.DB.prepare(
    `SELECT o.id, o.user_id, o.email, o.tier, o.product, o.created_at
       FROM orders o
      WHERE o.status = 'pending' AND o.created_at <= ?
        AND NOT EXISTS (
          SELECT 1 FROM orders later
           WHERE later.product IS o.product
             AND COALESCE(later.user_id, later.email) IS COALESCE(o.user_id, o.email)
             AND later.created_at > o.created_at
        )
      ORDER BY o.created_at ASC LIMIT ${SCAN_LIMIT}`,
  ).bind(cutoffIso).all();
  return result?.results ?? [];
}

async function maybeSendReminder(env, order) {
  // (a) the owner's email service must be bound on this Worker.
  if (!emailReady(env)) return false;
  const email = String(order.email ?? "").trim();
  if (!email) return false;
  // (b) the buyer's explicit reminder consent on their users row.
  const user = await env.DB.prepare(
    "SELECT reminder_consent FROM users WHERE id = ? OR email = ? LIMIT 1",
  ).bind(order.user_id ?? "", email).first();
  const consent = user?.reminder_consent;
  if (consent !== 1 && consent !== true) return false;
  // (c) exactly one reminder per order, ever.
  if (await hasPayEventForOrder(env, "checkout_reminder_sent", order.id)) return false;
  const base = String(env.NEXT_PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
  if (!base) return false; // no honest link to resume, nothing is sent
  const planName = TIERS[order.tier]?.label ?? order.tier ?? "your plan";
  const link = `${base}/pricing/`;
  const result = await sendEmail(env, {
    to: email,
    subject: "Your unfinished order",
    text: `Your order for the ${planName} plan is still unfinished. You can choose a plan and continue any time: ${link}`,
    html: `<p>Your order for the <strong>${planName}</strong> plan is still unfinished.</p><p>You can choose a plan and continue any time: <a href="${link}">${link}</a></p>`,
  });
  // A send the provider did not confirm is recorded as nothing: no
  // "checkout_reminder_sent" exists, so a later run may retry honestly.
  if (!result?.ok) return false;
  await insertPayEvent(env, "checkout_reminder_sent", { order: order.id, tier: order.tier ?? null });
  return true;
}

export async function runCheckoutRecovery(env) {
  const summary = { checked: 0, marked: 0, reminded: 0 };
  if (!env?.DB) return summary;
  try {
    const cutoff = new Date(Date.now() - ABANDONED_AFTER_HOURS * 3600 * 1000).toISOString();
    const orders = await abandonedOrders(env, cutoff);
    summary.checked = orders.length;
    for (const order of orders) {
      try {
        if (!(await hasPayEventForOrder(env, "checkout_abandoned", order.id))) {
          await insertPayEvent(env, "checkout_abandoned", {
            order: order.id,
            tier: order.tier ?? null,
            product: order.product ?? null,
            abandoned_after_hours: ABANDONED_AFTER_HOURS,
          });
          summary.marked += 1;
        }
        if (await maybeSendReminder(env, order)) summary.reminded += 1;
      } catch (error) {
        console.warn("checkout-recovery: order", order.id, String(error?.message ?? error).slice(0, 200));
      }
    }
  } catch (error) {
    console.warn("checkout-recovery failed:", String(error?.message ?? error).slice(0, 200));
  }
  return summary;
}
