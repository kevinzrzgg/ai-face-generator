// POST /api/render/hd-face — the plan's one metered route (backend
// contract). A signed-in Pro or Studio account trades one unit of its
// monthly allowance for a 1024x1024 PNG from OpenAI (api.openai.com): the
// picture comes back in the answer as base64 and nothing is stored — the
// prompt passes through and is never written down, and browser faces are
// stored nowhere at all. A buyer of the retired one-off pack keeps their
// granted credits, metered by the same allowance row. Anonymous and free
// accounts are refused with the upgrade pointer; the free 256px tool runs
// entirely in the visitor's browser and never calls this route.
import { jsonResponse, monthPeriod } from "./respond.mjs";
import { currentUser } from "./auth.mjs";
import { TIERS, usageCount, bumpAllowance } from "./pay.mjs";

const MAX_PROMPT = 500;
const HD_SIZE = "1024x1024";

export async function renderHdFace(request, env, ctx) {
  const user = await currentUser(request, env);
  if (!user) {
    return jsonResponse({ error: "auth_required", detail: "Sign in with Google to render in HD." }, 401);
  }

  const def = TIERS[user.tier] ?? TIERS.free;
  // A retired pack buyer (tier "free", credits > 0) keeps spending their
  // one-off credits against the same usage row.
  const allowance = def.hd_render_monthly > 0
    ? def.hd_render_monthly
    : Number(user.credits ?? 0) > 0
      ? Number(user.credits)
      : 0;
  if (allowance <= 0) {
    return jsonResponse({
      error: "upgrade_required",
      detail: "hd renders need a Pro or Studio plan",
      upgrade_url: "/pricing/",
    }, 403);
  }

  let body = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) {
    return jsonResponse({ error: "invalid_request", detail: "prompt is required" }, 400);
  }
  if (prompt.length > MAX_PROMPT) {
    return jsonResponse({ error: "invalid_request", detail: `prompt is limited to ${MAX_PROMPT} characters` }, 400);
  }

  const period = monthPeriod();
  const used = await usageCount(env, user.userId, period, "hd_render");
  if (used >= allowance) {
    return jsonResponse({
      error: "limit_reached",
      detail: "allowance exhausted, resets monthly",
      remaining: 0,
      reset: "the allowance resets at the start of the next billing month",
    }, 429);
  }

  if (!env.OPENAI_API_KEY) {
    // Not a build blocker: the owner adds OPENAI_API_KEY in Studio and the
    // lane turns on by itself; until then this is the honest answer.
    return jsonResponse({ error: "openai_not_connected", detail: "the HD render lane has no model key yet" }, 503);
  }

  let modelResponse;
  try {
    modelResponse = await fetch(`${env.OPENAI_BASE_URL || "https://api.openai.com/v1"}/images/generations`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: env.OPENAI_HD_MODEL || "gpt-image-1",
        prompt,
        n: 1,
        size: HD_SIZE,
      }),
      signal: AbortSignal.timeout(120000),
    });
  } catch {
    return jsonResponse({ error: "hd_render_failed", detail: "model_unreachable" }, 502);
  }
  if (!modelResponse.ok) {
    return jsonResponse({ error: "hd_render_failed", detail: `model_http_${modelResponse.status}` }, 502);
  }
  const modelBody = await modelResponse.json().catch(() => null);
  const b64 = typeof modelBody?.data?.[0]?.b64_json === "string" ? modelBody.data[0].b64_json : null;
  const mime = typeof modelBody?.data?.[0]?.mime_type === "string" ? modelBody.data[0].mime_type : "image/png";
  if (!b64) {
    return jsonResponse({ error: "hd_render_failed", detail: "no_output" }, 502);
  }

  // Meter the one unit only once the render really came back.
  const remaining = await bumpAllowance(env, user.userId, period, "hd_render", allowance);
  return jsonResponse({ image_base64: b64, mime, remaining });
}
