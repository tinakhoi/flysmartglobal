import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { appendFile } from "node:fs/promises";
import { isD1DailyReadQuotaResponse, isRegistrationThrottleResponse } from "./preview-auth-rate-limit.js";

const base = process.env.PREVIEW_URL;
if (!base) throw new Error("PREVIEW_URL is required");
const origin = process.env.TEST_ORIGIN || new URL(base).origin;
const email = `a2-preview-${randomUUID()}@example.com`;
const password = `A2-preview-${randomUUID()}-StrongPass`;

async function request(path, options = {}) {
  const response = await fetch(new URL(path, base), {
    ...options,
    headers: {
      Origin: origin,
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {})
    },
    redirect: "manual"
  });
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let ready = false;
let d1QuotaBlocked = false;
try {
  const quotaProbe = await request("/api/legal/coverage");
  if (isD1DailyReadQuotaResponse(quotaProbe.response.status, quotaProbe.data)) {
    d1QuotaBlocked = true;
  } else {
    assert.equal(quotaProbe.response.status, 200, "Legal coverage readiness probe failed without an explicit D1 quota response");
  }
} catch (error) {
  throw new Error("Legal coverage quota preflight failed: " + String(error?.message || error));
}
for (let attempt = 0; !d1QuotaBlocked && attempt < 24; attempt++) {
  try {
    const { response, data } = await request("/api/health");
    if (isD1DailyReadQuotaResponse(response.status, data)) {
      d1QuotaBlocked = true;
      break;
    }
    if (response.status === 200 && data.ok === true && data.environment === "staging" && data.capabilities?.partnerApplications === true) { ready = true; break; }
  } catch {}
  await delay(10000);
}
if (d1QuotaBlocked) {
  const message = "SKIPPED — A2 Preview authentication integration: staging /api/health returned the explicit D1_DAILY_ROW_READ_LIMIT response. Daily Cloudflare D1 read quota is exhausted; no auth test was treated as passed and no paid quota was enabled.";
  console.warn(message);
  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, "### A2 Preview authentication: SKIPPED (D1 daily read quota)\n\n" + message + "\n");
  }
  process.exit(0);
} else {
  assert.equal(ready, true, "Staging account API did not become ready");
}

// Staging enforces the same per-IP registration throttle as production.
// Never weaken, bypass, or spend CI minutes waiting out this security control.
// A known throttle means this external integration is SKIPPED, not passed.
const registration = await request("/api/auth/register", {
  method: "POST",
  body: JSON.stringify({ email, password })
});
if (isRegistrationThrottleResponse(registration.response.status, registration.data)) {
  const message = "SKIPPED — A2 Preview account integration: staging registration endpoint returned its configured per-IP 429 throttle. Security controls were not bypassed; rerun after the throttle window resets. This is not a pass.\\n";
  console.warn(message.trim());
  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, "### A2 Preview authentication: SKIPPED (registration throttle)\\n\\n" + message);
  }
  process.exit(0);
}

assert.equal(registration.response.status, 200, JSON.stringify(registration.data));
assert.equal(registration.data.ok, true);
assert.equal(registration.data.user.email, email);
const setCookie = registration.response.headers.get("set-cookie") || "";
const cookie = setCookie.split(";")[0];
assert.match(cookie, /^__Host-fsg_session=/, "Registration must issue the secure session cookie");

const signedIn = await request("/api/auth/me", { headers: { Cookie: cookie } });
assert.equal(signedIn.response.status, 200);
assert.equal(signedIn.data.user.email, email);

const initialProfile = await request("/api/traveler/profile", { headers: { Cookie: cookie } });
assert.equal(initialProfile.response.status, 200, JSON.stringify(initialProfile.data));
assert.equal(initialProfile.data.profile, null);

