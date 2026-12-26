// Photo to Watercolor — the site's own API, served by worker.mjs.
// Free-first launch: sign-in and Studio checkout stay wired but answer
// "not connected" until the owner adds the keys and opens sales.
// Every GET a visitor can click answers a styled HTML page, never raw JSON.

const SERVER_ONLY_EVENTS = new Set(["purchase", "refund", "paid_task", "checkout_started", "checkout_completed", "checkout_expired", "payment_failed", "trial_task"]);
import { settleTrialTask } from "./trial-task.mjs";
const SESSION_COOKIE = "ss_session";
const OAUTH_COOKIE = "ss_oauth";

function hex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
function randomHex(n = 8) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return hex(b);
}
function newId(prefix) {
  return `${prefix}_${randomHex(8)}`;
}
async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return hex(new Uint8Array(digest));
}
function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra },
  });
}
function wantsHtml(request) {
  const accept = request.headers.get("Accept") || "";
  return accept.includes("text/html") && !accept.includes("application/json");
}
function siteOrigin(request, env) {
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}
function safeNext(raw, fallback = "/") {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return fallback;
  return raw;
}
function humanPage(request, env, { status = 200, title, message, links = [] }) {
  const home = "/";
  const anchors = links
    .map((l) => `<a class="link" href="${l.href}">${l.label}</a>`)
    .join("");
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${title} — Photo to Watercolor</title>
<style>
:root{color-scheme:light}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f5f3ee;color:#22303a;font:16px/1.6 "DM Sans",system-ui,sans-serif}
.card{max-width:34rem;margin:2rem;padding:2.5rem;background:#fffdf8;border-radius:14px}
h1{font-family:Newsreader,Georgia,serif;font-size:1.9rem;line-height:1.2;margin:0 0 .75rem}
p{margin:0 0 1.25rem}
.links{display:flex;gap:1rem;flex-wrap:wrap}
.link{display:inline-block;padding:.7rem 1.2rem;border-radius:10px;background:#2f6d64;color:#fff;text-decoration:none;font-weight:600}
.link.secondary{background:transparent;color:#2f6d64;border:2px solid #2f6d64}
a.home{color:#2f6d64}
</style></head>
<body><main class="card"><h1>${title}</h1><p>${message}</p>
<div class="links"><a class="link" href="${home}">Back to the editor</a>${anchors}</div>
</main></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
function unavailable(request, env, code, title, message, links = []) {
  if (wantsHtml(request)) return humanPage(request, env, { status: 503, title, message, links });
  return json({ error: code }, 503);
}
function parseCookies(request) {
  const out = {};
  for (const part of (request.headers.get("Cookie") || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function cookie(name, value, maxAge, secure = true) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}
// Every sign-in start in flight keeps its own entry in the cookie, so a second
// attempt never overwrites the first one's browser proof. Entries older than
// 600 s (the state lifetime) are dropped on read.
function readPendingOAuth(cookies) {
  const raw = cookies[OAUTH_COOKIE];
  if (!raw) return [];
  // A cookie issued before this fix held the bare state; its proof is the state itself.
  if (/^[0-9a-f]{16,64}$/.test(raw)) return [{ s: raw, p: raw, t: Math.floor(Date.now() / 1000) }];
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const now = Math.floor(Date.now() / 1000);
  return parsed.filter(
    (entry) =>
      entry &&
      typeof entry.s === "string" &&
      typeof entry.p === "string" &&
      typeof entry.t === "number" &&
      now - entry.t < 600
  );
}
function visitorKey(request) {
  const qa = request.headers.get("x-shipsite-qa-visit");
  if (qa) return `qa:${qa}`;
  return `ip:${request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For") || "local"}`;
}
async function rateLimit(env, bucket, limit, windowSeconds) {
  if (!env.DB) return true;
  const now = Math.floor(Date.now() / 1000);
  const hash = await sha256(bucket);
  const windowStart = now - (now % windowSeconds);
  const row = await env.DB.prepare("SELECT hits, window_start FROM rate_limits WHERE bucket_hash = ?1").bind(hash).first();
  if (!row || row.window_start !== windowStart) {
    await env.DB.prepare(
      "INSERT INTO rate_limits (bucket_hash, window_start, hits, expires_at) VALUES (?1, ?2, 1, ?3) ON CONFLICT(bucket_hash) DO UPDATE SET window_start = ?2, hits = 1, expires_at = ?3"
    ).bind(hash, windowStart, now + windowSeconds * 2).run();
    return true;
  }
  if (row.hits >= limit) return false;
  await env.DB.prepare("UPDATE rate_limits SET hits = hits + 1 WHERE bucket_hash = ?1").bind(hash).run();
  return true;
}
// Shipsite_sessions row in the auth module's exact shape (id, token_hash =
// SHA-256 hex of the shipsite_session cookie token, user_sub, user_email,
// expires_at ISO). The table is created by lib/shipsite-auth.mjs's
// ensureTables; create it here too when missing so a direct login works
// before any broker binding has run.
async function ensureShipsiteTables(env) {
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS shipsite_sessions (id TEXT, token_hash TEXT PRIMARY KEY, user_sub TEXT, user_email TEXT, expires_at TEXT)"
  ).run();
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS shipsite_auth_identities (user_sub TEXT PRIMARY KEY, name TEXT, picture TEXT)"
  ).run();
}

// Insert a row into shipsite_sessions with the auth module's exact shape
// (id, token_hash, user_sub, user_email, expires_at ISO). Falls back to
// probing columns that exist in the module's current schema when present.
async function insertShipsiteSessionRow(env, { id, tokenHash, userSub, userEmail, expiresIso }) {
  if (!env.DB) return;
  try {
    await env.DB.prepare(
      "INSERT OR REPLACE INTO shipsite_sessions (id, token_hash, user_sub, user_email, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)"
    ).bind(id, tokenHash, userSub || "", userEmail || "", expiresIso).run();
    return;
  } catch { /* fall through to column probing */ }
  try {
    const info = await env.DB.prepare("PRAGMA table_info(shipsite_sessions)").all();
    const cols = (info.results || []).map((c) => c.name);
    const names = ["id", "token_hash", "user_sub", "user_email", "expires_at"].filter((c) => cols.includes(c));
    const values = { id, token_hash: tokenHash, user_sub: userSub, user_email: userEmail, expires_at: expiresIso };
    const placeholders = names.map((_, i) => `?${i + 1}`).join(", ");
    await env.DB.prepare(`INSERT INTO shipsite_sessions (${names.join(", ")}) VALUES (${placeholders})`)
      .bind(...names.map((n) => values[n])).run();
  } catch { /* session still valid via the legacy sessions table */ }
}

async function readShipsiteSession(request, env) {
  const cookies = parseCookies(request);
  const token = cookies["shipsite_session"] || cookies[SESSION_COOKIE] || "";
  if (!env.DB || !token || !/^[A-Za-z0-9_-]{16,128}$/.test(token)) return null;
  const tokenHash = await sha256(token);
  const row = await env.DB.prepare("SELECT id, user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash = ?1 LIMIT 1")
    .bind(tokenHash).first();
  if (!row) return null;
  const rawExp = row.expires_at;
  let expMs = typeof rawExp === "number" ? rawExp : Date.parse(String(rawExp || ""));
  if (typeof rawExp === "number" && expMs < 1e12) expMs *= 1000;
  if (!Number.isFinite(expMs) || expMs <= Date.now()) return null;
  return row;
}

async function getSession(request, env) {
  if (!env.DB) return null;
  const token = parseCookies(request)[SESSION_COOKIE];
  if (!token) return null;
  const hash = await sha256(token);
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    "SELECT s.user_id, s.expires_at, u.email, u.name, u.picture FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?1 AND s.expires_at > ?2"
  ).bind(hash, now).first();
  return row || null;
}
async function getPlan(env, userId) {
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    "SELECT tier, status, period_end, cancel_at_period_end, provider_customer_id FROM plans WHERE user_id = ?1 AND status = 'active' AND period_end > ?2 ORDER BY period_end DESC LIMIT 1"
  ).bind(userId, now).first();
  return row || null;
}
function stripeKey(env) {
  return env.SHIPSITE_ENVIRONMENT === "production" ? env.PAYMENT_SECRET_KEY : env.PAYMENT_TEST_SECRET_KEY;
}
function stripeMode(key) {
  if (!key) return "setup";
  return /^(sk|rk)_live_/.test(key) ? "live" : "test";
}
function salesOpen(env) {
  return env.PUBLIC_SALES_ALLOWED === "1" && Boolean(stripeKey(env)) && Boolean(env.PAYMENT_PRICE_STUDIO);
}
async function stripeCall(env, path, params) {
  const key = stripeKey(env);
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) body.set(k, String(v));
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `stripe_${res.status}`);
  return data;
}
function validEventVersion(value) {
  return typeof value === "string" && /^ver_[a-zA-Z0-9_.-]{1,124}$/.test(value);
}

async function recordServerEvent(env, name, props) {
  if (!env.DB) return;
  props = { ...props };
  delete props.site_version_id;
  if (validEventVersion(env.SHIPSITE_EVENT_VERSION)) props.site_version_id = env.SHIPSITE_EVENT_VERSION;
  await env.DB.prepare(
    "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?1, ?2, ?3, ?4, ?5, '')"
  ).bind(newId("evs"), name, "/api/pay/webhook", JSON.stringify(props), new Date().toISOString()).run();
}
function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true; // non-browser callers (QA probes) send no Origin
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}
const PLAN_CATALOG = [
  {
    id: "free",
    name: "Free",
    price_usd: 0,
    period: null,
    images_per_job: 1,
    images_per_month: null,
    batch_max: 1,
    export: "full-resolution PNG, no watermark",
    processing: "on your device",
  },
  {
    id: "studio",
    name: "Studio",
    price_usd: 5,
    period: "month",
    images_per_job: 20,
    images_per_month: 500,
    batch_max: 20,
    export: "full-resolution PNG, no watermark",
    processing: "batch queue, up to 20 photos per job",
    available: false,
  },
];

