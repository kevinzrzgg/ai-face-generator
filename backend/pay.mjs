// Payments and plan state. The site launches free first: public sales are
// paused (publicSalesAllowed=false in lib/site-config.json), so the checkout,
// return, webhook and portal routes answer the paused state honestly — no
// products, no prices and no webhook exist on the payment platform yet — and
// GET /api/pay/plan reports the pricing contract's tier limits for every
// plan, with each paid entitlement different from the free tier's.
import { jsonResponse, forBrowserElse, monthPeriod } from "./respond.mjs";
import { currentUser } from "./auth.mjs";

// Tier limits from the pricing contract (content/pricing.json states the
// same numbers: Pro 100 HD exports a month, Studio 500, the pack 50 one-off).
export const TIERS = {
  free: { label: "Free", hd_allowance_monthly: 0, batch_max: 0 },
  pro: { label: "Pro", hd_allowance_monthly: 100, batch_max: 1 },
  "pro-annual": { label: "Pro yearly", hd_allowance_monthly: 100, batch_max: 1 },
  studio: { label: "Studio", hd_allowance_monthly: 500, batch_max: 1 },
  "studio-annual": { label: "Studio yearly", hd_allowance_monthly: 500, batch_max: 1 },
  "pack-50": { label: "50 HD Faces Pack", hd_allowance_monthly: 0, hd_credits: 50, batch_max: 1 },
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
    };
  }
  return jsonResponse({
    tier,
    paid: tier !== "free",
    hd_allowance_monthly: allowance,
    hd_remaining: hdRemaining,
    batch_max: def.batch_max ?? 0,
    limits: { hd_export_monthly: allowance, batch_max: def.batch_max ?? 0 },
    used: { hd_export_month: used, period },
    plans,
  });
}

// Shipsite reads this on the live site to count the owner's revenue by the
// project's products; sales are paused, so no products exist yet.
export async function statusResponse(request, env) {
  const keysBound = Boolean(env.PAYMENT_PROVIDER && ((env.PAYMENT_MERCHANT_ID && env.PAYMENT_PRIVATE_KEY) || (env.PAYMENT_TEST_MERCHANT_ID && env.PAYMENT_TEST_PRIVATE_KEY)));
  const mode = env.SHIPSITE_ENVIRONMENT === "production" && env.PAYMENT_MERCHANT_ID && env.PAYMENT_PRIVATE_KEY ? "live" : "test";
  return jsonResponse({ keysBound, mode, project: env.SHIPSITE_PROJECT_ID ?? null, products: [], sales_paused: true });
}

export async function checkout(request, env) {
  if (String(env.SHIPSITE_PUBLIC_SALES_ALLOWED ?? "0") !== "1") {
    return forBrowserElse(
      request,
      new URL("/pricing/", request.url).href,
      { error: "sales_paused", detail: "Paid plans are not open for sale yet. The free browser tool needs no account." },
      403,
    );
  }
  // When sales open: a signed-out visitor's buy goes to sign-in first, a
  // script gets the contract's 401, and a signed-in buyer reaches the
  // provider's hosted checkout.
  const user = await currentUser(request, env);
  if (!user) return forBrowserElse(request, new URL("/api/auth/google/start", request.url).href, { error: "unauthorized" }, 401);
  if (!env.PAYMENT_MERCHANT_ID || !env.PAYMENT_PRIVATE_KEY) return jsonResponse({ error: "payments_not_configured" }, 503);
  return jsonResponse({ error: "payments_not_configured", detail: "Checkout opens when the owner turns sales on." }, 503);
}

export async function payReturn(request, env) {
  return forBrowserElse(request, new URL("/pricing/", request.url).href, { error: "sales_paused", detail: "Paid plans are not open for sale yet." }, 403);
}

export async function webhook(request, env) {
  if (!env.PAYMENT_WEBHOOK_SECRET) return jsonResponse({ error: "webhook_not_configured" }, 403);
  return jsonResponse({ error: "webhook_not_configured", detail: "No webhook is registered while sales are paused." }, 403);
}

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
  // A signed-in buyer lands on the page that manages their plan: what they
  // are on, and where cancelling and changing the payment method happen.
  const tier = user.tier ?? "free";
  const def = TIERS[tier] ?? TIERS.free;
  const email = String(user.email ?? "").replace(/[&<>"']/g, "");
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Billing — AI Face Generator</title><meta name="robots" content="noindex, nofollow"></head>
<body style="font-family:system-ui,sans-serif;max-width:42rem;margin:0 auto;padding:2rem 1.25rem;line-height:1.6">
<h1 style="font-size:1.5rem">Billing</h1>
<p>Signed in as <strong>${email || "your account"}</strong>.</p>
<p>Current plan: <strong>${def.label}</strong>.</p>
<p>To cancel your subscription or change your payment method, open your payment platform's customer portal from the receipt email you received when you bought the plan, or write to hello@aifacegenerator.org and the site's owner will cancel it for you. Cancelling stops the next charge; you keep the plan until the period you paid for ends.</p>
<p><a href="/pricing/">Back to plans</a> · <a href="/">Back to the tool</a></p>
</body></html>`;
  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
