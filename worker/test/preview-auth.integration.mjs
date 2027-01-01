import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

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
for (let attempt = 0; attempt < 24; attempt++) {
  try {
    const { response, data } = await request("/api/health");
    if (response.status === 200 && data.ok === true && data.environment === "staging" && data.capabilities?.partnerApplications === true) { ready = true; break; }
  } catch {}
  await delay(10000);
}
assert.equal(ready, true, "Staging account API did not become ready");

// Staging enforces the same per-IP registration throttle as production, using
// its isolated D1 database. Do not weaken or bypass it for CI; wait for expiry.
let registration;
const registrationDeadline = Date.now() + 16 * 60 * 1000;
do {
  registration = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
  if (registration.response.status !== 429) break;
  if (Date.now() >= registrationDeadline) {
    assert.equal(registration.response.status, 200, `Preview registration remains rate-limited after the 15-minute window: ${JSON.stringify(registration.data)}`);
  }
  console.log("Preview registration is rate-limited; waiting 60 seconds before retrying without bypassing the security control.");
  await delay(60000);
} while (Date.now() < registrationDeadline);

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
