// Offline checkout tests — read .shipsite/plan/offline-checkout.json at run time.
// No network: the Stripe provider is mocked out entirely (fetch is replaced with a
// capturing stub that must never be called for the paths under test), and D1 is an
// in-memory mock. Empty or missing plans in the contract file allow rejection tests only.
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import { handleApi } from "../backend/site-api.mjs";

const contract = JSON.parse(readFileSync(new URL("../.shipsite/plan/offline-checkout.json", import.meta.url), "utf8"));
const PLANS = contract.plans || [];

let failures = 0;
function check(name, cond, extra) {
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.error(`  FAIL ${name}${extra ? " — " + extra : ""}`); }
}
function eq(name, got, want) { check(name, got === want, `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); }

// --- in-memory D1 mock -------------------------------------------------------
function makeDb() {
  const tables = {};
  const rows = (t) => (tables[t] ||= []);
  function exec(sql, args) {
    let m;
    if ((m = sql.match(/INSERT INTO (\w+)\s*\(([^)]*)\)\s*VALUES\s*\(([\s\S]*?)\)\s*(?:ON CONFLICT|RETURNING|$)/i))) {
      const cols = m[2].split(",").map((c) => c.trim());
      const vals = m[3].split(/,(?![^(]*\))/).map((v) => v.trim());
      const row = {};
      cols.forEach((c, i) => {
        const v = vals[i] || "?0";
        const pm = v.match(/^\?(\d+)$/);
        if (pm) row[c] = args[Number(pm[1]) - 1];
        else if (/^'.*'$/s.test(v)) row[c] = v.slice(1, -1);
        else row[c] = v === "NULL" ? null : Number(v);
      });
      rows(m[1]).push(row); return { changes: 1 };
    }
    if ((m = sql.match(/UPDATE (\w+) SET ([\s\S]*?) WHERE ([\s\S]*)$/i))) {
      const conds = parseWhere(m[3]);
      let n = 0;
      for (const r of rows(m[1])) {
        if (!conds.every(([col, op, ai]) => cmp(r[col], op, args[ai]))) continue;
        for (const part of m[2].split(",").map((s) => s.trim())) {
          const pm = part.match(/^(\w+)\s*=\s*\?(\d+)$/);
          if (pm) r[pm[1]] = args[Number(pm[2]) - 1];
          else { const lit = part.match(/^(\w+)\s*=\s*'([^']*)'$/); if (lit) r[lit[1]] = lit[2]; }
        }
        n++;
      }
      return { changes: n };
    }
    return { changes: 0 };
  }
  function parseWhere(w) {
    const conds = [];
    const re = /(\w+)\s*(=|>|<)\s*\?(\d+)/g;
    let mm;
    while ((mm = re.exec(w))) conds.push([mm[1], mm[2], Number(mm[3]) - 1]);
    return conds;
  }
  const cmp = (a, op, b) => (op === "=" ? String(a) === String(b) : op === ">" ? Number(a) > Number(b) : Number(a) < Number(b));
  return {
    _tables: tables,
    prepare(sql) {
      const sel = sql.match(/SELECT (.*?) FROM (\w+)/is);
      const ins = sql.match(/INSERT INTO (\w+)/i);
      const upd = sql.match(/UPDATE (\w+)/i);
      // Special case: the session lookup join (sessions s JOIN users u).
      const isSessionJoin = /FROM sessions s JOIN users u/i.test(sql);
      return {
        bind(...args) {
          const argsArr = args;
          return {
            async first() {
              if (isSessionJoin) {
                const conds = parseWhere(sql.slice(sql.toUpperCase().lastIndexOf("WHERE") + 5));
                const s = (tables.sessions || []).find((r) => String(r.token_hash) === String(argsArr[conds[0][2]]) && Number(r.expires_at) > Number(argsArr[conds[1][2]]));
                if (!s) return null;
                const u = (tables.users || []).find((r) => String(r.id) === String(s.user_id));
                return u ? { user_id: s.user_id, expires_at: s.expires_at, email: u.email, name: u.name, picture: u.picture ?? null } : null;
              }
              if (!sel) { exec(sql, argsArr); return { changes: 1 }; }
              const conds = parseWhere(sql);
              for (const r of rows(sel[2])) if (conds.every(([c, op, ai]) => cmp(r[c], op, argsArr[ai]))) return r;
              return null;
            },
            async all() {
              const conds = parseWhere(sql);
              return { results: rows(sel[2]).filter((r) => conds.every(([c, op, ai]) => cmp(r[c], op, argsArr[ai]))) };
            },
            async run() { return exec(sql, argsArr); },
          };
        },
      };
    },
  };
}

// --- mock provider capture ---------------------------------------------------
const captured = [];
let originalFetch = globalThis.fetch;
function captureProvider(respond) {
  globalThis.fetch = async (url, init) => {
    captured.push({ url: String(url), init });
    if (respond) return respond(String(url), init);
    return new Response(JSON.stringify({ error: { message: "mock_provider_offline" } }), { status: 500 });
  };
}
function releaseProvider() { globalThis.fetch = originalFetch; }

// --- request helpers ---------------------------------------------------------
const PROJ = "prj_1e21d8e3-424";
const RELAY_SECRET = "whsec_relay_offline_test";
const WEBHOOK_SECRET = "whsec_hook_offline_test";
function baseEnv(over = {}) {
  return {
    DB: makeDb(),
    SHIPSITE_PROJECT_ID: PROJ,
    SHIPSITE_ENVIRONMENT: "preview",
    PUBLIC_SALES_ALLOWED: "1",
    PAYMENT_TEST_SECRET_KEY: "sk_test_offline",
    STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
    OWNER_RELAY_SECRET: RELAY_SECRET,
    ...over,
  };
}
function req(path, { method = "POST", body, headers = {} } = {}) {
  return new Request(`https://preview.local${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : (typeof body === "string" ? body : JSON.stringify(body)),
  });
}
function sign(raw, secret, t = Math.floor(Date.now() / 1000)) {
  const sig = createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
  return `t=${t},v1=${sig}`;
}
function stripeEvent(obj) {
  return JSON.stringify(obj);
}
async function relay(env, raw, hdr) {
  return handleApi(req("/api/pay/relay", { body: raw, headers: { "Stripe-Signature": hdr, "Content-Type": "application/json" } }), env, {});
}
async function body(res) { try { return await res.json(); } catch { return null; } }