async function authConfig(request, env) {
  const configured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  if (wantsHtml(request)) {
    return humanPage(request, env, {
      status: configured ? 200 : 503,
      title: configured ? "Google sign-in" : "Accounts are not open yet",
      message: configured
        ? "Sign-in is available from the header once the site enables accounts."
        : "Photo to Watercolor is free to use without an account. Sign-in will appear here when Studio opens.",
      links: [{ href: "/pricing/", label: "See plans" }],
    });
  }
  return json({ available: configured, configured, providers: configured ? ["google"] : [], sign_in_ready: configured });
}

async function authStart(request, env) {
  const url = new URL(request.url);
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    // No provider is configured: never a dead link. Browsers are redirected
    // back to the site, fetch clients get a 409.
    if (wantsHtml(request)) {
      return new Response(null, {
        status: 302,
        headers: { Location: "/?signin=unavailable", "Cache-Control": "no-store" },
      });
    }
    return json({ error: "sign_in_unavailable", available: false }, 409);
  }
  if (!(await rateLimit(env, `auth:${visitorKey(request)}`, 20, 600))) return json({ error: "rate_limited" }, 429);
  // Each start gets its own state and its own browser proof; the state row
  // stores the proof hash, never a value derived from the state itself.
  const state = randomHex(16);
  const proof = randomHex(16);
  const next = safeNext(url.searchParams.get("next") || url.searchParams.get("returnTo"));
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare(
    "INSERT INTO oauth_states (state_hash, browser_hash, nonce, next_path, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)"
  ).bind(await sha256(state), await sha256(proof), randomHex(8), next, now + 600).run();
  await env.DB.prepare("DELETE FROM oauth_states WHERE expires_at < ?1").bind(now).run();
  const redirectUri = `${siteOrigin(request, env)}/api/auth/google/callback`;
  const google = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  google.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  google.searchParams.set("redirect_uri", redirectUri);
  google.searchParams.set("response_type", "code");
  google.searchParams.set("scope", "openid email profile");
  google.searchParams.set("state", state);
  google.searchParams.set("prompt", "select_account");
  return new Response(null, {
    status: 302,
    headers: {
      Location: google.toString(),
      "Set-Cookie": cookie(OAUTH_COOKIE, JSON.stringify([...readPendingOAuth(parseCookies(request)), { s: state, p: proof, t: now }].slice(-6)), 600),
      "Cache-Control": "no-store",
    },
  });
}

