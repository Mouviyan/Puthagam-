const DEFAULT_SITE_URL = "https://puthagam.netlify.app";
const AI_MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}
function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}
function authorized(request, env) {
  const configured = env.ADMIN_TOKEN;
  const header = request.headers.get("authorization") || "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  return Boolean(configured && supplied && safeEqual(supplied, configured));
}
async function audit(env, action, outcome, details = "") {
  if (!env.DB) return;
  await env.DB.prepare(
    "INSERT INTO audit_log (id, created_at, actor, action, outcome, details) VALUES (?, ?, ?, ?, ?, ?)"
  ).bind(crypto.randomUUID(), Date.now(), "owner-or-system", action, outcome, String(details).slice(0, 1000)).run();
}
async function runHealthCheck(env) {
  const target = env.PUBLIC_SITE_URL || DEFAULT_SITE_URL;
  const started = Date.now();
  let ok = false, statusCode = null, errorMessage = null;
  try {
    const response = await fetch(target, {
      method: "GET", redirect: "follow",
      headers: { "user-agent": "PUTHAGAM-AI-Monitor/0.1" },
      signal: AbortSignal.timeout(10000)
    });
    statusCode = response.status;
    ok = response.status >= 200 && response.status < 400;
    await response.body?.cancel();
    if (!ok) errorMessage = "Website returned a non-success HTTP status.";
  } catch (error) {
    errorMessage = error?.name === "TimeoutError" ? "Website check timed out." : "Website could not be reached.";
  }
  const latency = Date.now() - started;
  const row = {
    id: crypto.randomUUID(), checked_at: Date.now(), target_url: target,
    ok: ok ? 1 : 0, status_code: statusCode, latency_ms: latency, error_message: errorMessage
  };
  await env.DB.prepare(
    "INSERT INTO health_checks (id, checked_at, target_url, ok, status_code, latency_ms, error_message) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(row.id, row.checked_at, row.target_url, row.ok, row.status_code, row.latency_ms, row.error_message).run();
  await audit(env, "website_health_check", ok ? "success" : "failure", JSON.stringify({
    status_code: statusCode, latency_ms: latency, error: errorMessage
  }));
  return row;
}
async function handleApi(request, env, url) {
  if (url.pathname === "/api/status" && request.method === "GET") {
    const result = await env.DB.prepare(
      "SELECT id, checked_at, target_url, ok, status_code, latency_ms, error_message FROM health_checks ORDER BY checked_at DESC LIMIT 50"
    ).all();
    const approvals = await env.DB.prepare(
      "SELECT COUNT(*) AS count FROM approval_requests WHERE status = 'pending'"
    ).first();
    return json({ checks: result.results || [], pending_approvals: approvals?.count || 0 });
  }
  if (url.pathname === "/api/check" && request.method === "POST") {
    return json({ check: await runHealthCheck(env) });
  }
  if (url.pathname === "/api/report" && request.method === "POST") {
    if (!env.AI) return json({ error: "Workers AI binding is not configured." }, 503);
    const result = await env.DB.prepare(
      "SELECT checked_at, ok, status_code, latency_ms, error_message FROM health_checks ORDER BY checked_at DESC LIMIT 30"
    ).all();
    const checks = result.results || [];
    if (!checks.length) return json({ report: "No monitoring results are available yet. Run a check first." });
    const prompt = [
      "You are PUTHAGAM AI, the technical monitoring assistant.",
      "Summarise only the supplied website health checks.",
      "Do not claim to have inspected source code, Firebase, orders, payments, users, or services not represented in this data.",
      "Identify availability pattern, failures, response times, and sensible next checks.",
      "Do not recommend destructive actions or make changes. Clearly state uncertainty.",
      "Keep the report concise and structured.",
      "Monitoring data (newest first):", JSON.stringify(checks)
    ].join("\n");
    const aiResult = await env.AI.run(AI_MODEL, {
      messages: [
        { role: "system", content: "You are a careful, factual website monitoring analyst. Never invent observations." },
        { role: "user", content: prompt }
      ],
      max_tokens: 500
    });
    const report = aiResult?.response || "The AI model returned no report.";
    await audit(env, "generate_health_report", "success", "Generated a report from the latest 30 health checks.");
    return json({ report });
  }
  if (url.pathname === "/api/approvals" && request.method === "GET") {
    const result = await env.DB.prepare(
      "SELECT id, created_at, action_type, title, description, risk_level, status FROM approval_requests ORDER BY created_at DESC LIMIT 50"
    ).all();
    return json({ approvals: result.results || [] });
  }
  return json({ error: "Not found" }, 404);
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/healthz") return json({ ok: true, service: "puthagam-ai-manager" });
    if (url.pathname.startsWith("/api/")) {
      if (!authorized(request, env)) return json({ error: "Unauthorized" }, 401);
      try {
        return await handleApi(request, env, url);
      } catch (error) {
        return json({ error: "The request could not be completed.", detail: env.ENVIRONMENT === "development" ? String(error) : undefined }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(runHealthCheck(env));
  }
};