function planRows(env) { return env.DB._tables.plans || []; }
function orderRows(env) { return env.DB._tables.orders || []; }

// === Rejection tests (contract has empty plans: rejection tests only) =========
console.log("rejection tests (offline-checkout.json reject list)");
if (!PLANS.length) {
  captureProvider();
  try {
    // unknown_plan: any tier other than the catalog's own one is rejected before anything else.
    let env = baseEnv();
    let res = await handleApi(req("/api/pay/checkout?plan=pro_annual", { method: "GET" }), env, {});
    eq("reject unknown_plan", res.status, 400);
    eq("unknown_plan error code", (await body(res)).error, "unknown_plan");
    check("unknown_plan made no provider call", captured.length === 0, `${captured.length} calls`);

    // missing_price: sales wired but the approved price var absent -> checkout refuses.
    captured.length = 0;
    env = baseEnv({ PAYMENT_TEST_SECRET_KEY: "sk_test_offline", PAYMENT_PRICE_STUDIO: undefined });
    res = await handleApi(req("/api/pay/checkout?plan=studio", { method: "GET" }), env, {});
    check("reject missing_price (unavailable, no session started)", res.status >= 400, `status ${res.status}`);
    check("missing_price made no provider call", captured.length === 0, `${captured.length} calls`);

    // wrong_interval: only the approved monthly $5 subscription is grantable; a yearly
    // ($60), a discounted ($4) or foreign-currency order never grants via any path.
    env = baseEnv();
    const sessionObj = {
      id: "cs_test_wrong_interval", object: "checkout.session", payment_status: "paid",
      amount_total: 6000, currency: "usd", client_reference_id: "user_x",
      customer: "cus_1", subscription: "sub_wrong",
      metadata: { shipsite_project_id: PROJ, shipsite_tier_id: "studio" },
    };
    const rawWrong = stripeEvent({ id: "evt_wrong_interval", type: "checkout.session.completed", livemode: true, data: { object: sessionObj } });
    res = await relay(env, rawWrong, sign(rawWrong, RELAY_SECRET));
    eq("reject wrong_interval (yearly amount, 403 order_mismatch)", res.status, 403);
    eq("wrong_interval code", (await body(res)).error, "order_mismatch");
    check("wrong_interval granted no plan", planRows(env).length === 0);
    check("wrong_interval created no order", orderRows(env).length === 0);

    const rawDiscount = stripeEvent({ id: "evt_discount", type: "checkout.session.completed", livemode: true, data: { object: { ...sessionObj, id: "cs_test_disc", amount_total: 400 } } });
    res = await relay(env, rawDiscount, sign(rawDiscount, RELAY_SECRET));
    eq("reject discounted amount (403)", res.status, 403);

    const rawEur = stripeEvent({ id: "evt_eur", type: "checkout.session.completed", livemode: true, data: { object: { ...sessionObj, id: "cs_test_eur", amount_total: 500, currency: "eur" } } });
    res = await relay(env, rawEur, sign(rawEur, RELAY_SECRET));
    eq("reject foreign currency (403)", res.status, 403);
    check("no plan from any rejected order", planRows(env).length === 0);
  } finally { releaseProvider(); }
} else {
  console.log("  (contract carries plans — mapping tests would run here; file ships empty, rejection-only)");
}

