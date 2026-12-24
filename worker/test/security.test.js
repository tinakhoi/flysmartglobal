import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const env = {
  DB: {},
  SITE_ORIGIN: "https://flysmartglobal.pages.dev",
  SESSION_SECRET: "test-only-session-secret-with-at-least-32-bytes"
};

async function call(path, { method = "GET", headers = {}, body } = {}) {
  const request = new Request("https://flysmartglobal.pages.dev" + path, {
    method,
    headers,
    body
  });
  return worker.fetch(request, env);
}

test("health endpoint is available to the configured same-origin site", async () => {
  const response = await call("/api/health", {
    headers: { Origin: env.SITE_ORIGIN }
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), env.SITE_ORIGIN);
  assert.equal((await response.json()).ok, true);
});

test("requests from an unapproved origin are rejected", async () => {
  const response = await call("/api/health", {
    headers: { Origin: "https://attacker.example" }
  });
  assert.equal(response.status, 403);
});

test("cookie-authenticated mutations without Origin are rejected", async () => {
  const response = await call("/api/partner/apply", {
    method: "POST",
    headers: {
      Cookie: "__Host-fsg_session=invalid-session",
      "Content-Type": "application/json"
    },
    body: "{}"
  });
  assert.equal(response.status, 403);
  assert.match((await response.json()).error, /Origin header required/i);
});

test("cookie-authenticated mutations from an unapproved origin are rejected", async () => {
  const response = await call("/api/partner/apply", {
    method: "POST",
    headers: {
      Cookie: "__Host-fsg_session=invalid-session",
      Origin: "https://attacker.example",
      "Content-Type": "application/json"
    },
    body: "{}"
  });
  assert.equal(response.status, 403);
});

test("declared JSON bodies above 1 MiB are rejected before parsing", async () => {
  const response = await call("/api/partner/apply", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Content-Length": "1048577"
    },
    body: "{}"
  });
  assert.equal(response.status, 400);
});

test("streamed JSON bodies above 1 MiB are rejected", async () => {
  const oversized = " ".repeat(1_048_577);
  const response = await call("/api/partner/apply", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: oversized
  });
  assert.equal(response.status, 400);
});

test("malformed percent-encoded session cookies fail closed without a server error", async () => {
  const response = await call("/api/auth/me", {
    headers: { Cookie: "__Host-fsg_session=%E0%A4%A" }
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).user, null);
});

test("oversized streaming JSON bodies are cancelled as soon as the limit is crossed", async () => {
  let cancelled = false;
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(" ".repeat(1_048_577)));
    },
    cancel() {
      cancelled = true;
    }
  });
  const request = new Request("https://flysmartglobal.pages.dev/api/partner/apply", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: stream,
    duplex: "half"
  });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 400);
  assert.equal(cancelled, true);
});

test("login rejects passwords above the supported 128-character limit before database work", async () => {
  let databaseTouched = false;
  const guardedEnv = {
    ...env,
    DB: {
      prepare() {
        databaseTouched = true;
        throw new Error("database must not be queried for oversized login input");
      }
    }
  };
  const response = await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/auth/login", {
    method: "POST",
    headers: { Origin: env.SITE_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ email: "person@example.test", password: "x".repeat(129) })
  }), guardedEnv);
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "Invalid email or password.");
  assert.equal(databaseTouched, false);
});