async function authCallback(request, env) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");
  const cookies = parseCookies(request);
  const fail = (why) => humanPage(request, env, { status: 400, title: "Sign-in did not complete", message: why, links: [{ href: "/", label: "Try the editor" }] });
  if (oauthError) return fail("Google did not approve the sign-in. Start again from the header.");
  if (!code || !state) return fail("The sign-in request expired or came from a different browser. Start again from the header.");
  // This attempt's own proof must be in this browser's cookie, so a stolen
  // state from a link cannot complete in another browser.
  const entry = readPendingOAuth(cookies).find((pending) => pending.s === state);
  if (!entry) return fail("The sign-in request expired or came from a different browser. Start again from the header.");
  // Consume the state atomically (one DELETE ... RETURNING, expiry inside the
  // same statement) before any exchange: a repeated callback finds no row and
  // a code is exchanged at most once.
  const row = await env.DB.prepare(
    "DELETE FROM oauth_states WHERE state_hash = ?1 AND expires_at > ?2 RETURNING next_path, browser_hash"
  ).bind(await sha256(state), Math.floor(Date.now() / 1000)).first();
  if (!row) return fail("The sign-in request expired or was already used. Start again from the header.");
  if (row.browser_hash !== (await sha256(entry.p))) return fail("The sign-in request expired or came from a different browser. Start again from the header.");
  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${siteOrigin(request, env)}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    const tokens = await tokenRes.json();
    if (!tokenRes.ok || !tokens.id_token) return fail("Google did not return a sign-in token. Try again.");
    const infoRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokens.id_token)}`);
    const info = await infoRes.json();
    if (!infoRes.ok || info.aud !== env.GOOGLE_CLIENT_ID || !info.sub) return fail("Google's sign-in token could not be verified.");
    const now = Math.floor(Date.now() / 1000);
    const userId = `usr_${await sha256(`google:${info.sub}`)}`.slice(0, 20);
    await env.DB.prepare(
      "INSERT INTO users (id, google_sub, email, name, picture, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(google_sub) DO UPDATE SET email = ?3, name = ?4, picture = ?5"
    ).bind(userId, info.sub, info.email || "", info.name || "", info.picture || "", new Date().toISOString()).run();
    const token = randomHex(24);
    const tokenHash = await sha256(token);
    const expiresIso = new Date((now + 30 * 86400) * 1000).toISOString();
    await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?1, ?2, ?3, ?4)")
      .bind(tokenHash, userId, now + 30 * 86400, new Date().toISOString()).run();
    // Same session in the unified shipsite_sessions table (the auth module's
    // shape), so /api/auth/me and /api/auth/logout answer from one table
    // whether the broker or this direct flow created the session.
    await insertShipsiteSessionRow(env, {
      id: userId,
      tokenHash,
      userSub: info.sub,
      userEmail: info.email || "",
      expiresIso,
    });
    const successHeaders = new Headers({ Location: safeNext(row.next_path), "Cache-Control": "no-store" });
    successHeaders.append("Set-Cookie", cookie(SESSION_COOKIE, token, 30 * 86400));
    successHeaders.append("Set-Cookie", cookie("shipsite_session", token, 30 * 86400));
    return new Response(null, { status: 302, headers: successHeaders });
  } catch {
    return fail("Google could not be reached. Try again in a moment.");
  }
}

async function authMe(request, env) {
  if (!env.DB) return json({ signedIn: false }, 401);
  // Unified shipsite_sessions first (written by the broker or the direct flow)
  const srow = await readShipsiteSession(request, env).catch(() => null);
  if (srow) {
    let name = null, picture = null;
    try {
      const identity = await env.DB.prepare("SELECT name, picture FROM shipsite_auth_identities WHERE user_sub = ?1 LIMIT 1").bind(srow.user_sub).first();
      if (identity) { name = identity.name || null; picture = identity.picture || null; }
    } catch { /* optional table */ }
    if (!name) {
      try {
        const u = await env.DB.prepare("SELECT name, picture FROM users WHERE google_sub = ?1 LIMIT 1").bind(srow.user_sub).first();
        if (u) { name = u.name || null; picture = u.picture || null; }
      } catch { /* legacy users table optional */ }
    }
    let plan = "free", subscription = false;
    try {
      let uid = typeof srow.id === "string" && srow.id.startsWith("usr_") ? srow.id : null;
      if (!uid && srow.user_sub) {
        const u = await env.DB.prepare("SELECT id FROM users WHERE google_sub = ?1 LIMIT 1").bind(srow.user_sub).first();
        uid = u ? u.id : null;
      }
      if (uid) {
        const p = await getPlan(env, uid);
        if (p && p.tier) { plan = p.tier; subscription = true; }
      }
      if (plan === "free") {
        const ent = await env.DB.prepare("SELECT tier FROM shipsite_plans WHERE client_ref = ?1 AND status = 'active' ORDER BY current_period_end DESC LIMIT 1")
          .bind(srow.id).first();
        if (ent && ent.tier) { plan = String(ent.tier); subscription = true; }
      }
    } catch { /* plan tables optional */ }
    return json({ signedIn: true, user: { email: srow.user_email, name, picture }, plan, subscription });
  }
  // Legacy direct-login session (ss_session in the sessions table)
  const session = await getSession(request, env);
  if (!session) return json({ signedIn: false }, 401);
  const plan = await getPlan(env, session.user_id);
  return json({
    signedIn: true,
    user: { email: session.email, name: session.name, picture: session.picture },
    plan: plan ? plan.tier : "free",
    subscription: Boolean(plan),
  });
}

async function authLogout(request, env) {
  const cookies = parseCookies(request);
  const token = cookies["shipsite_session"] || cookies[SESSION_COOKIE] || "";
  if (token && env.DB) {
    const tokenHash = await sha256(token);
    try { await env.DB.prepare("DELETE FROM shipsite_sessions WHERE token_hash = ?1").bind(tokenHash).run(); } catch { /* optional table */ }
    try { await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?1").bind(tokenHash).run(); } catch { /* legacy table */ }
  }
  const isFetch = (request.headers.get("x-requested-with") || "").toLowerCase() === "fetch"
    || (request.headers.get("Accept") || "").includes("application/json");
  const headers = new Headers({ "Cache-Control": "no-store" });
  headers.append("Set-Cookie", cookie("shipsite_session", "", 0));
  headers.append("Set-Cookie", cookie("shipsite_session_hint", "", 0));
  headers.append("Set-Cookie", cookie(SESSION_COOKIE, "", 0));
  if (isFetch) {
    headers.set("Content-Type", "application/json; charset=utf-8");
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
  }
  headers.set("Location", siteOrigin(request, env) + "/");
  return new Response(null, { status: 303, headers });
}

async function payCheckout(request, env) {
  const url = new URL(request.url);
  const tier = url.searchParams.get("plan") || "studio";
  if (tier !== "studio") return json({ error: "unknown_plan" }, 400);
  if (!salesOpen(env)) {
    return unavailable(request, env, "payments_unavailable", "Studio is not open for purchase yet",
      "Studio ($5/month, 500 photos, batches of 20) is planned but checkout is not connected. The free editor does everything on this page, at full resolution, without an account.",
      [{ href: "/pricing/", label: "Read about Studio" }]);
  }
  if (!(await rateLimit(env, `checkout:${visitorKey(request)}`, 10, 600))) return json({ error: "rate_limited" }, 429);
  const session = await getSession(request, env);
  if (!session) {
    return new Response(null, { status: 302, headers: { Location: `/api/auth/google/start?next=${encodeURIComponent("/api/pay/checkout?plan=studio")}`, "Cache-Control": "no-store" } });
  }
  try {
    const origin = siteOrigin(request, env);
    const spec = TIER_CONTRACT.studio;
    // A unique merchant reference saved before the redirect. The checkout session and the
    // subscription (or the PaymentIntent of a one-time pack) carry it, so every later
    // notification joins back to this exact order instead of to a guess.
    const orderId = `ord_${randomHex(12)}`;
    await env.DB.prepare(
      "INSERT INTO orders (id, user_id, provider, provider_order_id, tier, amount_usd, currency, status, created_at) VALUES (?1, ?2, 'stripe', ?3, ?4, ?5, ?6, 'pending', ?7)"
    ).bind(orderId, session.user_id, orderId, "studio", spec.amountUsd, spec.currency, new Date().toISOString()).run();
    const params = {
      mode: spec.mode,
      "line_items[0][price]": env.PAYMENT_PRICE_STUDIO,
      "line_items[0][quantity]": 1,
      client_reference_id: session.user_id,
      customer_email: session.email,
      success_url: `${origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/api/pay/return?cancelled=1`,
      "metadata[shipsite_project_id]": env.SHIPSITE_PROJECT_ID,
      "metadata[shipsite_tier_id]": "studio",
      "metadata[shipsite_order_id]": orderId,
      "metadata[shipsite_user_id]": session.user_id,
      "subscription_data[metadata][shipsite_project_id]": env.SHIPSITE_PROJECT_ID,
      "subscription_data[metadata][shipsite_tier_id]": "studio",
      "subscription_data[metadata][shipsite_order_id]": orderId,
    };
    // Stripe refuses payment_intent_data in subscription mode, so only a one-time pack sends it.
    if (spec.mode === "payment") {
      params["payment_intent_data[metadata][shipsite_project_id]"] = env.SHIPSITE_PROJECT_ID;
      params["payment_intent_data[metadata][shipsite_tier_id]"] = "studio";
      params["payment_intent_data[metadata][shipsite_order_id]"] = orderId;
    }
    const checkout = await stripeCall(env, "checkout/sessions", params);
    await recordServerEvent(env, "checkout_started", { provider: "stripe", order_id: checkout.id, plan: "studio", test: stripeMode(stripeKey(env)) === "test" });
    return new Response(null, { status: 303, headers: { Location: checkout.url, "Cache-Control": "no-store" } });
  } catch (err) {
    return unavailable(request, env, "payment_provider_error", "Checkout could not start", "The payment provider did not answer. Try again in a moment; the free editor keeps working.", [{ href: "/pricing/", label: "See plans" }]);
  }
}

async function grantPlan(env, { userId, customerId, subscriptionId, periodStart, periodEnd, tier, test }) {
  const now = new Date().toISOString();
  await env.DB.prepare(
    "INSERT INTO plans (id, user_id, tier, status, provider, provider_customer_id, provider_subscription_id, period_start, period_end, cancel_at_period_end, updated_at) VALUES (?1, ?2, ?3, 'active', 'stripe', ?4, ?5, ?6, ?7, 0, ?8) ON CONFLICT(id) DO UPDATE SET status = 'active', period_start = ?6, period_end = ?7, updated_at = ?8"
  ).bind(`plan_${userId}`, userId, tier, customerId || "", subscriptionId || "", periodStart, periodEnd, now).run();
}

async function payReturn(request, env) {
  const url = new URL(request.url);
  if (url.searchParams.get("cancelled") === "1") {
    return new Response(null, { status: 302, headers: { Location: "/?checkout=cancelled#editor", "Cache-Control": "no-store" } });
  }
  const sessionId = url.searchParams.get("session_id");
  const key = stripeKey(env);
  if (!key || !sessionId) {
    return unavailable(request, env, "payment_not_connected", "No payment to confirm",
      "Checkout is not connected on this site yet. If you were trying to buy Studio, it is not on sale; the free editor needs no account.",
      [{ href: "/pricing/", label: "See plans" }]);
  }
  try {
    const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, { headers: { Authorization: `Bearer ${key}` } });
    const checkout = await res.json();
    if (!res.ok) throw new Error("stripe_error");
    if (checkout.payment_status === "paid" && checkout.client_reference_id) {
      // Fulfil through the same idempotent, contract-checked grant the webhook and the relay use.
      // The session was retrieved server-side with the secret key above; the redirect itself grants nothing.
      const tier = checkout.metadata?.shipsite_tier_id || "studio";
      const ok = checkout.metadata?.shipsite_project_id === env.SHIPSITE_PROJECT_ID
        && priceMatches(checkout, tier)
        && await fulfillOnce(env, { userId: checkout.client_reference_id, providerOrderId: checkout.id, orderId: checkout.metadata?.shipsite_order_id, tier, amountUsd: (checkout.amount_total || 0) / 100, currency: checkout.currency, customerId: checkout.customer, subscriptionId: checkout.subscription, livemode: Boolean(checkout.livemode) });
      return new Response(null, { status: 302, headers: { Location: ok ? "/?checkout=success#editor" : "/?checkout=pending#editor", "Cache-Control": "no-store" } });
    }
    return new Response(null, { status: 302, headers: { Location: "/?checkout=pending#editor", "Cache-Control": "no-store" } });
  } catch {
    return unavailable(request, env, "payment_provider_error", "Payment could not be confirmed", "The payment provider did not answer. No plan was changed; try again from the pricing page.", [{ href: "/pricing/", label: "See plans" }]);
  }
}

async function verifyStripeSignature(raw, header, secret) {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=").map((s) => s.trim())));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${raw}`));
  const expected = hex(new Uint8Array(sig));
  const given = (parts.v1 || "").toLowerCase();
  if (expected.length !== given.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

// Approved pricing contract (the plan's pricing, USD): tier -> mode, amount, currency.
// Any order whose amount, currency or tier does not match this is never granted.
const TIER_CONTRACT = { studio: { mode: "subscription", amountUsd: 5, currency: "usd" } };
const RELAY_HOST = "phototowatercolor.com";

function priceMatches(obj, tier) {
  const spec = TIER_CONTRACT[tier];
  if (!spec) return false;
  if (String(obj.currency || "").toLowerCase() !== spec.currency) return false;
  const amount = (typeof obj.amount_total === "number" ? obj.amount_total : 0) / 100;
  return Math.abs(amount - spec.amountUsd) <= 0.005;
}

async function markSeen(env, eventId, type) {
  const seen = await env.DB.prepare("SELECT event_id FROM payment_events WHERE event_id = ?1").bind(eventId).first();
  if (seen) return false;
  await env.DB.prepare("INSERT INTO payment_events (event_id, type, processed_at) VALUES (?1, ?2, ?3)").bind(eventId, type, new Date().toISOString()).run();
  return true;
}

// One atomic, idempotent grant shared by the direct return path, the signed webhook and the relay:
// the same provider order can never grant twice, from whichever path arrives first.
async function fulfillOnce(env, { userId, providerOrderId, orderId, tier, amountUsd, currency, customerId, subscriptionId, periodEnd, livemode }) {
  const existing = await env.DB.prepare("SELECT id FROM orders WHERE provider_order_id = ?1").bind(providerOrderId).first();
  if (existing) return false;
  const now = Math.floor(Date.now() / 1000);
  await grantPlan(env, { userId, customerId, subscriptionId, periodStart: now, periodEnd: periodEnd || now + 31 * 86400, tier });
  // Bind the paid provider order to the merchant reference saved before the redirect, when the
  // event carries it; a path that loses that race finds no pending row and the insert below
  // hits the unique provider order, so one order still grants once.
  let bound = false;
  if (orderId) {
    const res = await env.DB.prepare("UPDATE orders SET provider_order_id = ?1, tier = ?2, amount_usd = ?3, currency = ?4, status = 'paid' WHERE id = ?5 AND user_id = ?6 AND status = 'pending'")
      .bind(providerOrderId, tier, amountUsd, currency || "usd", orderId, userId).run();
    bound = Number(res?.meta?.changes ?? res?.changes ?? 0) === 1;
  }
  if (!bound) {
    await env.DB.prepare("INSERT INTO orders (id, user_id, provider, provider_order_id, tier, amount_usd, currency, status, created_at) VALUES (?1, ?2, 'stripe', ?3, ?4, ?5, ?6, 'paid', ?7)")
      .bind(newId("ord"), userId, providerOrderId, tier, amountUsd, currency || "usd", new Date().toISOString()).run();
  }
  await recordServerEvent(env, "purchase", { provider: "stripe", order_id: providerOrderId, plan: tier, amount_usd: amountUsd, test: !livemode });
  return true;
}

// Event bodies shared by every delivery path (webhook and relay alike).
export async function fulfillStripeEvent(event, env) {
  // Deduplicate by Stripe event id across both entry points (direct webhook and
  // the owner relay): whichever delivers first grants, the retry is a no-op.
  if (!(await markSeen(env, event.id, event.type))) return true;
  const obj = event.data?.object || {};
  const test = !event.livemode;
  if (event.type === "checkout.session.completed" && obj.payment_status === "paid") {
    const userId = obj.client_reference_id || obj.metadata?.shipsite_user_id;
    const tier = obj.metadata?.shipsite_tier_id || "studio";
    if (userId && obj.metadata?.shipsite_project_id === env.SHIPSITE_PROJECT_ID && priceMatches(obj, tier)) {
      await fulfillOnce(env, { userId, providerOrderId: obj.id, orderId: obj.metadata?.shipsite_order_id, tier, amountUsd: (obj.amount_total || 0) / 100, currency: obj.currency, customerId: obj.customer, subscriptionId: obj.subscription, livemode: Boolean(event.livemode) });
    }
  } else if (event.type === "invoice.paid" && obj.subscription) {
    const plan = await env.DB.prepare("SELECT id, user_id FROM plans WHERE provider_subscription_id = ?1").bind(obj.subscription).first();
    if (plan) {
      const end = obj.lines?.data?.[0]?.period?.end || Math.floor(Date.now() / 1000) + 31 * 86400;
      await env.DB.prepare("UPDATE plans SET status = 'active', period_end = ?1, updated_at = ?2 WHERE id = ?3").bind(end, new Date().toISOString(), plan.id).run();
    }
  } else if (event.type === "customer.subscription.updated") {
    await env.DB.prepare("UPDATE plans SET cancel_at_period_end = ?1, status = ?2, updated_at = ?3 WHERE provider_subscription_id = ?4")
      .bind(obj.cancel_at_period_end ? 1 : 0, obj.status === "active" ? "active" : obj.status, new Date().toISOString(), obj.id).run();
  } else if (event.type === "customer.subscription.deleted") {
    await env.DB.prepare("UPDATE plans SET status = 'cancelled', updated_at = ?1 WHERE provider_subscription_id = ?2").bind(new Date().toISOString(), obj.id).run();
    await recordServerEvent(env, "paid_task", { provider: "stripe", order_id: obj.id, state: "revoked", test });
  } else if (event.type === "charge.refunded") {
    // Deduplicate refunds by refund id, not only by event id, so two event ids
    // carrying the same refund never record two refunds.
    const refundId = obj.refunds?.data?.[0]?.id || obj.refund?.id || null;
    if (refundId && !(await markSeen(env, `refund_${refundId}`, "charge.refunded"))) return;
    await env.DB.prepare("UPDATE orders SET status = 'refunded' WHERE provider_order_id = ?1").bind(obj.payment_intent || obj.id).run();
    await recordServerEvent(env, "refund", { provider: "stripe", order_id: obj.payment_intent || obj.id, plan: "studio", amount_usd: (obj.amount_refunded || 0) / 100, test });
  } else if (event.type === "checkout.session.expired") {
    await recordServerEvent(env, "checkout_expired", { provider: "stripe", order_id: obj.id, test });
  } else if (event.type === "invoice.payment_failed") {
    await recordServerEvent(env, "payment_failed", { provider: "stripe", order_id: obj.id, test });
  }
}

async function payWebhook(request, env) {
  // The signature is checked first, always: an unverifiable signature is a 400 refusal,
  // never a 5xx the provider would retry — including when the signing secret is absent.
  const secret = env.STRIPE_WEBHOOK_SECRET;
  const raw = await request.text();
  if (!secret || !(await verifyStripeSignature(raw, request.headers.get("Stripe-Signature"), secret))) {
    return json({ error: "invalid_signature" }, 400);
  }
  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: "invalid_request" }, 400); }
  if (!event?.id || !event?.type) return json({ error: "invalid_request" }, 400);
  try {
    await fulfillStripeEvent(event, env);
  } catch {
    return json({ error: "payment_provider_error" }, 502);
  }
  return json({ received: true });
}

