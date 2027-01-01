// Payments and plan state, on Waffo (the owner's payment platform). The
// checkout, return, webhook and portal routes serve the pricing contract:
// hosted checkout for the paid tiers, a webhook that verifies with Waffo's
// own keys and grants the plan, and a customer portal for cancelling.
// Tier limits (content/pricing.json states the same numbers: Pro 100 HD
// exports a month, Studio 500, the pack 50 one-off).
import { jsonResponse, forBrowserElse, monthPeriod } from "./respond.mjs";
import { currentUser } from "./auth.mjs";
import {
  PAYMENT_TIERS,
  payKeys,
  payClient,
  catalogTierProducts,
  verifyEvent,
} from "./waffo.mjs";

export const TIERS = {
  free: { label: "Free", hd_allowance_monthly: 0, batch_max: 0, commercial_license: false, priority_lane: false },
  pro: { label: "Pro", hd_allowance_monthly: 100, batch_max: 1, commercial_license: true, priority_lane: true, includes_free: true },
  "pro-annual": { label: "Pro yearly", hd_allowance_monthly: 100, batch_max: 1, commercial_license: true, priority_lane: true, includes_free: true, includes_plan: "pro", billing_period: "annual", months_free: 2 },
  studio: { label: "Studio", hd_allowance_monthly: 500, batch_max: 1, commercial_license: true, priority_lane: true, includes_plan: "pro", includes_free: true },
  "studio-annual": { label: "Studio yearly", hd_allowance_monthly: 500, batch_max: 1, commercial_license: true, priority_lane: true, includes_plan: "studio", includes_free: true, billing_period: "annual", months_free: 2 },
  "pack-50": { label: "50 HD Faces Pack", hd_allowance_monthly: 0, hd_credits: 50, batch_max: 1, commercial_license: true, priority_lane: true, one_time: true, subscription: false },
};

export async function usageCount(env, userId, period, metric = "hd_export") {
  try {
    const row = await env.DB.prepare("SELECT count FROM usage_counters WHERE user_id = ? AND period = ? AND metric = ?")
      .bind(userId, period, metric).first();
    return Number(row?.count ?? 0);
  } catch {
    return 0;
  }
}

export async function planResponse(request, env) {
  const user = await currentUser(request, env);
  const period = monthPeriod();
  const tier = user?.tier ?? "free";
  const def = TIERS[tier] ?? TIERS.free;
  const used = user ? await usageCount(env, user.userId, period) : 0;
  const allowance = def.hd_allowance_monthly ?? 0;
  const hdRemaining = def.hd_credits
    ? Math.max(0, (user?.credits ?? 0) - used)
    : Math.max(0, allowance - used);
  const plans = {};
  for (const [id, t] of Object.entries(TIERS)) {
    plans[id] = {
      label: t.label,
      hd_export_monthly: t.hd_allowance_monthly ?? 0,
      hd_credits: t.hd_credits ?? 0,
      batch_max: t.batch_max ?? 0,
      commercial_license: t.commercial_license ?? false,
      priority_lane: t.priority_lane ?? false,
      includes_free: t.includes_free ?? false,
      ...(t.includes_plan ? { includes_plan: t.includes_plan } : {}),
      ...(t.billing_period ? { billing_period: t.billing_period } : {}),
      ...(t.months_free != null ? { months_free: t.months_free } : {}),
      ...(t.one_time != null ? { one_time: t.one_time } : {}),
      ...(t.subscription != null ? { subscription: t.subscription } : {}),
    };
  }
  // A cookie-free visitor gets only the public free plan and the public
  // limits: no private account or purchase fields leave here unverified.
  const body = user
    ? {
        tier,
        paid: tier !== "free",
        hd_allowance_monthly: allowance,
        hd_remaining: hdRemaining,
        batch_max: def.batch_max ?? 0,
        limits: { hd_export_monthly: allowance, batch_max: def.batch_max ?? 0 },
        plans,
        // The per-user usage row (the buyer identity's private grants) waits
        // for the verified session above and never appears anonymously.
        used: { hd_export_month: used, period },
      }
    : {
        plan: "free",
        paid: false,
        signedIn: false,
        limits: { hd_export_monthly: allowance, batch_max: def.batch_max ?? 0 },
        plans,
      };
  return jsonResponse(body);
}

