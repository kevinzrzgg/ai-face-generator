// POST /api/generate/hd — the one business route in the backend contract.
// A signed-in paid account trades one unit of its HD allowance for a
// 1024x1024 PNG: the model runs on the owner's own Replicate account
// (REPLICATE_API_TOKEN at api.replicate.com — the backend contract's
// image-generation provider: an SDXL-class open model, one synchronous
// POST with Prefer: wait, no polling), the PNG lands in R2 (EXPORTS) and
// the answer carries a signed URL good for a short window. Free use never
// reaches this route — the free tool runs entirely on the visitor's device,
// with no upload and no call.
import { jsonResponse, monthPeriod } from "./respond.mjs";
import { currentUser } from "./auth.mjs";
import { TIERS, usageCount } from "./pay.mjs";

const GENDERS = ["female", "male"];
const AGES = ["young", "middle", "old"];
const EMOTIONS = ["neutral", "happy", "sad", "surprised", "angry"];
const IDEMPOTENCY_WINDOW_MS = 60_000;
const HD_WIDTH = 1024;
const HD_HEIGHT = 1024;
const SIGNED_URL_TTL_SECONDS = 900;

async function signedExportUrl(env, key) {
  try {
    // Presigned read on the R2 binding, for the purchasing account only and
    // only for the window above.
    const signed = await env.EXPORTS.createSignedUrl(key, { expiresIn: SIGNED_URL_TTL_SECONDS });
    return signed?.url ?? null;
  } catch {
    return null;
  }
}

async function bumpUsage(env, userId, period, metric = "hd_export") {
  await env.DB.prepare(
    "INSERT INTO usage_counters (user_id, period, metric, count) VALUES (?, ?, ?, 1) ON CONFLICT (user_id, period, metric) DO UPDATE SET count = count + 1",
  ).bind(userId, period, metric).run();
}

async function remainingFor(env, user, tier, period) {
  const used = await usageCount(env, user.userId, period);
  if (tier.hd_credits) return Math.max(0, user.credits - used);
  return Math.max(0, (tier.hd_allowance_monthly ?? 0) - used);
}

