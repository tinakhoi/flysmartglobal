import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

const originalFetch = globalThis.fetch;

test("Pages Advanced Mode routes preview API requests to staging and preserves request data", async () => {
  let captured;
  globalThis.fetch = async request => {
    captured = request;
    return Response.json({ ok: true, upstream: "staging" });
  };
  try {
    const request = new Request("https://rebuild-steps-51-55-clean-arch.flysmartglobal.pages.dev/api/health?probe=bridge", {
      method: "POST",
      headers: { "content-type": "application/json", "x-fsg-test": "bridge-smoke" },
      body: JSON.stringify({ check: true })
    });
    const response = await worker.fetch(request, {});
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, upstream: "staging" });
    assert.equal(new URL(captured.url).origin, "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev");
    assert.equal(new URL(captured.url).pathname, "/api/health");
    assert.equal(new URL(captured.url).searchParams.get("probe"), "bridge");
    assert.equal(captured.headers.get("x-fsg-test"), "bridge-smoke");
    assert.deepEqual(await captured.json(), { check: true });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Pages production API requests route to the production Worker", async () => {
  let target;
  globalThis.fetch = async request => {
    target = new URL(request.url).origin;
    return Response.json({ ok: true });
  };
  try {
    const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/health"), {});
    assert.equal(response.status, 200);
    assert.equal(target, "https://flysmartglobal-api.tinakhoi0303.workers.dev");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("API bridge returns a controlled 502 when the upstream Worker is unreachable", async () => {
  globalThis.fetch = async () => { throw new Error("upstream unavailable"); };
  try {
    const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/health"), {});
    assert.equal(response.status, 502);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { ok: false, error: "The FLYSMARTGLOBAL API is temporarily unavailable." });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
