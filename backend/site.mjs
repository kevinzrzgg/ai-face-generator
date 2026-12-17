// The contact inbox and the measurement store. The contact form posts
// {name?, email, message} to POST /api/_site/contact and the row lands in
// shipsite_contact_messages (D1), rate-limited per visitor. The events kit
// posts {name, path, props, sid} to POST /api/_site/events; each event is
// one row in shipsite_events in the measurement contract's shape
// (id "evt_" + 16 hex, name, path, props JSON text, occurred_at ISO, sid —
// sid only as the page sent it, empty in aggregate mode). The four payment
// events are the Worker's own pay code alone ("evs_" ids): the route refuses
// them and stores nothing.
import { jsonResponse, sha256Hex } from "./respond.mjs";
import { sendEmail, emailReady } from "./email.mjs"; // provider configured by the owner (EMAIL_API_URL + RESEND_API_KEY, contract-declared)

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RATE_LIMIT_MESSAGES = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

export async function contact(request, env, ctx) {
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
    // Shipsite's contact contract reads one row as: id "msg_" + 16 hex (the
    // events kit's evt_ derivation), the page path, and the payload JSON
    // (name, email, message) beside this site's own columns.
    const id = `msg_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const path = new URL(request.url).pathname;
    await env.DB.prepare(
      "INSERT INTO shipsite_contact_messages (id, name, email, message, payload, path, ip_hash, user_agent, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      id, name || null, email, message, JSON.stringify({ name, email, message }), path, ipHash,
      (request.headers.get("User-Agent") ?? "").slice(0, 200), new Date().toISOString(),
    ).run();
    // Best-effort copy of the message into the owner's inbox through the
    // site's email module (backend/email.mjs). Only runs when a mail
    // provider is approved and bound (emailReady()); it never holds the
    // visitor's response and never turns a stored message into an error.
    if (emailReady(env) && env.CONTACT_NOTIFY_EMAIL) {
      ctx?.waitUntil?.(
        sendEmail(env, {
          to: env.CONTACT_NOTIFY_EMAIL,
          replyTo: email,
          subject: `AI Face Generator contact: ${topic || "general"}`,
          text: `From: ${name || "a visitor"} <${email}>\n\n${message}`,
        }).catch(() => null),
      );
    }
  } catch (error) {
    return jsonResponse({ error: "storage_unavailable", detail: String(error?.message ?? error).slice(0, 120) }, 503);
  }
  return jsonResponse({ ok: true, stored: true });
}

// Keys that would carry an identifier out of aggregate mode.
const PROP_DENYLIST = new Set(["sid", "attempt_id", "session_id", "checkout_id", "checkout_reference", "email", "ip", "user_id"]);

// The measurement contract: a browser event name and the Worker-only payment
// events, which the route refuses (only the pay code writes those, with
// "evs_" ids; run_qa_checks posts checkout_completed here and expects 400).
const EVENT_NAME = /^[a-z][a-z0-9_]{1,39}$/;
const WORKER_ONLY_EVENTS = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);
const RATE_LIMIT_EVENTS = 120;
const eventHits = new Map(); // isolate-local: visitor -> [ms timestamps]

function eventRateLimited(visitor) {
  const now = Date.now();
  const hits = (eventHits.get(visitor) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (hits.length >= RATE_LIMIT_EVENTS) {
    eventHits.set(visitor, hits);
    return true;
  }
  hits.push(now);
  eventHits.set(visitor, hits);
  if (eventHits.size > 1000) eventHits.clear(); // keep the isolate map small
  return false;
}

export async function events(request, env) {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  if (!env.DB) return jsonResponse({ error: "storage_unavailable" }, 503);
  let body;
  try { body = await request.json(); } catch { body = null; }
  const name = String(body?.name ?? "");
  if (!EVENT_NAME.test(name)) return jsonResponse({ error: "invalid_name" }, 400);
  if (WORKER_ONLY_EVENTS.has(name)) return jsonResponse({ error: "worker_only_event" }, 400);
  // Rate-limit per visitor: QA's visit header when present, else the IP hash.
  const visit = request.headers.get("x-shipsite-qa-visit") || (await sha256Hex(`${request.headers.get("CF-Connecting-IP") ?? ""}|events`)).slice(0, 32);
  if (eventRateLimited(visit)) return jsonResponse({ error: "rate_limited" }, 429);
  const path = String(body?.path ?? "/").slice(0, 256);
  const sentSid = String(body?.sid ?? "").trim();
  const sid = /^[A-Za-z0-9_-]{1,64}$/.test(sentSid) ? sentSid : ""; // only as the page sent it
  const props = body && typeof body.props === "object" && body.props !== null ? body.props : {};
  const clean = {};
  for (const [key, value] of Object.entries(props)) {
    if (PROP_DENYLIST.has(key.toLowerCase()) || /attempt|checkout/i.test(key)) continue;
    clean[key] = typeof value === "string" ? value.slice(0, 120) : value;
  }
  const id = `evt_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(id, name, path, JSON.stringify(clean).slice(0, 2000), new Date().toISOString(), sid).run();
  } catch { /* measurement never breaks the visitor's page */ }
  return new Response(null, { status: 204 });
}

// GET /api/_site/stats: one public aggregate for the page — how many face
// generations finished in the last 7 days (task_complete events). Only a
// count leaves here; never a row, a sid or a path.
export async function stats(request, env) {
  if (request.method !== "GET") return jsonResponse({ error: "method_not_allowed" }, 405);
  const empty = { results7d: 0 };
  if (!env.DB) return jsonResponse(empty);
  try {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const row = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'task_complete' AND occurred_at > ?",
    ).bind(since).first();
    return jsonResponse({ results7d: Number(row?.n ?? 0) });
  } catch {
    return jsonResponse(empty);
  }
}
