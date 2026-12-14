// Sessions: one HttpOnly cookie (sh_sid) -> a row in the sessions table (D1).
// The site launches free first (no sign-in surface exists yet), so the
// helpers only ever find a session when one was planted; every route's
// not-signed-in path is the free tier.

export const SESSION_COOKIE = "sh_sid";
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

function readSessionId(request) {
  const cookie = request.headers.get("Cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)sh_sid=([A-Za-z0-9_-]+)/);
  return match && SESSION_ID_PATTERN.test(match[1]) ? match[1] : null;
}

export async function currentUser(request, env) {
  const sessionId = readSessionId(request);
  if (!sessionId || !env.DB) return null;
  try {
    const row = await env.DB.prepare(
      "SELECT s.expires_at, u.id AS user_id, u.email, u.tier, u.credits FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?",
    ).bind(sessionId).first();
    if (!row) return null;
    if (row.expires_at && row.expires_at < new Date().toISOString()) return null;
    return {
      sessionId,
      userId: row.user_id,
      email: row.email,
      tier: row.tier ?? "free",
      credits: Number(row.credits ?? 0),
    };
  } catch {
    return null; // a storage hiccup degrades to signed-out, never to an error page
  }
}

export function sessionCookieHeader(sessionId, expiresAt) {
  return `${SESSION_COOKIE}=${sessionId}; Path=/; HttpOnly; Secure; SameSite=Lax; Expires=${new Date(expiresAt).toUTCString()}`;
}

export function clearSessionCookieHeader() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
