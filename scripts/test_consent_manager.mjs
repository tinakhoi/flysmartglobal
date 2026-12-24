import test from "node:test";
import assert from "node:assert/strict";
import { CONSENT_KEY, CONSENT_VERSION, defaultConsent, parseConsent, readConsent, saveConsent, hasConsent } from "../consent-manager.js";

function memoryStorage(initial = null) {
  const values = new Map(initial ? [[CONSENT_KEY, initial]] : []);
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), values };
}

test("new visitor has no implied optional consent", () => {
  const storage = memoryStorage();
  assert.equal(readConsent(storage), null);
  const initial = defaultConsent("2026-12-24T00:00:00.000Z");
  assert.equal(initial.essential, true);
  assert.equal(initial.analytics, false);
  assert.equal(initial.advertising, false);
});

test("save choices records only explicit boolean opt-ins", () => {
  const storage = memoryStorage();
  const value = saveConsent(storage, { analytics: true, advertising: "yes" }, "2026-12-24T01:00:00.000Z");
  assert.equal(value.analytics, true);
  assert.equal(value.advertising, false);
  assert.equal(value.essential, true);
  assert.equal(JSON.parse(storage.getItem(CONSENT_KEY)).version, CONSENT_VERSION);
});

test("invalid, malformed and old-version consent is rejected", () => {
  assert.equal(parseConsent("{"), null);
  assert.equal(parseConsent(JSON.stringify({ version: "old", analytics: true, advertising: true, updatedAt: "2026-01-01" })), null);
  assert.equal(parseConsent(JSON.stringify({ version: CONSENT_VERSION, analytics: true, advertising: true, updatedAt: "not-a-date" })), null);
});

test("storage failure fails closed and never grants optional consent", () => {
  const blocked = { getItem() { throw Error("blocked"); }, setItem() { throw Error("blocked"); } };
  assert.equal(readConsent(blocked), null);
  const value = saveConsent(blocked, { analytics: true, advertising: true });
  assert.equal(value.analytics, false);
  assert.equal(value.advertising, false);
  assert.equal(hasConsent(value, "analytics"), false);
});

test("purpose checks always allow essential storage and require explicit opt-in for optional purposes", () => {
  const consent = saveConsent(memoryStorage(), { analytics: true, advertising: false });
  assert.equal(hasConsent(consent, "essential"), true);
  assert.equal(hasConsent(consent, "analytics"), true);
  assert.equal(hasConsent(consent, "advertising"), false);
  assert.equal(hasConsent(consent, "unknown"), false);
});