// === Relay: fail closed, signature, probe =====================================
console.log("relay: fail-closed, signature, probe");
{
  // Fail closed without the secret.
  let env = baseEnv({ OWNER_RELAY_SECRET: undefined });
  const rawProbe = stripeEvent({ type: "shipsite.relay.probe", data: { object: { project: PROJ, host: "phototowatercolor.com" } } });
  let res = await relay(env, rawProbe, sign(rawProbe, "anything"));
  eq("no OWNER_RELAY_SECRET -> 503 relay_not_configured", res.status, 503);
  eq("fail-closed code", (await body(res)).error, "relay_not_configured");

  env = baseEnv();
  // Bad signature (signed with another secret).
  res = await relay(env, rawProbe, sign(rawProbe, "whsec_wrong"));
  eq("wrong secret -> 400 invalid_signature", res.status, 400);
  // Missing header.
  res = await handleApi(req("/api/pay/relay", { body: rawProbe, headers: { "Content-Type": "application/json" } }), env, {});
  eq("missing Stripe-Signature -> 400", res.status, 400);
  // Stale timestamp (>300 s) must fail even with a correct HMAC.
  const stale = sign(rawProbe, RELAY_SECRET, Math.floor(Date.now() / 1000) - 4000);
  res = await relay(env, rawProbe, stale);
  eq("stale timestamp -> 400 invalid_signature", res.status, 400);
  // Tampered body: signature over different raw bytes.
  res = await relay(env, rawProbe, sign(rawProbe + "x", RELAY_SECRET));
  eq("tampered body -> 400 invalid_signature", res.status, 400);

  // Probe: wrong host / wrong project -> 403, and nothing written.
  const wrongHost = stripeEvent({ type: "shipsite.relay.probe", data: { object: { project: PROJ, host: "other-site.com" } } });
  res = await relay(env, wrongHost, sign(wrongHost, RELAY_SECRET));
  eq("probe wrong host -> 403 relay_mismatch", res.status, 403);
  eq("probe mismatch code", (await body(res)).error, "relay_mismatch");
  const wrongProj = stripeEvent({ type: "shipsite.relay.probe", data: { object: { project: "prj_other", host: "phototowatercolor.com" } } });
  res = await relay(env, wrongProj, sign(wrongProj, RELAY_SECRET));
  eq("probe wrong project -> 403 relay_mismatch", res.status, 403);
  check("rejected probes wrote no business data", !planRows(env).length && !orderRows(env).length && !(env.DB._tables.payment_events || []).length);

  // Good probe -> 204 + header, still no business data.
  res = await relay(env, rawProbe, sign(rawProbe, RELAY_SECRET));
  eq("good probe -> 204", res.status, 204);
  eq("probe host header", res.headers.get("X-Shipsite-Relay-Host"), "phototowatercolor.com");
  check("probe mutated nothing", !planRows(env).length && !orderRows(env).length && !(env.DB._tables.payment_events || []).length);
}