// POST /api/pay/relay — the owner's relay channel, next to the direct webhook.
// Verified with Stripe-Signature over "t.rawBody" using OWNER_RELAY_SECRET (constant-time,
// fresh timestamp); fails closed when the secret is not on the Worker.
async function payRelay(request, env) {
  const secret = env.OWNER_RELAY_SECRET;
  if (!secret) return json({ error: "relay_not_configured" }, 503);
  const raw = await request.text();
  if (!(await verifyStripeSignature(raw, request.headers.get("Stripe-Signature"), secret))) {
    return json({ error: "invalid_signature" }, 400);
  }
  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: "invalid_request" }, 400); }
  if (!event?.type || typeof event.type !== "string") return json({ error: "invalid_request" }, 400);
  if (event.type === "shipsite.relay.probe") {
    // Connectivity probe only: answered from the signature and the identifiers alone,
    // never touching business data.
    const obj = event.data?.object || event;
    if (obj.project !== env.SHIPSITE_PROJECT_ID || String(obj.host || "").toLowerCase() !== RELAY_HOST) {
      return json({ error: "relay_mismatch" }, 403);
    }
    return new Response(null, { status: 204, headers: { "X-Shipsite-Relay-Host": RELAY_HOST, "Cache-Control": "no-store" } });
  }
  // Actual events: live mode only, this project only, and a durable order with a purchaser,
  // a plan and an amount that match the approved contract — else rejected ungranted.
  if (!event.livemode) return json({ error: "not_live_mode" }, 403);
  if (!event.id) return json({ error: "invalid_request" }, 400);
  const obj = event.data?.object || {};
  const meta = obj.metadata || {};
  if (meta.shipsite_project_id !== env.SHIPSITE_PROJECT_ID) return json({ error: "project_mismatch" }, 403);
  if (!obj.id || !(obj.client_reference_id || meta.shipsite_user_id)) return json({ error: "order_mismatch" }, 403);
  const tier = meta.shipsite_tier_id;
  if (!TIER_CONTRACT[tier] || !priceMatches(obj, tier)) return json({ error: "order_mismatch" }, 403);
  try {
    await fulfillStripeEvent(event, env);
  } catch {
    return json({ error: "payment_provider_error" }, 502);
  }
  return json({ received: true });
}

