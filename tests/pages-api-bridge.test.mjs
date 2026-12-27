import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import worker from "../_worker.js";

const originalFetch = globalThis.fetch;

test("Pages deployment config publishes the repository root in Advanced Mode", async () => {
  const config = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
  assert.match(config, /^name\s*=\s*"flysmartglobal"$/m);
  assert.match(config, /^pages_build_output_dir\s*=\s*"\."$/m);
  assert.match(config, /^compatibility_date\s*=\s*"2026-12-27"$/m);
  assert.match(config, /^binding\s*=\s*"DB"$/m);
  assert.match(config, /^database_id\s*=\s*"a5a3b1a1-b988-4d65-a650-0ab36b9acec7"$/m);
  assert.doesNotMatch(config, /^main\s*=/m, "Pages config must not be mistaken for a standalone Worker config.");
});

test("Pages preview API requests are routed to the isolated staging Worker", async () => {
  let captured;
  globalThis.fetch = async request => {
    captured = request;
    return Response.json({ ok: true, environment: "staging" }, { status: 200 });
  };
  try {
    const request = new Request(
      "https://fix-step54-restore-trilingua.flysmartglobal.pages.dev/api/legal/coverage?probe=1",
      { headers: { accept: "application/json" } }
    );
    const response = await worker.fetch(request, {});
    assert.equal(captured.url, "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev/api/legal/coverage?probe=1");
    assert.equal(response.headers.get("x-fsg-api-bridge"), "staging-worker");
    assert.deepEqual(await response.json(), { ok: true, environment: "staging" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Production Pages API requests are routed to the production Worker", async () => {
  let captured;
  globalThis.fetch = async request => {
    captured = request;
    return Response.json({ ok: true, environment: "production" });
  };
  try {
    const request = new Request("https://flysmartglobal.pages.dev/api/health");
    const response = await worker.fetch(request, {});
    assert.equal(captured.url, "https://flysmartglobal-api.tinakhoi0303.workers.dev/api/health");
    assert.equal(response.headers.get("x-fsg-api-bridge"), "production-worker");
    assert.deepEqual(await response.json(), { ok: true, environment: "production" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("API bridge preserves POST method, body and query parameters", async () => {
  let captured;
  globalThis.fetch = async request => {
    captured = request;
    return Response.json({ ok: true });
  };
  try {
    const request = new Request(
      "https://branch.flysmartglobal.pages.dev/api/visa/assistant?source=smoke",
      { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nationality: "VN" }) }
    );
    await worker.fetch(request, {});
    assert.equal(captured.method, "POST");
    assert.equal(captured.url, "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev/api/visa/assistant?source=smoke");
    assert.deepEqual(await captured.json(), { nationality: "VN" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
