// The site's API router: every /api path the Worker serves, ahead of the
// static asset layer in worker.mjs. Free-first launch: no sign-in surface
// exists yet, so the auth routes answer the not-set-up state and pay routes
// answer the paused state (backend/pay.mjs); /api/pay/plan, /api/auth/me and
// /api/auth/config are always answerable.
import { jsonResponse, forBrowserElse, wantsHtml, sha256Hex } from "./respond.mjs";
import { currentUser, shipsiteSessionCookieHeader, clearSessionCookieHeader } from "./auth.mjs";
import { planResponse, statusResponse, checkout, payReturn, webhook, portal } from "./pay.mjs";
import { generateHd } from "./hd.mjs";
import { contact, events, stats } from "./site.mjs";

const OAUTH_STATE_COOKIE = "sh_oauth_state";
const OAUTH_RETURN_COOKIE = "sh_oauth_return";

/** Only a same-origin path (with its query) may be a sign-in return target:
 * anything else (//host, a scheme, control characters) is dropped. */
function safeReturnTo(raw) {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || /[\r\n\u0000]/.test(raw)) return null;
  return raw;
}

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
  // A signed-out buyer was sent here from their plan's checkout: carry that
  // checkout path through Google sign-in so the return lands back on it.
  const returnTo = safeReturnTo(url.searchParams.get("returnTo"));
  const headers = new Headers({ Location: authorize.href, "Cache-Control": "no-store" });
  headers.append("Set-Cookie", `${OAUTH_STATE_COOKIE}=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
  if (returnTo) headers.append("Set-Cookie", `${OAUTH_RETURN_COOKIE}=${encodeURIComponent(returnTo)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
  return new Response(null, { status: 302, headers });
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
  const sessionToken = [...crypto.getRandomValues(new Uint8Array(32))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
  await env.DB.prepare(
    "INSERT INTO users (id, email, google_sub, tier, created_at) VALUES (?, ?, ?, 'free', ?) ON CONFLICT (email) DO UPDATE SET google_sub = excluded.google_sub",
  ).bind(crypto.randomUUID(), email, profile.sub ?? null, new Date().toISOString()).run();
  // The contract's session store: looked up by id + the token's hash.
  await env.DB.prepare(
    "INSERT INTO shipsite_sessions (id, token_hash, user_sub, user_email, expires_at) VALUES (?, ?, ?, ?, ?)",
  ).bind(sessionId, await sha256Hex(sessionToken), profile.sub ?? null, email, expiresAt).run();
  // Back to wherever the visitor was: a buyer goes on to the checkout that
  // sent them to sign in (same plan, no second buy press needed).
  let returnTo = "/";
  try {
    const carried = decodeURIComponent((request.headers.get("Cookie") ?? "").match(/(?:^|;\s*)sh_oauth_return=([^;\s]+)/)?.[1] ?? "");
    returnTo = safeReturnTo(carried) ?? "/";
  } catch {
    returnTo = "/";
  }
  const headers = new Headers({ "Cache-Control": "no-store" });
  headers.set("Location", new URL(returnTo, url.origin).href);
  for (const cookie of shipsiteSessionCookieHeader(sessionId, sessionToken, expiresAt)) {
    headers.append("Set-Cookie", cookie);
  }
  headers.append("Set-Cookie", `${OAUTH_RETURN_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
  return new Response(null, { status: 302, headers });
}

export async function handleApiRequest(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  switch (`${request.method} ${path}`) {
    case "GET /api/health":
      return jsonResponse({ ok: true });
    case "GET /api/auth/config":
      return jsonResponse({ sign_in_ready: googleConfigured(env), client_id: env.GOOGLE_CLIENT_ID ?? null });
    case "GET /api/auth/me": {
      const user = await currentUser(request, env);
      if (!user) {
        // The rule for a signed-out caller: a browser opening the page is sent
        // to sign in with a 302 whose return address is the route; a script's
        // call (fetch, Accept application/json) gets the contract's 401 JSON.
        const start = new URL("/api/auth/google/start", url.origin);
        start.searchParams.set("returnTo", url.pathname + url.search);
        return forBrowserElse(request, start.href, { error: "unauthorized", signedIn: false, signed_in: false }, 401);
      }
      return jsonResponse({
        signedIn: true,
        signed_in: true,
        user: { email: user.email, name: user.name ?? null, picture: user.picture ?? null },
        plan: user.tier ?? "free",
        tier: user.tier ?? "free",
        subscription: (user.tier ?? "free") !== "free",
      });
    }
    case "POST /api/auth/logout": {
      // End the session server-side, not only the cookie: a copied cookie
      // value must stop working the moment the visitor signs out.
      const cookieHeader = request.headers.get("Cookie") ?? "";
      const shipsiteRaw = cookieHeader.match(/(?:^|;\s*)shipsite_session=([^;]+)/)?.[1];
      const legacyId = cookieHeader.match(/(?:^|;\s*)sh_sid=([^;]+)/)?.[1];
      if (env.DB) {
        try {
          const dot = shipsiteRaw ? shipsiteRaw.indexOf(".") : -1;
          if (dot > 0) {
            await env.DB.prepare("DELETE FROM shipsite_sessions WHERE id = ? AND token_hash = ?")
              .bind(shipsiteRaw.slice(0, dot), await sha256Hex(shipsiteRaw.slice(dot + 1))).run();
          }
          if (legacyId) await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(legacyId).run();
        } catch { /* the cookie clear is what matters */ }
      }
      const headers = new Headers({ "Cache-Control": "no-store" });
      for (const line of clearSessionCookieHeader()) headers.append("Set-Cookie", line);
      if (wantsHtml(request)) {
        // A form post or link lands on a real page, never a raw JSON answer.
        headers.set("Location", new URL("/", url.origin).href);
        return new Response(null, { status: 303, headers });
      }
      headers.set("Content-Type", "application/json; charset=utf-8");
      return new Response(JSON.stringify({ signedIn: false, signed_in: false }), { status: 200, headers });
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