async function payPlan(request, env) {
  const session = await getSession(request, env);
  // The catalogue is public price information; a paid tier is listed as available
  // only while this Worker can actually open checkout for it.
  const plans = PLAN_CATALOG.map((entry) => ({ ...entry, available: entry.id === "free" || salesOpen(env) }));
  if (!session) {
    // A cookie-free visitor sees only the free plan and public limits — no buyer
    // identity, no private grant, and no per-buyer counters.
    return json({
      tier: "free",
      paid: false,
      batch_enabled: false,
      images_per_job: 1,
      period_limit: 0,
      plans,
    });
  }
  const plan = await getPlan(env, session.user_id);
  const tier = plan ? plan.tier : "free";
  const studio = tier === "studio";
  let remaining = 0;
  if (studio && plan) {
    const used = await env.DB.prepare("SELECT COALESCE(SUM(count), 0) AS used FROM batch_usage WHERE user_id = ?1 AND period_end = ?2").bind(session.user_id, plan.period_end).first();
    remaining = Math.max(0, 500 - (used?.used || 0));
  }
  return json({
    tier,
    paid: tier !== "free",
    batch_enabled: studio,
    images_per_job: studio ? 20 : 1,
    period_limit: studio ? 500 : 0,
    remaining: studio ? remaining : 0,
    period_end: studio && plan ? plan.period_end : null,
    cancel_at_period_end: studio && plan ? Boolean(plan.cancel_at_period_end) : false,
    plans,
    user: { email: session.email, name: session.name },
  });
}

