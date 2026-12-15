// The site's API router: every /api path the Worker serves, ahead of the
// static asset layer in worker.mjs. Free-first launch: no sign-in surface
// exists yet, so the auth routes answer the not-set-up state and pay routes
// answer the paused state (backend/pay.mjs); /api/pay/plan, /api/auth/me and
// /api/auth/config are always answerable.
import { jsonResponse, forBrowserElse } from "./respond.mjs";
import { currentUser, clearSessionCookieHeader } from "./auth.mjs";
import { planResponse, statusResponse, checkout, payReturn, webhook, portal } from "./pay.mjs";
import { generateHd } from "./hd.mjs";
import { contact, events, stats } from "./site.mjs";

const OAUTH_STATE_COOKIE = "sh_oauth_state";

function googleConfigured(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

async function authStart(request, env, url) {
  if (!googleConfigured(env)) {
    // Not set up: browsers land on the site, scripts get the contract's 409.
    return forBrowserElse(request, new URL("/", url).href, { error: "google_auth_not_configured" }, 409);
  }
  const state = crypto.randomUUID();
  const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorize.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  authorize.searchParams.set("redirect_uri", new URL("/api/auth/google/callback", url.origin).href);
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("scope", "openid email");
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("prompt", "select_account");
  return new Response(null, {
    status: 302,
    headers: {
      Location: authorize.href,
      "Set-Cookie": `${OAUTH_STATE_COOKIE}=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
      "Cache-Control": "no-store",
    },
  });
}

async function authCallback(request, env, url) {
  if (!googleConfigured(env)) {
    return forBrowserElse(request, new URL("/", url).href, { error: "google_auth_not_configured" }, 409);
  }
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expectedState = (request.headers.get("Cookie") ?? "").match(/(?:^|;\s*)sh_oauth_state=([A-Za-z0-9-]+)/)?.[1];
  if (!code || !state || state !== expectedState) {
    return new Response(null, { status: 302, headers: { Location: new URL("/", url).href, "Cache-Control": "no-store" } });
  }
  const token = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: new URL("/api/auth/google/callback", url.origin).href, grant_type: "authorization_code",
    }),
  }).then((response) => response.json()).catch(() => null);
  const accessToken = token?.access_token;
  if (!accessToken) return new Response(null, { status: 302, headers: { Location: new URL("/", url).href, "Cache-Control": "no-store" } });
  const profile = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  }).then((response) => response.json()).catch(() => null);
  const email = typeof profile?.email === "string" ? profile.email : null;
  if (!email) return new Response(null, { status: 302, headers: { Location: new URL("/", url).href, "Cache-Control": "no-store" } });

  const sessionId = crypto.randomUUID().replace(/-/g, "");
  const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
  await env.DB.prepare(
    "INSERT INTO users (id, email, google_sub, tier, created_at) VALUES (?, ?, ?, 'free', ?) ON CONFLICT (email) DO UPDATE SET google_sub = excluded.google_sub",
  ).bind(crypto.randomUUID(), email, profile.sub ?? null, new Date().toISOString()).run();
  const userRow = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
  await env.DB.prepare("INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .bind(sessionId, userRow.id, new Date().toISOString(), expiresAt).run();
  return new Response(null, {
    status: 302,
    headers: {
      Location: new URL("/", url).href,
      "Set-Cookie": `sh_sid=${sessionId}; Path=/; HttpOnly; Secure; SameSite=Lax; Expires=${new Date(expiresAt).toUTCString()}`,
      "Cache-Control": "no-store",
    },
  });
}

export async function handleApiRequest(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  switch (`${request.method} ${path}`) {
    case "GET /api/auth/config":
      return jsonResponse({ sign_in_ready: googleConfigured(env), client_id: env.GOOGLE_CLIENT_ID ?? null });
    case "GET /api/auth/me": {
      const user = await currentUser(request, env);
      return jsonResponse(user ? { signed_in: true, email: user.email, tier: user.tier } : { signed_in: false, email: null, tier: "free" });
    }
    case "POST /api/auth/logout": {
      const user = await currentUser(request, env);
      if (user && env.DB) {
        try { await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(user.sessionId).run(); } catch { /* the cookie clear is what matters */ }
      }
      return jsonResponse({ signed_in: false }, 200, { "Set-Cookie": clearSessionCookieHeader() });
    }
    case "GET /api/auth/google/start":
      return authStart(request, env, url);
    case "GET /api/auth/google/callback":
      return authCallback(request, env, url);
    case "GET /api/pay/plan":
      return planResponse(request, env);
    case "GET /api/pay/status":
      return statusResponse(request, env);
    case "GET /api/pay/checkout":
      return checkout(request, env);
    case "GET /api/pay/return":
      return payReturn(request, env);
    case "POST /api/pay/webhook":
      return webhook(request, env);
    case "GET /api/pay/portal":
      return portal(request, env);
    case "POST /api/generate/hd":
      return generateHd(request, env, ctx);
    case "POST /api/_site/contact":
      return contact(request, env, ctx);
    case "POST /api/_site/events":
      return events(request, env);
    case "GET /api/_site/stats":
      return stats(request, env);
    default:
      return forBrowserElse(request, new URL("/", url).href, { error: "not_found" }, 404);
  }
}