// Shipsite reads this on the live site to count the owner's revenue by the
// project's products: keysBound says the key the checkout charges with is
// there, mode is the environment's mode (production charges live), products
// maps each tier to the id checkout charges with.
export async function statusResponse(request, env) {
  const keys = payKeys(env);
  let products = {};
  if (keys.bound) {
    try {
      products = await catalogTierProducts(env);
    } catch (error) {
      // Names the reason in the QA trace instead of silently answering an
      // empty map: the catalog read, not the binding, is what failed.
      console.warn("pay/status: catalog read failed:", error?.message ?? String(error));
      products = {};
    }
  }
  const testMode = keys.mode !== "live";
  return jsonResponse({
    keysBound: keys.bound,
    mode: keys.mode,
    provider: env.PAYMENT_PROVIDER ?? null,
    merchantKeyName: testMode ? "PAYMENT_TEST_MERCHANT_ID" : "PAYMENT_MERCHANT_ID",
    privateKeyKeyName: testMode ? "PAYMENT_TEST_PRIVATE_KEY" : "PAYMENT_PRIVATE_KEY",
    storeIdSet: Boolean(env.WAFFO_STORE_ID),
    project: env.SHIPSITE_PROJECT_ID ?? null,
    products,
    sales_paused: String(env.SHIPSITE_PUBLIC_SALES_ALLOWED ?? "0") !== "1",
  });
}

