import test from "node:test";
import assert from "node:assert/strict";
import bridge from "../universal-website-language-bridge.js";

test("opaque Travelpayouts affiliate short links bypass the translation reader", () => {
  const url = new URL("https://tpo.li/abc123?marker=825546&subid=campaign-7");
  assert.equal(bridge.providerForHost(url.hostname), "affiliate-shortlink");
  assert.equal(bridge.shouldOpenOriginal(url), true);
  const resolved = bridge.resolvePartnerUrl(url.href, "vi");
  assert.equal(resolved.changed, false);
  assert.equal(resolved.url, url.href);
  assert.equal(new URL(resolved.url).searchParams.get("marker"), "825546");
  assert.equal(new URL(resolved.url).searchParams.get("subid"), "campaign-7");
});

test("booking, checkout and account paths remain on the partner website", () => {
  for (const path of ["/booking/confirm", "/checkout", "/account/login", "/reservations"]) {
    assert.equal(bridge.shouldOpenOriginal(new URL("https://www.kkday.com" + path)), true, path);
  }
});

test("public partner content can use a verified native locale path without losing affiliate parameters", () => {
  const source = "https://www.tiqets.com/en/paris-attractions-c66746/?partner=flysmart&ref=abc#details";
  const result = bridge.resolvePartnerUrl(source, "es");
  const localized = new URL(result.url);
  assert.equal(result.changed, true);
  assert.equal(localized.pathname, "/es/paris-attractions-c66746/");
  assert.equal(localized.searchParams.get("partner"), "flysmart");
  assert.equal(localized.searchParams.get("ref"), "abc");
  assert.equal(localized.hash, "#details");
  assert.equal(bridge.shouldOpenOriginal(localized), false);
});

test("unverified partner locales are not guessed", () => {
  const source = "https://www.airalo.com/esim/united-states";
  const result = bridge.resolvePartnerUrl(source, "vi");
  assert.equal(result.changed, false);
  assert.equal(result.reason, "locale-not-verified");
  assert.equal(result.url, source);
});
