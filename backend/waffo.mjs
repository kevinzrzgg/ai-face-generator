// Waffo checkout backend — the site's payment platform ($SHIPSITE_PAYMENT_PROVIDER
// = "waffo"). This module wraps @waffo/pancake-ts for the three things the pay
// routes need: the mode-specific key pair, the store catalog (products tagged
// shipsite_project_id / shipsite_tier_id by the setup script) and webhook
// verification with Waffo's own built-in keys. api.waffo.ai is used for
// checkout and the customer portal only — never for email.
import {
  WaffoPancake,
  WebhookEventType,
  verifyWebhook,
} from "@waffo/pancake-ts";

// What the site sells, from the pricing contract: tier id → product shape.
// Amounts are the contract's USD prices; pro's intro offer (first month
// $1.99) is a first-period coupon restricted to first-time customers, applied
// at checkout only when this buyer has never paid before.
export const PAYMENT_TIERS = {
  pro: { kind: "subscription", billingPeriod: "MONTHLY", amount: "7.00", name: "AI Face Generator Pro" },
  "pro-annual": { kind: "subscription", billingPeriod: "YEARLY", amount: "70.00", name: "AI Face Generator Pro (Annual)" },
  studio: { kind: "subscription", billingPeriod: "MONTHLY", amount: "17.00", name: "AI Face Generator Studio" },
  "studio-annual": { kind: "subscription", billingPeriod: "YEARLY", amount: "179.00", name: "AI Face Generator Studio (Annual)" },
};

// The pro intro offer, the pricing contract's first month at $1.99: the
// store product carries a paid trial (trialAmount 1.99, trialDays 30) and
// pay.mjs applies it with withTrial only when the buyer has never paid
// before. The other tiers never open a trial.
export const INTRO_TRIAL = { tier: "pro", amount: "1.99", days: 30 };

// The webhook listens for the handler's payment, subscription and refund
// events. Enum values the installed SDK version does not define are dropped
// rather than crashing the module.
const WANTED_EVENTS = [
  "order.completed",
  "subscription.activated",
  "subscription.renewed",
  "subscription.canceled",
  "refund.succeeded",
  "refund.failed",
];
export const PAYMENT_EVENTS = WANTED_EVENTS.filter((value) =>
  Object.values(WebhookEventType ?? {}).includes(value),
);

// The environment picks its own keys: production charges with the live
// PAYMENT_* pair, the preview with the PAYMENT_TEST_* pair. The mode follows
// the environment, never "whichever keys are found".
export function payKeys(env) {
  const production = env.SHIPSITE_ENVIRONMENT === "production";
  const mode = production ? "live" : "test";
  const merchantId = production
    ? env.PAYMENT_MERCHANT_ID
    : (env.PAYMENT_TEST_MERCHANT_ID ?? env.PAYMENT_MERCHANT_ID);
  const privateKey = production
    ? env.PAYMENT_PRIVATE_KEY
    : (env.PAYMENT_TEST_PRIVATE_KEY ?? env.PAYMENT_PRIVATE_KEY);
  const bound = Boolean(env.PAYMENT_PROVIDER && merchantId && privateKey);
  return { mode, production, merchantId, privateKey, bound, testMode: !production };
}

export function payClient(env) {
  const keys = payKeys(env);
  return new WaffoPancake({
    merchantId: keys.merchantId,
    privateKey: keys.privateKey,
    environment: keys.mode === "live" ? "prod" : "test",
  });
}

// The tier → product map for this project, read from the store's own catalog:
// products are found by their shipsite_project_id / shipsite_tier_id metadata,
// never by name or price. Cached briefly; a failed read answers {} so callers
// degrade to "not for sale" instead of erroring.
let catalogCache = null;
export function forgetCatalog() {
  catalogCache = null;
}
export async function catalogTierProducts(env) {
  const storeId = env.WAFFO_STORE_ID;
  const project = env.SHIPSITE_PROJECT_ID;
  if (!storeId || !project) {
    console.warn("catalogTierProducts: store catalog unavailable —", !storeId ? "WAFFO_STORE_ID is not set" : "SHIPSITE_PROJECT_ID is not set");
    return {};
  }
  if (catalogCache && Date.now() - catalogCache.at < 60_000 && catalogCache.project === project) {
    return catalogCache.map;
  }
  const client = payClient(env);
  // Waffo's schema: store(id: String!) with the product lists as top-level
  // fields taking storeId — they are not nested under store (a $storeId typed
  // ID! or read from store.* always fails the whole query).
  const query = `
    query StoreProducts($id: String!) {
      store(id: $id) { id }
      onetimeProducts(storeId: $id, limit: 100) { id metadata }
      subscriptionProducts(storeId: $id, limit: 100) { id metadata }
    }`;
  let result;
  try {
    result = await client.graphql.query({ query, variables: { id: storeId } });
  } catch (error) {
    // The QA trace sees why the catalog read failed, not just an empty map.
    console.warn("catalogTierProducts: store catalog read failed:", error?.message ?? String(error));
    throw error;
  }
  const data = result?.data ?? result ?? null;
  const store = data?.store ?? null;
  if (!store) {
    console.warn("catalogTierProducts: store catalog read returned no store for", storeId);
  }
  const items = [
    ...(Array.isArray(data?.onetimeProducts) ? data.onetimeProducts : []),
    ...(Array.isArray(data?.subscriptionProducts) ? data.subscriptionProducts : []),
  ];
  const map = {};
  for (const item of items) {
    let metadata = item?.metadata;
    if (typeof metadata === "string") {
      try { metadata = JSON.parse(metadata); } catch { metadata = {}; }
    }
    if (!metadata || metadata.shipsite_project_id !== project) continue;
    const tier = metadata.shipsite_tier_id;
    if (tier && item.id) map[tier] = item.id;
  }
  catalogCache = { at: Date.now(), project, map };
  return map;
}

// Webhook verification with Waffo's own keys — no signing secret is stored on
// the Worker (Waffo webhooks have none). Throws on a bad signature.
export function verifyEvent(rawBody, signature) {
  return verifyWebhook(rawBody, signature);
}

// Server-side order retrieval for the pay-return verification: the exact
// store order behind our order reference, read with the environment's own
// keys — the grant is never taken from the return URL's word alone.
export async function findStoreOrder(env, orderRef) {
  const storeId = env.WAFFO_STORE_ID;
  if (!storeId || !orderRef) return null;
  const client = payClient(env);
  const query = `
    query StoreOrder($id: String!, $ref: String!) {
      subscriptionOrders(storeId: $id, limit: 5, filter: { orderMerchantExternalId: { eq: $ref } }) {
        id status orderMerchantExternalId buyerEmail currency metadata
        isInTrial currentPeriodEnd
      }
    }`;
  const result = await client.graphql.query({ query, variables: { id: storeId, ref: orderRef } });
  const data = result?.data ?? result ?? {};
  const list = data?.subscriptionOrders ?? [];
  return Array.isArray(list) && list.length > 0 ? list[0] : null;
}
