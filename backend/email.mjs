// Outgoing email for the site (verification mail, contact notifications,
// receipts). The plan's approved provider is the owner's own Waffo account
// (api.waffo.ai) — the same account the payments run on, so the email key is
// the Waffo platform's PAYMENT_PRIVATE_KEY, which the owner's verified Waffo
// payment platform provides to every engineer run. Never Resend and never any
// other host: the earlier repair wired api.resend.com here, which the plan's
// backend contract does not declare, and the send was refused (memory
// 2026-12-15). The backend contract declares PAYMENT_PRIVATE_KEY; it never
// declared a separate WAFFO_EMAIL_API_KEY, so the email reads that key.
//
// Not bound yet (no PAYMENT_PRIVATE_KEY on the Worker): emailReady() is false
// and sendEmail() answers the contract's 503 api_key_missing without opening
// any connection — callers degrade honestly, and this same code turns itself
// on the moment the owner's Waffo key is piped onto the preview and
// production Workers with `wrangler secret put PAYMENT_PRIVATE_KEY`.

const EMAIL_ENDPOINT = "https://api.waffo.ai/v1/email/send";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** True only when the owner's Waffo payment key is on the Worker. Never probes the network. */
export function emailReady(env) {
  return Boolean(env.PAYMENT_PRIVATE_KEY);
}

/**
 * Send one message through the owner's Waffo account. With no key bound this
 * never reaches any external service: it answers the contract's
 * 503 { error: "api_key_missing" } shape as a plain result.
 */
export async function sendEmail(env, { to, subject, text, html, replyTo } = {}) {
  if (!emailReady(env)) {
    return {
      ok: false,
      status: 503,
      error: "api_key_missing",
      detail: "No email key is bound yet; PAYMENT_PRIVATE_KEY (the owner's Waffo platform key) is missing on the Worker.",
    };
  }
  const address = String(to ?? "").trim();
  const title = String(subject ?? "").trim().slice(0, 200);
  const bodyText = String(text ?? "").trim().slice(0, 10000);
  if (!EMAIL.test(address) || !title || !bodyText) {
    return { ok: false, status: 400, error: "invalid", detail: "to, subject and text are required." };
  }
  const payload = { to: address, subject: title, text: bodyText };
  const from = String(env.EMAIL_FROM_ADDRESS ?? "").trim();
  if (from) payload.from = from;
  if (typeof html === "string" && html.trim()) payload.html = html.slice(0, 20000);
  if (replyTo && EMAIL.test(String(replyTo).trim())) payload.reply_to = String(replyTo).trim();
  let response;
  try {
    response = await fetch(EMAIL_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.PAYMENT_PRIVATE_KEY}` },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    return { ok: false, status: 502, error: "email_unreachable", detail: String(error?.message ?? error).slice(0, 120) };
  }
  if (!response.ok) {
    return { ok: false, status: 502, error: "email_send_failed", detail: `provider status ${response.status}` };
  }
  return { ok: true, status: response.status };
}
