import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

test("all Safe Trip routes reject anonymous requests before touching D1", async () => {
  let dbCalls = 0;
  const env = {
    SITE_ORIGIN: "https://flysmartglobal.pages.dev",
    SESSION_SECRET: "safe-trip-auth-boundary-test-secret-at-least-32",
    DB: { prepare() { dbCalls++; throw new Error("D1 must not be reached for anonymous Safe Trip requests"); } }
  };
  const routes = [
    ["/api/safe-trip/contacts", "GET"],
    ["/api/safe-trip/invite", "POST"],
    ["/api/safe-trip/share/start", "POST"],
    ["/api/safe-trip/share/location", "POST"],
    ["/api/safe-trip/share/stop", "POST"],
    ["/api/safe-trip/shares", "GET"]
  ];
  for (const [path, method] of routes) {
    const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev" + path, {
      method,
      headers: { "content-type": "application/json" },
      ...(method === "POST" ? { body: "{}" } : {})
    }), env);
    const data = await response.json();
    assert.equal(response.status, 401, path);
    assert.match(data.error, /authentication required/i, path);
  }
  assert.equal(dbCalls, 0, "unauthenticated callers must not trigger D1 reads or writes");
});