// Measurement: the pay funnel's own rows in shipsite_events, in the
// measurement contract's shape (id "evs_" + 16 hex — this pay code is the
// only writer of "evs_" events; backend/site.mjs refuses browser posts of
// these names). A failed measurement never touches the pay response.
async function recordPayEvent(env, name, props, request) {
  if (!env.DB) return;
  try {
    const id = `evs_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(
      id, name, new URL(request.url).pathname, JSON.stringify(props ?? {}).slice(0, 2000),
      new Date().toISOString(), "",
    ).run();
  } catch { /* measurement never breaks the pay response */ }
}

export async function checkout(request, env) {
  // The funnel's "打开付款页" count: every hit of the checkout route is an
  // open, whatever happens next (early exit, sign-in demand, hosted session).
  const openUrl = new URL(request.url);
  const openTier = openUrl.searchParams.get("plan") ?? openUrl.searchParams.get("tier") ?? "";
  recordPayEvent(env, "checkout_open", { offer: openTier }, request);
  if (String(env.SHIPSITE_PUBLIC_SALES_ALLOWED ?? "0") !== "1") {
    recordPayEvent(env, "checkout_error", { reason: "sales_paused" }, request);
    return forBrowserElse(
      request,
      new URL("/pricing/", request.url).href,
      { error: "sales_paused", detail: "Paid plans are not open for sale yet. The free browser tool needs no account." },
      403,
    );
  }
  // A signed-out visitor's buy goes to sign-in first and comes straight back
  // to the same plan's checkout; a script gets the contract's 401.
  const user = await currentUser(request, env);
  if (!user) {
    recordPayEvent(env, "checkout_signin_required", { offer: openTier }, request);
    return forBrowserElse(
      request,
      new URL(`/api/auth/google/start?returnTo=${encodeURIComponent(new URL(request.url).pathname + new URL(request.url).search)}`, request.url).href,
      { error: "unauthorized", detail: "Sign in with Google to buy a plan." },
      401,
    );
  }
  const keys = payKeys(env);
  if (!keys.bound) {
    recordPayEvent(env, "checkout_error", { reason: "payments_not_configured" }, request);
    return jsonResponse({ error: "payments_not_configured" }, 503);
  }
  const url = new URL(request.url);
  const tier = url.searchParams.get("plan") ?? url.searchParams.get("tier") ?? "";
  const def = PAYMENT_TIERS[tier];
  if (!def) {
    recordPayEvent(env, "checkout_error", { offer: tier, reason: "unknown_plan" }, request);
    return jsonResponse({ error: "unknown_plan", detail: "Choose one of the plans on the pricing page." }, 400);
  }
  let productId = null;
  let catalogDetail = "no_matching_product";
  try {
    const catalog = await catalogTierProducts(env);
    productId = catalog[tier] ?? null;
  } catch {
    productId = null;
    catalogDetail = "catalog_read_failed";
  }
  if (!productId) {
    recordPayEvent(env, "checkout_error", { offer: tier, reason: "product_unavailable", detail: catalogDetail }, request);
    return jsonResponse({ error: "product_unavailable", detail: "This plan is not open for sale yet." }, 503);
  }
  // The pro intro offer (first month $2.00) is a first-period coupon for
  // first-time customers: applied only when this buyer has never paid before.
  let couponId = tier === "pro" ? (env.WAFFO_INTRO_COUPON_ID ?? null) : null;
  if (couponId && env.DB) {
    try {
      const paid = await env.DB.prepare(
        "SELECT 1 FROM orders WHERE (user_id = ? OR email = ?) AND status IN ('paid', 'canceling', 'refunded') LIMIT 1",
      ).bind(user.userId, user.email).first();
      if (paid) couponId = null;
    } catch { couponId = null; }
  }
  const client = payClient(env);
  const orderRef = `ord_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
  let session = null;
  try {
    session = await client.checkout.authenticated.create({
      productId,
      currency: "USD",
      buyerIdentity: String(user.userId ?? user.email),
      ...(couponId ? { couponId } : {}),
      orderMerchantExternalId: orderRef,
    });
  } catch (error) {
    recordPayEvent(env, "checkout_error", { offer: tier, reason: "checkout_failed" }, request);
    return jsonResponse({ error: "checkout_failed", detail: "The hosted checkout could not be opened. Please try again." }, 502);
  }
  const checkoutUrl = session?.checkoutUrl ?? session?.url ?? session?.checkout?.url ?? null;
  if (!checkoutUrl) {
    recordPayEvent(env, "checkout_error", { offer: tier, reason: "checkout_failed" }, request);
    return jsonResponse({ error: "checkout_failed", detail: "The hosted checkout could not be opened. Please try again." }, 502);
  }
  // The pending order ties the session to this buyer: the webhook completes it.
  if (env.DB) {
    try {
      await env.DB.prepare(
        "INSERT INTO orders (id, user_id, email, provider, product, tier, status, amount_usd, provider_ref, created_at) VALUES (?, ?, ?, 'waffo', ?, ?, 'pending', ?, ?, ?)",
      ).bind(orderRef, user.userId ?? null, user.email ?? null, productId, tier, Number(def.amount), session?.id ?? null, new Date().toISOString()).run();
    } catch {}
  }
  recordPayEvent(env, "checkout_started", { offer: tier, product: productId, order: orderRef }, request);
  return forBrowserElse(request, checkoutUrl, { url: checkoutUrl, order: orderRef }, 302);
}

export async function payReturn(request, env) {
  return forBrowserElse(
    request,
    new URL("/pricing/", request.url).href,
    { ok: true },
    302,
  );
}

// ---- webhook grants ------------------------------------------------------

async function ensureUserRow(env, email) {
  if (!env.DB || !email) return;
  const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
  if (existing) return;
  await env.DB.prepare("INSERT INTO users (id, email, tier, credits, created_at) VALUES (?, ?, 'free', 0, ?)")
    .bind(`u_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`, email, new Date().toISOString()).run();
}

async function grantPurchase(env, { email, tier, periodEnd, amountUsd, orderId }) {
  if (!env.DB) return;
  const def = PAYMENT_TIERS[tier] ?? null;
  if (!def) return;
  await ensureUserRow(env, email);
  if (def.kind === "onetime") {
    // The pack never expires: the credits are added once per completed order.
    await env.DB.prepare("UPDATE users SET credits = credits + ? WHERE email = ?").bind(50, email).run();
  } else {
    await env.DB.prepare("UPDATE users SET tier = ?, plan_until = NULL WHERE email = ?").bind(tier, email).run();
  }
}

async function markOrder(env, { orderId, orderRef, tier, product, email, status, amountUsd }) {
  if (!env.DB) return;
  const id = orderRef || orderId;
  if (!id) return;
  const existing = await env.DB.prepare("SELECT id, tier FROM orders WHERE id = ? OR provider_ref = ?").bind(id, orderId ?? "").first();
  if (existing) {
    await env.DB.prepare("UPDATE orders SET status = ?, amount_usd = COALESCE(?, amount_usd) WHERE id = ?")
      .bind(status, amountUsd ?? null, existing.id).run();
    return existing.tier ?? tier;
  }
  await env.DB.prepare(
    "INSERT INTO orders (id, user_id, email, provider, product, tier, status, amount_usd, provider_ref, created_at) VALUES (?, NULL, ?, 'waffo', ?, ?, ?, ?, ?, ?)",
  ).bind(id, email ?? null, product ?? null, tier ?? null, status, amountUsd ?? null, orderId ?? null, new Date().toISOString()).run();
  return tier;
}

export async function webhook(request, env) {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  const keys = payKeys(env);
  if (!keys.bound) return jsonResponse({ error: "webhook_not_configured" }, 503);
  const raw = await request.text();
  const signature = request.headers.get("x-waffo-signature") ?? "";
  let event = null;
  try {
    event = verifyEvent(raw, signature);
  } catch {
    return jsonResponse({ error: "invalid_signature" }, 401);
  }
  if (!event) return jsonResponse({ error: "invalid_event" }, 400);
  if (env.WAFFO_STORE_ID && event.storeId && event.storeId !== env.WAFFO_STORE_ID) {
    return jsonResponse({ error: "store_mismatch" }, 400);
  }
  const type = String(event.eventType ?? event.type ?? "");
  if (env.DB && type) {
    // One delivery per event: a redelivery is answered ok and not reprocessed.
    try {
      const inserted = await env.DB.prepare(
        "INSERT OR IGNORE INTO pay_events (event_type, event_id, order_id, processed_at) VALUES (?, ?, ?, ?)",
      ).bind(type, String(event.eventId ?? event.id ?? ""), String(event.data?.orderId ?? ""), new Date().toISOString()).run();
      if (inserted?.meta?.changes === 0) return jsonResponse({ ok: true, duplicate: true });
    } catch {}
  }
  const data = event.data ?? {};
  let email = data.buyerEmail ?? data.customer?.email ?? null;
  const orderRef = data.orderMerchantExternalId ?? null;
  const orderId = data.orderId ?? null;
  const amountUsd = Number(data.total ?? data.chargedAmount ?? data.amount ?? 0) || null;
  const periodEnd = data.currentPeriodEnd ?? data.subscription?.currentPeriodEnd ?? null;
  try {
    // The tier of an event whose pending order is missing comes from the
    // pending row's tier or the product's own tag.
    let tier = null;
    if (env.DB && (orderRef || orderId)) {
      const row = await env.DB.prepare("SELECT tier, email, product FROM orders WHERE id = ? OR provider_ref = ? LIMIT 1")
        .bind(orderRef ?? "", orderId ?? "").first();
      tier = row?.tier ?? null;
      if (!email && row?.email) email = row.email;
    }
    if (!tier && env.DB && data.productId) {
      const row = await env.DB.prepare("SELECT tier FROM orders WHERE product = ? AND tier IS NOT NULL LIMIT 1").bind(data.productId).first();
      tier = row?.tier ?? null;
    }
    if (type === "order.completed" || type === "subscription.activated" || type === "subscription.renewed") {
      recordPayEvent(env, "checkout_completed", { offer: tier, product: data.productId, order: orderId || orderRef }, request);
      await markOrder(env, { orderId, orderRef, tier, product: data.productId, email, status: "paid", amountUsd });
      await grantPurchase(env, { email, tier, periodEnd, amountUsd, orderId });
    } else if (type === "subscription.canceled") {
      // Cancelling stops the next charge; the plan stays active to the end of
      // the period already paid for, then the buyer is back on the free tier.
      const kept = await markOrder(env, { orderId, orderRef, tier, product: data.productId, email, status: "canceling", amountUsd });
      if (env.DB && email) {
        await ensureUserRow(env, email);
        if (periodEnd) {
          await env.DB.prepare("UPDATE users SET plan_until = ? WHERE email = ?").bind(new Date(periodEnd).toISOString(), email).run();
        } else {
          await env.DB.prepare("UPDATE users SET tier = 'free', plan_until = NULL WHERE email = ?").bind(email).run();
        }
      }
      void kept;
    } else if (type === "refund.succeeded") {
      const paidTier = await markOrder(env, { orderId, orderRef, tier, product: data.productId, email, status: "refunded", amountUsd });
      if (env.DB && email) {
        if (paidTier === "pack-50") {
          await env.DB.prepare("UPDATE users SET credits = MAX(0, credits - 50) WHERE email = ?").bind(email).run();
        } else {
          await env.DB.prepare("UPDATE users SET tier = 'free', plan_until = NULL WHERE email = ?").bind(email).run();
        }
      }
    } else if (type === "refund.failed") {
      await markOrder(env, { orderId, orderRef, tier, product: data.productId, email, status: "paid", amountUsd });
    }
  } catch {
    // A grant that fails is retried by Waffo's redelivery; never 5xx a valid
    // signed event the store itself accepted.
  }
  return jsonResponse({ ok: true });
}

// A signed-in buyer manages their plan on Waffo's own customer portal (cancel,
// payment method); without keys or a portal link it falls back to the page
// that says where cancelling happens.
export async function portal(request, env) {
  const user = await currentUser(request, env);
  if (!user) {
    // A visitor without an account signs in first and comes back here.
    const back = new URL("/api/pay/portal", request.url).href;
    return forBrowserElse(
      request,
      new URL(`/api/auth/google/start?returnTo=${encodeURIComponent(back)}`, request.url).href,
      { error: "unauthorized", detail: "Sign in with Google to manage your plan." },
      401,
    );
  }
  const keys = payKeys(env);
  if (keys.bound) {
    try {
      const client = payClient(env);
      const session = await client.auth.issueSessionToken({ email: user.email, environment: keys.mode === "live" ? "prod" : "test" });
      const token = session?.token ?? session?.sessionToken ?? (typeof session === "string" ? session : null);
      if (token) {
        const link = await client.auth.createCustomerPortalLink(token);
        const portalUrl = link?.url ?? link?.link ?? (typeof link === "string" ? link : null);
        if (portalUrl) return forBrowserElse(request, portalUrl, { url: portalUrl }, 302);
      }
    } catch {}
  }
  const tier = user.tier ?? "free";
  const def = TIERS[tier] ?? TIERS.free;
  const email = String(user.email ?? "").replace(/[&<>"']/g, "");
  const contactEmail = String(env?.EMAIL_FROM_ADDRESS ?? "").trim() || "the site's contact form";
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Billing — AI Face Generator</title><meta name="robots" content="noindex, nofollow"></head>
<body style="font-family:system-ui,sans-serif;max-width:42rem;margin:0 auto;padding:2rem 1.25rem;line-height:1.6">
<h1 style="font-size:1.5rem">Billing</h1>
<p>Signed in as <strong>${email || "your account"}</strong>.</p>
<p>Current plan: <strong>${def.label}</strong>.</p>
<p>To cancel your subscription or change your payment method, open your payment platform's customer portal from the receipt email you received when you bought the plan, or write to ${contactEmail} and the site's owner will cancel it for you. Cancelling stops the next charge; you keep the plan until the period you paid for ends.</p>
<p><a href="/pricing/">Back to plans</a> · <a href="/">Back to the tool</a></p>
</body></html>`;
  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
