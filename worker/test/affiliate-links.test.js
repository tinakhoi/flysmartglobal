import test from "node:test";
import assert from "node:assert/strict";
import { validateAffiliateDestination, validateAffiliateLink, handleAffiliateRedirect } from "../src/affiliate-links.js";

test("partner tracking URLs must use HTTPS and cannot embed credentials", () => {
  assert.equal(validateAffiliateDestination("http://partner.example/track?id=1"), null);
  assert.equal(validateAffiliateDestination("javascript:alert(1)"), null);
  assert.equal(validateAffiliateDestination("https://user:pass@partner.example/track"), null);
  assert.equal(validateAffiliateDestination("https://partner.example/track?id=1"), "https://partner.example/track?id=1");
});

test("affiliate link input validates slug, provider, category and actual destination", () => {
  const good = validateAffiliateLink({ slug: "travala-mx", provider: "Travala", category: "hotels", destinationUrl: "https://partner.example/?ref=REAL_ID" });
  assert.equal(good.ok, true);
  assert.equal(good.value.slug, "travala-mx");
  assert.equal(validateAffiliateLink({ slug: "Bad Slug", provider: "Travala", category: "hotels", destinationUrl: "https://partner.example" }).ok, false);
  assert.equal(validateAffiliateLink({ slug: "travala-mx", provider: "Travala", category: "unknown", destinationUrl: "https://partner.example" }).ok, false);\n  for (const category of ["money", "atm", "remittance", "crypto", "financial"]) {\n    assert.equal(validateAffiliateLink({ slug: "provider-link", provider: "Provider", category, destinationUrl: "https://partner.example/track" }).ok, true, category);\n  }
});

test("only verified registry entries redirect and click attribution is privacy-minimal", async () => {
  let inserted = null;
  const env = { DB: { prepare(sql) {
    return { bind(...args) { return {
      async first() { return { id: "link-1", provider: "Travala", category: "hotels", destination_url: "https://partner.example/?ref=approved", status: "verified" }; },
      async run() { inserted = { sql, args }; return { meta: { changes: 1 } }; }
    }; } };
  }}};
  const response = await handleAffiliateRedirect(new Request("https://flysmartglobal.pages.dev/go/travala-mx", {
    headers: { Referer: "https://flysmartglobal.pages.dev/vi/hotels/" }
  }), env, "/go/travala-mx");
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("Location"), "https://partner.example/?ref=approved");
  assert.equal(inserted.args[1], "Travala");
  assert.equal(inserted.args[2], "hotels");
  assert.equal(inserted.args[3], "vi");
  assert.equal(inserted.args[5], "travala-mx");
});

test("pending affiliate links are not publicly redirected", async () => {
  const env = { DB: { prepare() { return { bind() { return { async first() { return { status: "pending" }; } }; } }; } } };
  const response = await handleAffiliateRedirect(new Request("https://flysmartglobal.pages.dev/go/pending-link"), env, "/go/pending-link");
  assert.equal(response.status, 404);
});
