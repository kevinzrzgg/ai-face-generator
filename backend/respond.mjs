// Small helpers shared by every backend route (backend/*).
// API answers are JSON with no-store: a visitor's plan state or an error
// message is never cached at an edge, and every response gets the Worker's
// security headers from worker.mjs on the way out.

/** A browser navigation (typed address, a link) rather than a script fetch. */
export function wantsHtml(request) {
  if (/\btext\/html\b/i.test(request.headers.get("Accept") ?? "")) return true;
  return (request.headers.get("Sec-Fetch-Mode") ?? "") === "navigate";
}

export function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

/** Browsers land on a real page; scripts get the contract's JSON error. */
export function forBrowserElse(request, pageHref, data, status = 409, headers = {}) {
  if (wantsHtml(request)) return Response.redirect(pageHref, 302);
  return jsonResponse(data, status, headers);
}

export function monthPeriod(now = new Date()) {
  return now.toISOString().slice(0, 7);
}

export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