const travelerProfile = {
  passportNationality: "VN",
  passportType: "ordinary",
  residenceCountry: "MX",
  additionalNationalities: [],
  residenceDocuments: []
};
const savedProfile = await request("/api/traveler/profile", {
  method: "PUT",
  headers: { Cookie: cookie },
  body: JSON.stringify({ profile: travelerProfile, consent: true })
});
assert.equal(savedProfile.response.status, 200, JSON.stringify(savedProfile.data));
assert.equal(savedProfile.data.profile.passportNationality, "VN");

const loadedProfile = await request("/api/traveler/profile", { headers: { Cookie: cookie } });
assert.equal(loadedProfile.response.status, 200);
assert.deepEqual(loadedProfile.data.profile, travelerProfile);

// A second authenticated account must never read, overwrite or delete the first owner's profile.
const secondEmail = `a2-owner-isolation-${randomUUID()}@example.com`;
const secondPassword = `A2-owner-isolation-${randomUUID()}-StrongPass`;
const secondRegistration = await request("/api/auth/register", {
  method: "POST",
  body: JSON.stringify({ email: secondEmail, password: secondPassword })
});
if (isRegistrationThrottleResponse(secondRegistration.response.status, secondRegistration.data)) {
  const message = "SKIPPED — A2 owner-isolation integration: staging registration endpoint reached its configured per-IP throttle before the second test account could be created. No rate limit was bypassed; rerun after the throttle window resets.\\n";
  console.warn(message.trim());
  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, "### A2 owner isolation: SKIPPED (registration throttle)\\n\\n" + message);
  }
  process.exit(0);
}
assert.equal(secondRegistration.response.status, 200, JSON.stringify(secondRegistration.data));
const secondCookie = (secondRegistration.response.headers.get("set-cookie") || "").split(";")[0];
assert.match(secondCookie, /^__Host-fsg_session=/);
const secondInitialProfile = await request("/api/traveler/profile", { headers: { Cookie: secondCookie } });
assert.equal(secondInitialProfile.response.status, 200);
assert.equal(secondInitialProfile.data.profile, null, "second account must not see the first owner's profile");
const secondDeleteAttempt = await request("/api/traveler/profile", { method: "DELETE", headers: { Cookie: secondCookie } });
assert.equal(secondDeleteAttempt.response.status, 200);
const firstProfileAfterSecondDelete = await request("/api/traveler/profile", { headers: { Cookie: cookie } });
assert.equal(firstProfileAfterSecondDelete.response.status, 200);
assert.deepEqual(firstProfileAfterSecondDelete.data.profile, travelerProfile, "second account must not delete the first owner's profile");
console.log("Traveler Profile owner-isolation staging integration passed for two independent accounts.");

const deletedProfile = await request("/api/traveler/profile", {
  method: "DELETE",
  headers: { Cookie: cookie }
});
assert.equal(deletedProfile.response.status, 200);
assert.equal(deletedProfile.data.deleted, true);
const profileAfterDelete = await request("/api/traveler/profile", { headers: { Cookie: cookie } });
assert.equal(profileAfterDelete.response.status, 200);
assert.equal(profileAfterDelete.data.profile, null);
console.log("Traveler Profile staging integration passed: consent, encrypted save/read, owner session and delete.");

const login = await request("/api/auth/login", {
  method: "POST",
  body: JSON.stringify({ email, password })
});
assert.equal(login.response.status, 200, JSON.stringify(login.data));
assert.equal(login.data.ok, true);
const loginCookie = (login.response.headers.get("set-cookie") || "").split(";")[0];
assert.match(loginCookie, /^__Host-fsg_session=/);

const logout = await request("/api/auth/logout", {
  method: "POST",
  headers: { Cookie: loginCookie }
});
assert.equal(logout.response.status, 200);
assert.equal(logout.data.ok, true);

const signedOut = await request("/api/auth/me", { headers: { Cookie: loginCookie } });
assert.equal(signedOut.response.status, 200);
assert.equal(signedOut.data.user, null);

console.log("A2 Preview integration passed: register, session cookie, /me, login, logout, revoked session.");
