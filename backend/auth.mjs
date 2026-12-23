// Sessions. Two stores back the same account:
//  - shipsite_sessions (cookie shipsite_session = "<id>.<token>", token's
//    SHA-256 hex stored as token_hash): the contract's session table — the
//    site's sign-in writes it and a planted test row is read by the same
//    /api/auth/me route.
//  - sessions (cookie sh_sid): the earlier store; kept so an existing cookie
//    still resolves. New sign-ins write shipsite_sessions only.

export const SESSION_COOKIE = "sh_sid";
export const SHIPSITE_SESSION_COOKIE = "shipsite_session";
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,256}$/;

function readCookie(cookieHeader, name) {
  const match = (cookieHeader ?? "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? match[1] : null;
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

// A shipsite_sessions row: looked up by id and the token's hash, never by the
// id alone — a cookie with a wrong token grants nothing.
async function shipsiteSession(request, env) {
  const raw = readCookie(request.headers.get("Cookie"), SHIPSITE_SESSION_COOKIE);
  if (!raw || !env.DB) return null;
  const dot = raw.indexOf(".");
  if (dot < 0) return null;
  const id = raw.slice(0, dot);
  const token = raw.slice(dot + 1);
  if (!SESSION_ID_PATTERN.test(id) || !TOKEN_PATTERN.test(token)) return null;
  try {
    const row = await env.DB.prepare(
      "SELECT s.expires_at, s.user_sub, s.user_email, u.tier, u.credits, u.name, u.picture FROM shipsite_sessions s LEFT JOIN users u ON u.email = s.user_email WHERE s.id = ? AND s.token_hash = ?",
    ).bind(id, await sha256Hex(token)).first();
    if (!row) return null;
    if (row.expires_at && row.expires_at < new Date().toISOString()) return null;
    return {
      sessionId: id,
      store: "shipsite",
      userId: row.user_sub ?? row.user_email,
      email: row.user_email,
      sub: row.user_sub ?? null,
      name: row.name ?? null,
      picture: row.picture ?? null,
      tier: row.tier ?? "free",
      credits: Number(row.credits ?? 0),
    };
  } catch {
    return null; // a storage hiccup degrades to signed-out, never to an error page
  }
}

// The earlier sh_sid store (kept so existing cookies keep working).
async function legacySession(request, env) {
  const sessionId = readCookie(request.headers.get("Cookie"), SESSION_COOKIE);
  if (!sessionId || !env.DB || !SESSION_ID_PATTERN.test(sessionId)) return null;
  try {
    const row = await env.DB.prepare(
      "SELECT s.expires_at, u.id AS user_id, u.email, u.tier, u.credits FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?",
    ).bind(sessionId).first();
    if (!row) return null;
    if (row.expires_at && row.expires_at < new Date().toISOString()) return null;
    return {
      sessionId,
      store: "legacy",
      userId: row.user_id,
      email: row.email,
      sub: null,
      tier: row.tier ?? "free",
      credits: Number(row.credits ?? 0),
    };
  } catch {
    return null;
  }
}

export async function currentUser(request, env) {
  return (await shipsiteSession(request, env)) ?? (await legacySession(request, env));
}

export function shipsiteSessionCookieHeader(sessionId, token, expiresAt) {
  return [
    `${SHIPSITE_SESSION_COOKIE}=${sessionId}.${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Expires=${new Date(expiresAt).toUTCString()}`,
    `shipsite_session_hint=1; Path=/; SameSite=Lax; Expires=${new Date(expiresAt).toUTCString()}`,
  ];
}

export function sessionCookieHeader(sessionId, expiresAt) {
  return `${SESSION_COOKIE}=${sessionId}; Path=/; HttpOnly; Secure; SameSite=Lax; Expires=${new Date(expiresAt).toUTCString()}`;
}

export function clearSessionCookieHeader() {
  return [
    `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
    `${SHIPSITE_SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
    "shipsite_session_hint=; Path=/; SameSite=Lax; Max-Age=0",
  ];
}
