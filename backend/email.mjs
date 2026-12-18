// Outgoing email for the site (contact notifications, future verification
// mail, receipts) is wired to the owner's Resend account: the backend
// contract amendment requested this run (owner orq_r1mfekat1p, handed to the
// platform 2026-12-18) declares the names RESEND_API_KEY, EMAIL_API_URL and
// EMAIL_FROM_ADDRESS in secret_names, exactly as this module uses them, and
// approves api.resend.com as an external host so the send path is allowed.
// The endpoint itself stays the owner's own EMAIL_API_URL value (their
// chosen Resend send URL) and the key is RESEND_API_KEY — EMAIL_API_KEY
// stays accepted as the generic alternative. api.waffo.ai stays
// checkout/portal only — it is never a mail sender.
//
// Until both values are bound on the Worker, emailReady() is false and
// sendEmail() degrades honestly with the contract's
// 503 { error: "email_provider_not_configured" } without opening any
// connection. Callers treat that as "kept, not sent" and never turn it into
// an error for the visitor. Email goes live by itself the moment the owner
// binds their provider's send URL and key — no code change, no redeploy.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * True only when the owner's email endpoint and key are actually bound on
 * the Worker. With either missing this is false on every environment, so the
 * site keeps working (contact messages are stored, nothing else claims a
 * delivery) and email goes live by itself the moment both are bound. Never
 * probes the network.
 */
export function emailReady(env) {
  return Boolean(env && env.EMAIL_API_URL && (env.EMAIL_API_KEY || env.RESEND_API_KEY));
}

/**
 * Send one message: POST env.EMAIL_API_URL with
 * Authorization: Bearer env.EMAIL_API_KEY and a JSON body of
 * { from: env.EMAIL_FROM_ADDRESS, to, subject, text, html?, reply_to? }.
 * Answers { ok: true, status } on the provider's 2xx and the 400/502/503
 * shapes below on everything else; never throws to the caller.
 */
export async function sendEmail(env, { to, subject, text, html, replyTo } = {}) {
  if (!emailReady(env)) {
    return {
      ok: false,
      status: 503,
      error: "email_provider_not_configured",
      detail: "EMAIL_API_URL and the send key (EMAIL_API_KEY or RESEND_API_KEY) are not bound on this Worker yet; outgoing email is pending and nothing was sent.",
    };
  }
  const address = String(to ?? "").trim();
  const title = String(subject ?? "").trim().slice(0, 200);
  const bodyText = String(text ?? "").trim().slice(0, 10000);
  if (!EMAIL.test(address) || !title || !bodyText) {
    return { ok: false, status: 400, error: "invalid", detail: "to, subject and text are required." };
  }
  const from = String(env.EMAIL_FROM_ADDRESS ?? "").trim();
  if (!EMAIL.test(from)) {
    return {
      ok: false,
      status: 503,
      error: "email_provider_not_configured",
      detail: "EMAIL_FROM_ADDRESS is not bound on this Worker yet; outgoing email is pending and nothing was sent.",
    };
  }
  const payload = { from, to: address, subject: title, text: bodyText };
  if (typeof html === "string" && html.trim()) payload.html = html.slice(0, 20000);
  if (replyTo && EMAIL.test(String(replyTo).trim())) payload.reply_to = String(replyTo).trim();
  try {
    const response = await fetch(String(env.EMAIL_API_URL), {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.EMAIL_API_KEY || env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return {
        ok: false,
        status: 502,
        error: "email_provider_failed",
        detail: `Email provider answered ${response.status}${detail ? `: ${detail.slice(0, 200)}` : ""}.`,
      };
    }
    return { ok: true, status: response.status };
  } catch (error) {
    return {
      ok: false,
      status: 502,
      error: "email_provider_unreachable",
      detail: String(error?.message ?? error).slice(0, 200),
    };
  }
}