async function payPortal(request, env) {
  const session = await getSession(request, env);
  if (!session) {
    return new Response(null, { status: 302, headers: { Location: "/api/auth/google/start?next=%2Fapi%2Fpay%2Fportal", "Cache-Control": "no-store" } });
  }
  const plan = await getPlan(env, session.user_id);
  if (!plan || !plan.provider_customer_id) {
    return new Response(null, { status: 302, headers: { Location: "/pricing/", "Cache-Control": "no-store" } });
  }
  if (!stripeKey(env)) {
    return unavailable(request, env, "payment_not_connected", "Billing is not connected yet", "The payment provider is not connected, so there is no billing portal to open. Contact the owner from the contact page for help with a purchase.", [{ href: "/contact/", label: "Contact" }]);
  }
  try {
    const portal = await stripeCall(env, "billing_portal/sessions", { customer: plan.provider_customer_id, return_url: `${siteOrigin(request, env)}/` });
    return new Response(null, { status: 302, headers: { Location: portal.url, "Cache-Control": "no-store" } });
  } catch {
    return unavailable(request, env, "payment_provider_error", "Billing portal could not open", "The payment provider did not answer. Try again in a moment.", [{ href: "/pricing/", label: "See plans" }]);
  }
}

async function payStatus(request, env) {
  const key = stripeKey(env);
  return json({
    ready: salesOpen(env),
    mode: stripeMode(key),
    keysBound: Boolean(key),
    project: env.SHIPSITE_PROJECT_ID || "",
    products: env.PAYMENT_PRICE_STUDIO ? [env.PAYMENT_PRICE_STUDIO] : [],
  });
}

