#!/usr/bin/env node
// Read-only smoke checks for an explicitly provisioned staging API.
const raw = process.env.STAGING_API_BASE_URL || "";
if (!raw) throw new Error("Set STAGING_API_BASE_URL to the exact HTTPS staging origin.");
const base = new URL(raw);
if (base.protocol !== "https:" || base.pathname !== "/" || base.search || base.hash) {
  throw new Error("STAGING_API_BASE_URL must be an HTTPS origin without a path, query or fragment.");
}
if (["flysmartglobal.pages.dev", "smartglobal.pages.dev"].includes(base.hostname)) {
  throw new Error("Refusing to run staging smoke checks against a production hostname.");
}
const failures = [];
async function request(path, options = {}) {
  const response = await fetch(new URL(path, base), {
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
    ...options
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  return { response, data, text };
}
async function publicJson(path, check) {
  const { response, data, text } = await request(path, { headers: { accept: "application/json" } });
  if (!response.ok || data?.ok !== true || !check(data)) {
    failures.push(`${path}: HTTP ${response.status}; body=${text.slice(0, 300)}`);
  } else console.log("PASS", path);
}
async function protectedRoute(path) {
  const { response, data } = await request(path, { headers: { accept: "application/json" } });
  if (response.status !== 401 && response.status !== 403) {
    failures.push(`${path}: expected 401/403 without a session, received HTTP ${response.status}`);
  } else console.log("PASS unauthenticated access denied", path, response.status);
}
await publicJson("/api/health", d => d.service === "flysmartglobal-api");
await publicJson("/api/auth/me", d => d.user === null);
for (const lang of ["en", "es", "vi"]) {
  await publicJson(`/api/marketplace/categories?lang=${lang}`, d => d.language === lang && Array.isArray(d.categories));
  await publicJson(`/api/marketplace/destinations?kind=country&lang=${lang}`, d => d.language === lang && Array.isArray(d.destinations));
  await publicJson(`/api/marketplace/search?lang=${lang}`, d => d.language === lang && Array.isArray(d.results));
  await publicJson(`/api/marketplace/offers?lang=${lang}`, d => d.language === lang && Array.isArray(d.offers));
}
for (const path of ["/api/trips", "/api/wallet", "/api/safe-trip/contacts", "/api/account/sessions", "/api/admin/overview", "/api/admin/marketplace/businesses"]) {
  await protectedRoute(path);
}
const preflight = await request("/api/health", {
  method: "OPTIONS",
  headers: { Origin: "https://untrusted-staging-probe.invalid", "Access-Control-Request-Method": "GET" }
});
if (preflight.response.headers.get("access-control-allow-origin")) {
  failures.push("CORS reflected an untrusted origin.");
} else console.log("PASS CORS does not reflect an untrusted origin");
if (failures.length) {
  console.error("\nSTAGING SMOKE FAILED");
  for (const failure of failures) console.error("-", failure);
  process.exit(1);
}
console.log("\nSTAGING READ-ONLY SMOKE PASSED. This does not verify email delivery, browser UX, or production readiness.");
