// POST /api/generate — the one metered route in the backend contract. A
// signed-in paid account trades one unit of its allowance (Pro: 490 cloud
// minutes a month; the credit pack: 120 uses that never expire) for one
// 1024x1024 PNG drawn from a text description. The model is gpt-image-1 on
// the owner's OpenAI key (Site API catalog: image-generation); images are
// not persisted — the base64 PNG goes straight back to the buyer and nothing
// is stored. Free use never reaches this route: the free tool runs entirely
// on the visitor's device, with no upload, no sign-in and no call.
import { jsonResponse, monthPeriod } from "./respond.mjs";
import { currentUser } from "./auth.mjs";
import { TIERS, usageCount } from "./pay.mjs";

const METRIC = "cloud_generate";
const PROMPT_MIN = 1;
const PROMPT_MAX = 1000;
const WIDTH = 1024;
const HEIGHT = 1024;
const RATE_LIMIT_PER_MINUTE = 60;

// The contract's 60/min per account, as a light per-isolate limiter: the plan
// allowance (490 a month, 120 pack uses) already bounds total abuse, this
// only smooths bursts. Isolate-scoped on purpose — no extra table for it.
const recentCalls = new Map();

function rateLimited(userId) {
  const windowStart = Date.now() - 60_000;
  const stamps = (recentCalls.get(userId) ?? []).filter((t) => t > windowStart);
  recentCalls.set(userId, stamps);
  if (recentCalls.size > 5_000) {
    for (const [key, value] of recentCalls) {
      if (!value.some((t) => t > windowStart)) recentCalls.delete(key);
    }
  }
  if (stamps.length >= RATE_LIMIT_PER_MINUTE) return true;
  stamps.push(Date.now());
  return false;
}

async function usedFor(env, userId, period, pack) {
  // The pack never expires, so its uses count all time; a subscription's
  // allowance resets with the billing month.
  if (pack) {
    const row = await env.DB.prepare(
      "SELECT COALESCE(SUM(count), 0) AS total FROM usage_counters WHERE user_id = ? AND metric = ?",
    ).bind(userId, METRIC).first();
    return Number(row?.total ?? 0);
  }
  return usageCount(env, userId, period, METRIC);
}

async function bumpUsage(env, userId, period) {
  await env.DB.prepare(
    "INSERT INTO usage_counters (user_id, period, metric, count) VALUES (?, ?, ?, 1) ON CONFLICT (user_id, period, metric) DO UPDATE SET count = count + 1",
  ).bind(userId, period, METRIC).run();
}

export async function generateCloud(request, env) {
  const user = await currentUser(request, env);
  if (!user) return jsonResponse({ error: "auth_required", detail: "Sign in to describe a face in words." }, 401);

  const tier = TIERS[user.tier] ?? TIERS.free;
  const pack = Boolean(tier.hd_credits);
  if (!tier.hd_allowance_monthly && !pack) {
    return jsonResponse({ error: "limit_reached", detail: "Cloud faces are a paid feature. The free tool still runs in your browser.", upgrade_url: "/pricing/" }, 403);
  }

  let body;
  try { body = await request.json(); } catch { body = null; }
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  if (prompt.length < PROMPT_MIN || prompt.length > PROMPT_MAX) {
    return jsonResponse({ error: "invalid_prompt", detail: "Describe the face in 1-1000 characters." }, 400);
  }

  if (rateLimited(user.userId)) {
    return jsonResponse({ error: "rate_limited", detail: "Too many requests in a minute — try again shortly." }, 429);
  }

  const period = monthPeriod();
  const used = await usedFor(env, user.userId, period, pack);
  const creditsRemaining = pack
    ? Math.max(0, (user.credits ?? 0) - used)
    : Math.max(0, (tier.hd_allowance_monthly ?? 0) - used);
  if (creditsRemaining <= 0) {
    return jsonResponse({
      error: "limit_reached",
      detail: pack
        ? "Your credit pack is used up. Buy another on the pricing page, or subscribe for a monthly allowance."
        : "This month's cloud allowance is used up. It resets next billing period; the credit pack buys uses that never expire.",
      reset: pack ? "buy another pack" : "next billing period",
      upgrade_url: "/pricing/",
    }, 403);
  }

  if (!env.OPENAI_API_KEY) {
    return jsonResponse({ error: "openai_not_connected", detail: "The cloud lane is not connected yet. The free browser tool still works." }, 503);
  }

  let upstream;
  try {
    upstream = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "gpt-image-1", prompt, size: "1024x1024" }),
    });
  } catch {
    return jsonResponse({ error: "generation_failed", detail: "The image provider could not be reached. Please try again." }, 502);
  }
  if (!upstream.ok) {
    return jsonResponse({ error: "generation_failed", detail: `The image provider answered ${upstream.status}. Please try again.` }, 502);
  }
  const upstreamBody = await upstream.json().catch(() => null);
  const b64 = upstreamBody?.data?.[0]?.b64_json;
  if (typeof b64 !== "string" || b64.length === 0) {
    return jsonResponse({ error: "generation_failed", detail: "The image provider returned no image. Please try again." }, 502);
  }

  // The meter runs only after a real image: a failed call never costs the
  // buyer a unit.
  try { await bumpUsage(env, user.userId, period); } catch { /* a late meter is better than failing the buyer */ }

  return jsonResponse({
    image: `data:image/png;base64,${b64}`,
    width: WIDTH,
    height: HEIGHT,
    credits_remaining: Math.max(0, creditsRemaining - 1),
  });
}