async function studioBatch(request, env) {
  if (!sameOrigin(request)) return json({ error: "forbidden_origin" }, 403);
  const session = await getSession(request, env);
  if (!session) return json({ error: "sign_in_required" }, 401);
  const plan = await getPlan(env, session.user_id);
  if (!plan || plan.tier !== "studio") return json({ error: "studio_required" }, 403);
  let body;
  try { body = await request.json(); } catch { return json({ error: "invalid_request" }, 400); }
  const requestId = body?.request_id;
  const count = body?.count;
  if (typeof requestId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId)) return json({ error: "invalid_request" }, 400);
  if (!Number.isInteger(count) || count < 1 || count > 20) return json({ error: "invalid_request" }, 400);
  if (!(await rateLimit(env, `batch:${session.user_id}`, 30, 60))) {
    try { await settleTrialTask(env, request, { jobId: requestId, access: "paid", outcome: "error", costMicros: 0 }); } catch {}
    return json({ error: "rate_limited" }, 429);
  }
  const prior = await env.DB.prepare("SELECT count FROM batch_usage WHERE user_id = ?1 AND request_id = ?2").bind(session.user_id, requestId).first();
  if (prior) {
    if (prior.count !== count) {
      try { await settleTrialTask(env, request, { jobId: requestId, access: "paid", outcome: "error", costMicros: 0 }); } catch {}
      return json({ error: "idempotency_conflict" }, 409);
    }
  } else {
    const used = await env.DB.prepare("SELECT COALESCE(SUM(count), 0) AS used FROM batch_usage WHERE user_id = ?1 AND period_end = ?2").bind(session.user_id, plan.period_end).first();
    if ((used?.used || 0) + count > 500) {
      try { await settleTrialTask(env, request, { jobId: requestId, access: "paid", outcome: "error", costMicros: 0 }); } catch {}
      return json({ error: "quota_exceeded" }, 409);
    }
    await env.DB.prepare("INSERT INTO batch_usage (id, user_id, request_id, count, period_end, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
      .bind(newId("bat"), session.user_id, requestId, count, plan.period_end, new Date().toISOString()).run();
  }
  const used = await env.DB.prepare("SELECT COALESCE(SUM(count), 0) AS used FROM batch_usage WHERE user_id = ?1 AND period_end = ?2").bind(session.user_id, plan.period_end).first();
  // Server-only production measurement: one trial_task row per logical job,
  // keyed on the client's stable idempotent request_id so a replay inserts
  // nothing. access is "paid" because the server reserved the Studio
  // entitlement; outcome stays null (the painting itself is device work, the
  // server has no delivery evidence); no provider calls or retries happened,
  // so the actual cost is 0; the site enforces no free-server allowance and
  // measurement was not continuous since launch, so those stay null.
  try {
    await settleTrialTask(env, request, { jobId: requestId, access: "paid", outcome: null, costMicros: 0 });
  } catch { /* measurement never breaks the job */ }
  return json({ request_id: requestId, accepted: count, remaining: Math.max(0, 500 - (used?.used || 0)), period_end: plan.period_end });
}