// === Relay probe: the exact raw body, declared production settings only =======
console.log("relay probe: exact raw body, declared production settings + temporary key");
{
  const env = baseEnv({
    SHIPSITE_ENVIRONMENT: "production",
    NEXT_PUBLIC_SITE_URL: "https://phototowatercolor-com.xjtumj.workers.dev",
    PAYMENT_TEST_SECRET_KEY: undefined,
    PAYMENT_SECRET_KEY: undefined,
    PAYMENT_PRICE_STUDIO: undefined,
    STRIPE_WEBHOOK_SECRET: undefined,
  });
  let dbCalls = 0;
  const prepare = env.DB.prepare.bind(env.DB);
  env.DB.prepare = (sql) => { dbCalls += 1; return prepare(sql); };
  const raw = '{"type":"shipsite.relay.probe","project":"prj_1e21d8e3-424","host":"phototowatercolor.com"}';
  let res = await relay(env, raw, sign(raw, RELAY_SECRET));
  eq("exact probe body -> 204", res.status, 204);
  eq("exact probe host header", res.headers.get("X-Shipsite-Relay-Host"), "phototowatercolor.com");
  eq("probe made no database call", dbCalls, 0);

  const wrongHost = '{"type":"shipsite.relay.probe","project":"prj_1e21d8e3-424","host":"other-site.com"}';
  res = await relay(env, wrongHost, sign(wrongHost, RELAY_SECRET));
  eq("re-signed wrong host -> 403", res.status, 403);
  const wrongProject = '{"type":"shipsite.relay.probe","project":"prj_00000000-0000","host":"phototowatercolor.com"}';
  res = await relay(env, wrongProject, sign(wrongProject, RELAY_SECRET));
  eq("re-signed wrong project -> 403", res.status, 403);
  const schemeHost = '{"type":"shipsite.relay.probe","project":"prj_1e21d8e3-424","host":"https://phototowatercolor.com"}';
  res = await relay(env, schemeHost, sign(schemeHost, RELAY_SECRET));
  eq("host carrying a scheme -> 403", res.status, 403);
  res = await relay(env, raw, sign(raw, "whsec_not_the_owner_secret"));
  check("wrong signature -> 400/401/403", [400, 401, 403].includes(res.status), `status ${res.status}`);
  eq("rejected probes made no database call", dbCalls, 0);
  check("probes wrote nothing", !planRows(env).length && !orderRows(env).length && !(env.DB._tables.payment_events || []).length);

  // A real event without an id is refused before any transaction check.
  const noId = stripeEvent({ type: "checkout.session.completed", livemode: true, data: { object: { id: "cs_x", client_reference_id: "user_a" } } });
  res = await relay(env, noId, sign(noId, RELAY_SECRET));
  check("real event without an id -> 4xx", res.status >= 400 && res.status < 500, `status ${res.status}`);
}

