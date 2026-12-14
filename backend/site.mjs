// The contact inbox and the measurement store. The contact form posts
// {name?, email, message} to POST /api/_site/contact and the row lands in
// shipsite_contact_messages (D1), rate-limited per visitor. The events kit
// posts {name, path, props, sid} to POST /api/_site/events; only aggregates
// are stored — per day+name+path counters, no sid, attempt_id or checkout
// reference ever retained.
import { jsonResponse, sha256Hex } from "./respond.mjs";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RATE_LIMIT_MESSAGES = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

export async function contact(request, env) {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  if (!env.DB) return jsonResponse({ error: "storage_unavailable" }, 503);
  let body;
  try { body = await request.json(); } catch { body = null; }
  const name = String(body?.name ?? "").trim().slice(0, 120);
  const email = String(body?.email ?? "").trim().slice(0, 200);
  // The topic select routes the message for the owner; it is stored as a
  // prefix on the message itself, so the schema needs no extra column.
  const topic = String(body?.topic ?? "").trim().slice(0, 80);
  const rawMessage = String(body?.message ?? "").trim();
  const message = topic ? `[${topic}] ${rawMessage}` : rawMessage;
  if (!EMAIL.test(email) || message.length < 1 || message.length > 5000) {
    return jsonResponse({ error: "invalid", detail: "An email and a message are required." }, 400);
  }
  const ipHash = await sha256Hex(`${request.headers.get("CF-Connecting-IP") ?? ""}|contact`);
  const since = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString();
  try {
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM shipsite_contact_messages WHERE ip_hash = ? AND created_at > ?")
      .bind(ipHash, since).first();
    if (Number(recent?.n ?? 0) >= RATE_LIMIT_MESSAGES) {
      return jsonResponse({ error: "rate_limited", detail: "Too many messages from this visitor; try again later." }, 429);
    }
    await env.DB.prepare(
      "INSERT INTO shipsite_contact_messages (id, name, email, message, ip_hash, user_agent, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      crypto.randomUUID(), name || null, email, message, ipHash,
      (request.headers.get("User-Agent") ?? "").slice(0, 200), new Date().toISOString(),
    ).run();
  } catch (error) {
    return jsonResponse({ error: "storage_unavailable", detail: String(error?.message ?? error).slice(0, 120) }, 503);
  }
  return jsonResponse({ ok: true, stored: true });
}

// Keys that would carry an identifier out of aggregate mode.
const PROP_DENYLIST = new Set(["sid", "attempt_id", "session_id", "checkout_id", "checkout_reference", "email", "ip", "user_id"]);

export async function events(request, env) {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  let body;
  try { body = await request.json(); } catch { body = null; }
  const name = String(body?.name ?? "").slice(0, 64);
  const path = String(body?.path ?? "/").slice(0, 256);
  if (!name) return new Response(null, { status: 204 });
  const props = body && typeof body.props === "object" && body.props !== null ? body.props : {};
  const clean = {};
  for (const [key, value] of Object.entries(props)) {
    if (PROP_DENYLIST.has(key.toLowerCase()) || /attempt|checkout/i.test(key)) continue;
    clean[key] = typeof value === "string" ? value.slice(0, 120) : value;
  }
  const day = new Date().toISOString().slice(0, 10);
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_events (day, name, path, props, count) VALUES (?, ?, ?, ?, 1) ON CONFLICT (day, name, path) DO UPDATE SET count = count + 1, props = excluded.props",
    ).bind(day, name, path, JSON.stringify(clean).slice(0, 2000)).run();
  } catch { /* measurement never breaks the visitor's page */ }
  return new Response(null, { status: 204 });
}