async function siteContact(request, env) {
  if (!sameOrigin(request)) return json({ error: "forbidden_origin" }, 403);
  const raw = await request.text();
  if (raw.length > 20000) return json({ error: "payload_too_large" }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: "invalid_request" }, 400); }
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 100) : "";
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) return json({ error: "invalid_request" }, 400);
  if (message.length < 1 || message.length > 4000) return json({ error: "invalid_request" }, 400);
  if (!env.DB) return json({ error: "message_not_saved" }, 500);
  const visitor = visitorKey(request);
  if (!(await rateLimit(env, `contact10:${visitor}`, 5, 600)) || !(await rateLimit(env, `contactday:${visitor}`, 20, 86400))) {
    return json({ error: "rate_limited" }, 429);
  }
  const dedupeKey = `contactdedupe:${await sha256(`${visitor}|${email.toLowerCase()}|${message}`)}`;
  if (!(await rateLimit(env, dedupeKey, 1, 300))) return json({ ok: true });
  const path = safeNext(typeof body?.path === "string" ? body.path : "/contact/", "/contact/");
  try {
    await env.DB.prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?1, ?2, ?3, ?4)")
      .bind(newId("msg"), path, JSON.stringify({ name, email, message }), new Date().toISOString()).run();
  } catch {
    return json({ error: "message_not_saved" }, 500);
  }
  if (wantsHtml(request)) {
    return humanPage(request, env, { status: 200, title: "Message sent", message: "Thank you — your message reached the owner's inbox. Replies go to the email address you gave.", links: [{ href: "/", label: "Back to the editor" }] });
  }
  return json({ ok: true });
}

async function siteEvents(request, env) {
  if (request.headers.get("Sec-GPC") === "1" || request.headers.get("DNT") === "1") return json({ ok: true });
  let body;
  try { body = await request.json(); } catch { return json({ error: "invalid_request" }, 400); }
  const name = typeof body?.name === "string" ? body.name : "";
  if (!/^[a-z][a-z0-9_]{1,39}$/.test(name)) return json({ error: "invalid_request" }, 400);
  if (SERVER_ONLY_EVENTS.has(name)) return json({ error: "server_only_event" }, 400);
  if (!env.DB) return json({ ok: true });
  const visitor = visitorKey(request);
  if (!(await rateLimit(env, `events:${visitor}`, 240, 60))) return json({ error: "rate_limited" }, 429);
  const path = safeNext(typeof body?.path === "string" ? body.path : "/", "/");
  const props = {};
  const probe = request.headers.get("x-shipsite-probe") === "1" || request.headers.get("x-shipsite-qa-visit");
  if (body?.props && typeof body.props === "object") {
    for (const [k, v] of Object.entries(body.props)) {
      if (k === "site_version_id") {
        if (validEventVersion(v)) props.site_version_id = v;
        continue;
      }
      if (k === "entrance") {
        if (name === "page_view" && v === true) props.entrance = true;
        continue;
      }
      if (["attempt_id", "sid", "checkout_id", "session_id", "order_id", "checkout", "email"].includes(k)) continue;
      if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") props[k] = typeof v === "string" ? v.slice(0, 120) : v;
    }
  }
  if (probe) props.probe = 1;
  // Aggregate mode: this site sets no consent cookie, so no visit identifier is retained.
  await env.DB.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?1, ?2, ?3, ?4, ?5, '')")
    .bind(newId("evt"), name, path, JSON.stringify(props), new Date().toISOString()).run();
  return json({ ok: true });
}

export async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();
  try {
    if (path === "/api/auth/config" && method === "GET") return await authConfig(request, env);
    if (path === "/api/auth/google/start" && method === "GET") return await authStart(request, env);
    if (path === "/api/auth/google/callback" && method === "GET") return await authCallback(request, env);
    if (path === "/api/auth/me" && method === "GET") return await authMe(request, env);
    if (path === "/api/auth/logout" && (method === "POST" || method === "GET")) return await authLogout(request, env);
    if (path === "/api/pay/checkout" && method === "GET") return await payCheckout(request, env);
    if (path === "/api/pay/return" && method === "GET") return await payReturn(request, env);
    if (path === "/api/pay/webhook" && method === "POST") return await payWebhook(request, env);
    if (path === "/api/pay/relay" && method === "POST") return await payRelay(request, env);
    if (path === "/api/pay/plan" && method === "GET") return await payPlan(request, env);
    if (path === "/api/pay/portal" && method === "GET") return await payPortal(request, env);
    if (path === "/api/pay/status" && method === "GET") return await payStatus(request, env);
    if (path === "/api/studio/batch" && method === "POST") return await studioBatch(request, env);
    if (path === "/api/_site/contact" && method === "POST") return await siteContact(request, env);
    if (path === "/api/_site/events" && method === "POST") return await siteEvents(request, env);
    if (wantsHtml(request)) {
      return humanPage(request, env, { status: 404, title: "That address does not exist", message: "This site has no page or service at that address.", links: [] });
    }
    return json({ error: "not_found" }, 404);
  } catch (err) {
    if (wantsHtml(request)) {
      return humanPage(request, env, { status: 500, title: "Something went wrong", message: "The site could not complete that request. Try again in a moment.", links: [] });
    }
    return json({ error: "internal_error" }, 500);
  }
}