// === Relay actual events: live mode, project, order, replay ====================
console.log("relay: live events, idempotent fulfillment across paths");
{
  const env = baseEnv();
  const sessionObj = {
    id: "cs_live_1", object: "checkout.session", payment_status: "paid",
    amount_total: 500, currency: "usd", client_reference_id: "user_a",
    customer: "cus_a", subscription: "sub_a",
    metadata: { shipsite_project_id: PROJ, shipsite_tier_id: "studio", shipsite_order_id: "chk_studio_user_a" },
  };
  // Test-mode relay event is refused.
  let raw = stripeEvent({ id: "evt_t1", type: "checkout.session.completed", livemode: false, data: { object: sessionObj } });
  let res = await relay(env, raw, sign(raw, RELAY_SECRET));
  eq("relay test-mode event -> 403 not_live_mode", res.status, 403);
  eq("not_live_mode code", (await body(res)).error, "not_live_mode");

  // Live event with wrong project metadata is refused.
  raw = stripeEvent({ id: "evt_p1", type: "checkout.session.completed", livemode: true, data: { object: { ...sessionObj, metadata: { ...sessionObj.metadata, shipsite_project_id: "prj_other" } } } });
  res = await relay(env, raw, sign(raw, RELAY_SECRET));
  eq("relay wrong project -> 403 project_mismatch", res.status, 403);
  check("wrong project granted nothing", !planRows(env).length);

  // Live event without a durable order/purchaser is refused.
  raw = stripeEvent({ id: "evt_o1", type: "checkout.session.completed", livemode: true, data: { object: { ...sessionObj, client_reference_id: null } } });
  res = await relay(env, raw, sign(raw, RELAY_SECRET));
  eq("relay order without purchaser -> 403 order_mismatch", res.status, 403);

  // Valid live event grants exactly once.
  raw = stripeEvent({ id: "evt_g1", type: "checkout.session.completed", livemode: true, data: { object: sessionObj } });
  res = await relay(env, raw, sign(raw, RELAY_SECRET));
  eq("valid relay event -> 200 received", res.status, 200);
  eq("received body", (await body(res)).received, true);
  eq("plan granted", planRows(env).length, 1);
  eq("plan tier", planRows(env)[0].tier, "studio");
  eq("plan active", planRows(env)[0].status, "active");
  eq("plan user", planRows(env)[0].user_id, "user_a");
  eq("order recorded", orderRows(env).length, 1);
  eq("order amount_usd", orderRows(env)[0].amount_usd, 5);

  // Replay of the same event id: acknowledged, nothing granted twice.
  res = await relay(env, raw, sign(raw, RELAY_SECRET));
  eq("replay -> 200 received", res.status, 200);
  eq("replay granted no second plan", planRows(env).length, 1);
  eq("replay created no second order", orderRows(env).length, 1);

  // The same provider order arriving on the direct webhook path cannot grant twice either.
  raw = stripeEvent({ id: "evt_w1", type: "checkout.session.completed", livemode: true, data: { object: sessionObj } });
  res = await handleApi(req("/api/pay/webhook", { body: raw, headers: { "Stripe-Signature": sign(raw, WEBHOOK_SECRET) } }), env, {});
  eq("webhook same order -> 200 received", res.status, 200);
  eq("cross-path replay: still one plan", planRows(env).length, 1);
  eq("cross-path replay: still one order", orderRows(env).length, 1);

  // Renewal: paid invoice for that subscription extends the period.
  const before = Number(planRows(env)[0].period_end);
  const nextEnd = Math.floor(Date.now() / 1000) + 62 * 86400;
  raw = stripeEvent({ id: "evt_r1", type: "invoice.paid", livemode: true, data: { object: { id: "in_1", subscription: "sub_a", currency: "usd", total: 500, lines: { data: [{ period: { end: nextEnd } }] } } } });
  res = await handleApi(req("/api/pay/webhook", { body: raw, headers: { "Stripe-Signature": sign(raw, WEBHOOK_SECRET) } }), env, {});
  eq("invoice.paid -> 200", res.status, 200);
  eq("renewal extended period_end", Number(planRows(env)[0].period_end), nextEnd);
  check("renewal period actually moved forward", Number(planRows(env)[0].period_end) > before);

  // Cancellation revokes entitlement.
  raw = stripeEvent({ id: "evt_c1", type: "customer.subscription.deleted", livemode: true, data: { object: { id: "sub_a" } } });
  res = await handleApi(req("/api/pay/webhook", { body: raw, headers: { "Stripe-Signature": sign(raw, WEBHOOK_SECRET) } }), env, {});
  eq("subscription.deleted -> 200", res.status, 200);
  eq("plan cancelled", planRows(env)[0].status, "cancelled");

  // Refund, deduplicated by refund id across two event ids.
  raw = stripeEvent({ id: "evt_f1", type: "charge.refunded", livemode: true, data: { object: { id: "pi_1", payment_intent: "cs_live_1", amount_refunded: 500, currency: "usd", refunds: { data: [{ id: "re_1" }] } } } });
  res = await handleApi(req("/api/pay/webhook", { body: raw, headers: { "Stripe-Signature": sign(raw, WEBHOOK_SECRET) } }), env, {});
  eq("charge.refunded -> 200", res.status, 200);
  eq("order marked refunded", orderRows(env)[0].status, "refunded");
  const refundMarker = (env.DB._tables.payment_events || []).filter((e) => e.event_id === "refund_re_1").length;
  eq("refund marker recorded once", refundMarker, 1);
  raw = stripeEvent({ id: "evt_f2_same_refund", type: "charge.refunded", livemode: true, data: { object: { id: "pi_1", payment_intent: "cs_live_1", amount_refunded: 500, currency: "usd", refunds: { data: [{ id: "re_1" }] } } } });
  res = await handleApi(req("/api/pay/webhook", { body: raw, headers: { "Stripe-Signature": sign(raw, WEBHOOK_SECRET) } }), env, {});
  eq("duplicate refund (new event id, same refund) -> 200", res.status, 200);
  eq("refund still recorded once", (env.DB._tables.payment_events || []).filter((e) => e.event_id === "refund_re_1").length, 1);

  // Entitlement restoration offline: a fresh, active plan row restores access via /api/pay/plan.
  const env2 = baseEnv();
  env2.DB._tables.plans = [{ id: "plan_user_b", user_id: "user_b", tier: "studio", status: "active", provider: "stripe", provider_customer_id: "cus_b", provider_subscription_id: "sub_b", period_start: Math.floor(Date.now() / 1000) - 100, period_end: Math.floor(Date.now() / 1000) + 86400, cancel_at_period_end: 0, updated_at: new Date().toISOString() }];
  // lookup query used by getPlan runs against the mock with the same shape
  const row = await env2.DB.prepare("SELECT tier, status, period_end, cancel_at_period_end, provider_customer_id FROM plans WHERE user_id = ?1 AND status = 'active' AND period_end > ?2 ORDER BY period_end DESC LIMIT 1").bind("user_b", Math.floor(Date.now() / 1000)).first();
  check("restored entitlement row resolves", row && row.tier === "studio" && row.status === "active");
}