export async function generateHd(request, env, ctx) {
  const user = await currentUser(request, env);
  if (!user) return jsonResponse({ error: "unauthorized" }, 401);

  const tier = TIERS[user.tier] ?? TIERS.free;
  const meteredByPack = Boolean(tier.hd_credits);
  if (!tier.hd_allowance_monthly && !meteredByPack) {
    return jsonResponse({ error: "upgrade_required", detail: "hd export is a paid feature", upgrade_url: "/pricing/" }, 402);
  }

  let body;
  try { body = await request.json(); } catch { body = null; }
  const seed = Number(body?.seed);
  const gender = String(body?.gender ?? "");
  const age = String(body?.age ?? "");
  const emotion = String(body?.emotion ?? "");
  if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647 ||
      !GENDERS.includes(gender) || !AGES.includes(age) || !EMOTIONS.includes(emotion)) {
    return jsonResponse({ error: "invalid_params", detail: "seed (integer), gender, age and emotion are required and must match the enums." }, 400);
  }

  const period = monthPeriod();

  // Idempotency (contract): seed+user deduped within the 60s window replays
  // the same response without a new count.
  try {
    const recent = await env.DB.prepare(
      "SELECT r2_key, created_at FROM hd_exports WHERE user_id = ? AND seed = ? ORDER BY created_at DESC LIMIT 1",
    ).bind(user.userId, seed).first();
    if (recent?.r2_key && Date.now() - Date.parse(recent.created_at) < IDEMPOTENCY_WINDOW_MS) {
      const downloadUrl = await signedExportUrl(env, recent.r2_key);
      if (downloadUrl) {
        return jsonResponse({
          download_url: downloadUrl, seed, width: HD_WIDTH, height: HD_HEIGHT,
          remaining: await remainingFor(env, user, tier, period), replayed: true,
        });
      }
    }
  } catch { /* the replay check is best-effort */ }

  // The allowance is checked before any call out and refuses over it.
  const used = await usageCount(env, user.userId, period);
  if (meteredByPack) {
    if (user.credits <= 0) return jsonResponse({ error: "over_limit", detail: "hd_export allowance exhausted", reset: "buy another pack" }, 429);
  } else if (used >= tier.hd_allowance_monthly) {
    return jsonResponse({ error: "over_limit", detail: "monthly hd_export allowance exhausted", reset: "next billing period" }, 429);
  }

  if (!env.REPLICATE_API_TOKEN) return jsonResponse({ error: "replicate_not_connected", detail: "the paid HD export needs the owner's REPLICATE_API_TOKEN on the Worker" }, 503);
  if (!env.EXPORTS) return jsonResponse({ error: "exports_storage_missing" }, 503);

  // The model call: the backend contract's image-generation provider,
  // Replicate — one synchronous POST with Prefer: wait (no polling, no
  // callback) for an SDXL-class open model on the owner's own token.
  // REPLICATE_HD_MODEL lets the owner point the route at another Replicate
  // model; REPLICATE_BASE_URL at a compatible service.
  const genderLabel = { female: "woman", male: "man" }[gender];
  const ageLabel = { young: "young adult", middle: "middle-aged", old: "elderly" }[age];
  const emotionLabel = { neutral: "neutral", happy: "smiling", sad: "sad", surprised: "surprised", angry: "angry" }[emotion];
  const prompt = `Studio portrait photograph of a ${ageLabel} ${genderLabel} with a ${emotionLabel} expression, head and shoulders, front facing, soft even studio lighting, plain light background, sharp focus, photorealistic. Face variation seed ${seed}.`;
  const model = String(env.REPLICATE_HD_MODEL || "stability-ai/sdxl").replace(/^\/+|\/+$/g, "");
  let prediction;
  try {
    const modelResponse = await fetch(`${env.REPLICATE_BASE_URL || "https://api.replicate.com"}/v1/models/${model}/predictions`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.REPLICATE_API_TOKEN}`,
        "Content-Type": "application/json",
        "Prefer": "wait",
      },
      body: JSON.stringify({ input: { prompt, width: HD_WIDTH, height: HD_HEIGHT, num_outputs: 1 } }),
    });
    if (!modelResponse.ok) return jsonResponse({ error: "hd_generation_failed", detail: `model_http_${modelResponse.status}` }, 502);
    prediction = await modelResponse.json().catch(() => null);
  } catch {
    return jsonResponse({ error: "hd_generation_failed", detail: "model_unreachable" }, 502);
  }
  if (prediction?.status !== "succeeded") {
    return jsonResponse({ error: "hd_generation_failed", detail: `model_${prediction?.status ?? "no_result"}` }, 502);
  }
  const outputUrl = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
  if (typeof outputUrl !== "string" || !/^https:\/\//.test(outputUrl)) {
    return jsonResponse({ error: "hd_generation_failed", detail: "no_output" }, 502);
  }
  // Replicate serves the finished PNG from its own delivery host (part of
  // the same service); the copy is pulled here and re-stored in R2 so the
  // buyer's signed URL never depends on the model host keeping it.
  let imageResponse;
  try {
    imageResponse = await fetch(outputUrl);
  } catch {
    return jsonResponse({ error: "hd_generation_failed", detail: "output_unreachable" }, 502);
  }
  if (!imageResponse.ok) return jsonResponse({ error: "hd_generation_failed", detail: `output_http_${imageResponse.status}` }, 502);
  const bytes = Buffer.from(await imageResponse.arrayBuffer());

  const r2Key = `hd_${seed}_${crypto.randomUUID()}.png`;
  await env.EXPORTS.put(r2Key, bytes, { httpMetadata: { contentType: "image/png" } });
  try {
    await env.DB.prepare("INSERT INTO hd_exports (id, user_id, seed, params, r2_key, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(crypto.randomUUID(), user.userId, seed, JSON.stringify({ gender, age, emotion }), r2Key, new Date().toISOString()).run();
    await bumpUsage(env, user.userId, period);
  } catch { /* the PNG exists; a late meter is better than failing the buyer */ }

  return jsonResponse({ download_url: await signedExportUrl(env, r2Key), seed, width: HD_WIDTH, height: HD_HEIGHT, remaining: await remainingFor(env, user, tier, period) });
}
