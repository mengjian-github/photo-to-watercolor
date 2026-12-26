// Server-only production measurement for this site's logical jobs
// (project prj_1e21d8e3-424). One trial_task row per logical job is written to
// the existing shipsite_events table, keyed so a replay writes nothing:
//
//   id = "evs_" + first 16 lowercase hex of SHA-256 of the UTF-8 JSON array
//        ["trial_task", projectId, stableJobId]
//   INSERT OR IGNORE
//
// Only Worker code calls this. /api/_site/events refuses the name "trial_task"
// (SERVER_ONLY_EVENTS in backend/site-api.mjs), so a browser can never inject
// or forge one. Unknown facts are recorded as null: never inferred from lane,
// page claims, price or the current plan.
//
// This site's editor paints on the visitor's device. The only job the server
// observes is a Studio batch reservation (/api/studio/batch): an entitlement
// reservation bound to a session, a plan and an idempotent request_id. There is
// no server evidence of the pixels being delivered (the painting itself is
// device work), so outcome stays null there, and free anonymous jobs leave no
// server trace at all — that measurement gap is reported, not invented.

export const TRIAL_TASK_PROJECT_ID = "prj_1e21d8e3-424";

async function trialTaskEventId(projectId, stableJobId) {
  const bytes = new TextEncoder().encode(JSON.stringify(["trial_task", projectId, stableJobId]));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = [...new Uint8Array(digest)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
  return `evs_${hex}`;
}

function truthyHeader(request, name) {
  const value = request?.headers?.get(name);
  return typeof value === "string" && value.length > 0 && value !== "0";
}

// True for the platform's own probes, QA visits and owner sample traffic: these
// are never settled as jobs.
export function isProbeOrTestTraffic(request) {
  return truthyHeader(request, "x-shipsite-probe") || truthyHeader(request, "x-shipsite-qa-visit");
}

/**
 * Settle one logical job as a server-only trial_task row.
 * `access` "free"|"paid" must come from the entitlement actually reserved on
 * the server (including packs), never from the plan label alone. `outcome` is
 * "ok" only when the server has evidence of a usable delivery, "error" when it
 * has evidence of failure, null when neither. `costMicros` is the actual total
 * USD millionths including retries. `allowance`, `hit` and `coveredFrom` are
 * recorded only when this site really enforces a free allowance per 30 days
 * (`hit` 1 once per account reaching it, else 0) and only marks `coveredFrom`
 * since measurement under this policy has been continuous and complete.
 */
export async function settleTrialTask(env, request, {
  projectId = env.SHIPSITE_PROJECT_ID || TRIAL_TASK_PROJECT_ID,
  jobId,
  access,
  outcome = null,
  costMicros = null,
  allowance = null,
  hit = null,
  coveredFrom = null,
} = {}) {
  if (!env.DB || typeof jobId !== "string" || !jobId) return false;
  if (projectId !== TRIAL_TASK_PROJECT_ID) return false; // this site's project only
  if (access !== "free" && access !== "paid") return false;
  if (isProbeOrTestTraffic(request)) return false;
  const props = {
    access,
    outcome,
    cost_micros: costMicros,
    allowance,
    hit,
    covered_from: coveredFrom,
    project: projectId,
  };
  const id = await trialTaskEventId(projectId, jobId);
  await env.DB.prepare(
    "INSERT OR IGNORE INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?1, 'trial_task', '', ?2, ?3, '')",
  ).bind(id, JSON.stringify(props), new Date().toISOString()).run();
  return true;
}