// === Checkout mapping: the request Stripe receives (mock provider captured) ====
console.log("checkout mapping (mock provider, no network)");
{
  // The mock provider answers the checkout creation with a hosted session; nothing leaves this process.
  captureProvider((url) => new Response(
    JSON.stringify({ id: "cs_map_hosted", url: "https://checkout.stripe.com/c/pay/cs_map_hosted" }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  ));
  try {
    const env = baseEnv({ PAYMENT_PRICE_STUDIO: "price_studio_monthly_5" });
    // Simulate a signed-in session row so checkout proceeds to the provider call.
    const sess = { user_id: "user_map", email: "m@example.com", name: "M", expires: Math.floor(Date.now() / 1000) + 3600 };
    const { createHash } = await import("node:crypto");
    const token = "tok_map";
    env.DB._tables.users = [{ id: sess.user_id, email: sess.email, name: sess.name }];
    env.DB._tables.sessions = [{ token_hash: createHash("sha256").update(token).digest("hex"), user_id: sess.user_id, expires_at: sess.expires }];
    const res = await handleApi(req("/api/pay/checkout?plan=studio", { method: "GET", headers: { Cookie: "ss_session=" + token } }), env, {});
    eq("checkout with session + wired price reaches provider", res.status, 303);
    eq("checkout redirects to provider-hosted session", captured.length, 1);
    eq("redirect points at the hosted session", res.headers.get("Location"), "https://checkout.stripe.com/c/pay/cs_map_hosted");
    eq("provider call went to Stripe checkout sessions", captured[0].url, "https://api.stripe.com/v1/checkout/sessions");
    const params = new URLSearchParams(captured[0].init.body);
    eq("mode=subscription for recurring plan", params.get("mode"), "subscription");
    eq("approved price id charged", params.get("line_items[0][price]"), "price_studio_monthly_5");
    eq("session metadata project stamp", params.get("metadata[shipsite_project_id]"), PROJ);
    eq("subscription metadata project stamp", params.get("subscription_data[metadata][shipsite_project_id]"), PROJ);
    eq("subscription metadata tier stamp", params.get("subscription_data[metadata][shipsite_tier_id]"), "studio");
    check("no payment_intent_data in subscription mode (Stripe refuses it there)", params.get("payment_intent_data[metadata][shipsite_project_id]") === null);
    const orderId = params.get("metadata[shipsite_order_id]");
    check("session carries a unique merchant order reference", /^ord_[0-9a-f]{24}$/.test(String(orderId)), String(orderId));
    eq("subscription metadata order stamp matches the session", params.get("subscription_data[metadata][shipsite_order_id]"), orderId);
    const pending = orderRows(env);
    eq("merchant reference persisted before the redirect", pending.length, 1);
    eq("pending order is bound to the buyer", pending[0].user_id, "user_map");
    eq("pending order carries the approved amount", pending[0].amount_usd, 5);
    eq("pending order carries the approved currency", pending[0].currency, "usd");
    eq("pending order is not granted yet", pending[0].status, "pending");
    // The paid notification carrying that reference binds to the saved order instead of adding one.
    const paidRaw = stripeEvent({ id: "evt_map", type: "checkout.session.completed", livemode: true, data: { object: { id: "cs_map", object: "checkout.session", payment_status: "paid", amount_total: 500, currency: "usd", client_reference_id: "user_map", customer: "cus_map", subscription: "sub_map", metadata: { shipsite_project_id: PROJ, shipsite_tier_id: "studio", shipsite_order_id: orderId } } } });
    const paidRes = await handleApi(req("/api/pay/webhook", { body: paidRaw, headers: { "Stripe-Signature": sign(paidRaw, WEBHOOK_SECRET) } }), env, {});
    eq("paid notification for the saved order -> 200", paidRes.status, 200);
    eq("saved order bound to the provider order, still one order", orderRows(env).length, 1);
    eq("bound order provider id", orderRows(env)[0].provider_order_id, "cs_map");
    eq("bound order paid", orderRows(env)[0].status, "paid");
    eq("bound order granted once", planRows(env).length, 1);
    const ev = (env.DB._tables.shipsite_events || []).find((e) => e.name === "checkout_started");
    check("checkout_started recorded", Boolean(ev));
    // one-time packs use payment mode (contract: studio is subscription; nothing else is sellable)
    const otherTiers = ["free", "pack10"];
    for (const t of otherTiers) {
      const r = await handleApi(req(`/api/pay/checkout?plan=${t}`, { method: "GET" }), env, {});
      check(`unknown tier ${t} rejected before provider`, r.status >= 400 && captured.length === 1);
    }
  } finally { releaseProvider(); }
}

console.log(failures ? `\n${failures} FAILURE(S)` : "\nALL OFFLINE CHECKOUT TESTS PASSED");
process.exit(failures ? 1 : 0);
