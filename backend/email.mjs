// Outgoing email for the site (contact notifications, future verification
// mail, receipts) is PENDING: no mail provider is approved for this backend
// yet. The plan's contract allows checkout on the owner's Waffo payment
// platform (api.waffo.ai) — it never approved Waffo as a mail sender (and an
// earlier repair's api.resend.com was never declared either), so both of
// those endpoints are gone from here and the mail path stays parked until
// the owner approves a mail provider and its key is bound on the Worker.
//
// Until then nothing here claims a delivery: emailReady() is false and
// sendEmail() degrades honestly with the contract's 503
// { error: "email_provider_not_configured" } without opening any connection.
// Callers treat that as "kept, not sent" and never turn it into an error for
// the visitor.
//
// Switch-on (when the owner approves a provider and its key is piped onto
// the preview and production Workers with `wrangler secret put` under the
// provider's declared name): set MAIL_PROVIDER below to the provider's id,
// point the provider call at its own endpoint with its own key, and flip the
// two switches marked SWITCH. The validation, payload shape and return
// contract below already match what the callers expect, so nothing else
// changes.

// SWITCH 1: the approved provider's id ("resend", "postmark", ...). null
// means nothing is approved — the mail path stays parked and offline.
const MAIL_PROVIDER = null;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * True only when an approved mail provider's key is actually bound on the
 * Worker. With MAIL_PROVIDER unset no key can turn this true, so it is false
 * on every environment today. Never probes the network.
 */
export function emailReady(env) {
  // SWITCH 2: once MAIL_PROVIDER above names the approved provider and its
  // key is bound on the Worker under the name the backend contract declares,
  // this becomes Boolean(MAIL_PROVIDER && env.MAIL_API_KEY) and email goes
  // live with the next deploy that carries the bound key.
  return Boolean(MAIL_PROVIDER);
}

/**
 * Send one message through the approved mail provider. With no provider
 * approved this never reaches any external service — no fetch is made at
 * all — and answers 503 { error: "email_provider_not_configured" } as a
 * plain result, so nothing here claims a message was delivered.
 */
export async function sendEmail(env, { to, subject, text, html, replyTo } = {}) {
  if (!emailReady(env)) {
    return {
      ok: false,
      status: 503,
      error: "email_provider_not_configured",
      detail: "No mail provider is approved and bound yet; outgoing email is pending and nothing was sent.",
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
  // The provider call goes here when MAIL_PROVIDER is set: POST `payload` to
  // that provider's own endpoint with its own bound key, then return
  // { ok: true, status: response.status } on success and the existing 502
  // shapes below on failure. Until then the gate above already answered, so
  // this line is unreachable while mail is parked.
  return { ok: false, status: 503, error: "email_provider_not_configured", detail: "No mail provider is approved and bound yet." };
}
