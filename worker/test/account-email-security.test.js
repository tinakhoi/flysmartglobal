import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const ORIGIN = "https://staging.example.test";
const SECRET = "test-only-session-secret-with-at-least-32-bytes";
const token = "a".repeat(64);
async function sha(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
function createDb({ first = () => null } = {}) {
  const statements = [];
  const batches = [];
  return {
    statements, batches,
    prepare(sql) {
      const statement = {
        sql, params: [],
        bind(...params) { this.params = params; return this; },
        async first() { return first(this.sql, this.params); },
        async all() { return { results: [] }; },
        async run() { statements.push({ sql: this.sql, params: this.params }); return { success: true, meta: { changes: 1 } }; }
      };
      return statement;
    },
    async batch(items) {
      batches.push(items.map(item => ({ sql: item.sql, params: item.params })));
      return items.map(() => ({ success: true, meta: { changes: 1 } }));
    }
  };
}
function envFor(DB) {
  return { DB, SITE_ORIGIN: ORIGIN, SESSION_SECRET: SECRET };
}
function post(path, payload) {
  return new Request(ORIGIN + path, {
    method: "POST",
    headers: { Origin: ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

test("registration creates an unverified account without creating a session when mail is not configured", async () => {
  let insertedUser = null;
  const db = createDb({ first: (sql) => sql.includes("SELECT COUNT(*) AS n FROM auth_attempts") ? { n: 0 } : null });
  const originalPrepare = db.prepare.bind(db);
  db.prepare = sql => {
    const statement = originalPrepare(sql);
    const originalRun = statement.run.bind(statement);
    statement.run = async () => {
      if (sql.includes("INSERT INTO users")) insertedUser = statement.params;
      return originalRun();
    };
    return statement;
  };
  const response = await worker.fetch(post("/api/auth/register", { email: "new-user@example.test", password: "a-long-test-password-123" }), envFor(db));
  const data = await response.json();
  assert.equal(response.status, 202);
  assert.equal(data.verificationRequired, true);
  assert.match(data.message, /check your inbox/i);
  assert.ok(insertedUser, "user record should be created");
  assert.ok(db.statements.some(x => x.sql.includes("INSERT INTO account_action_tokens")));
  assert.equal(db.statements.some(x => x.sql.includes("INSERT INTO sessions")), false);
  assert.equal(response.headers.get("Set-Cookie"), null);
});

test("registration response does not reveal whether an email is already registered", async () => {
  const newDb = createDb({ first: sql => sql.includes("SELECT COUNT(*) AS n FROM auth_attempts") ? { n: 0 } : null });
  const newResponse = await worker.fetch(post("/api/auth/register", { email: "same@example.test", password: "a-long-test-password-123" }), envFor(newDb));
  const duplicateDb = createDb({ first: sql => sql.includes("SELECT COUNT(*) AS n FROM auth_attempts") ? { n: 0 }
    : sql.includes("SELECT id,email,email_verified_at FROM users") ? { id: "existing-user", email: "same@example.test", email_verified_at: null } : null });
  const originalPrepare = duplicateDb.prepare.bind(duplicateDb);
  duplicateDb.prepare = sql => {
    const statement = originalPrepare(sql);
    const originalRun = statement.run.bind(statement);
    statement.run = async () => {
      if (sql.includes("INSERT INTO users")) throw new Error("UNIQUE constraint failed: users.email");
      return originalRun();
    };
    return statement;
  };
  const duplicateResponse = await worker.fetch(post("/api/auth/register", { email: "same@example.test", password: "a-long-test-password-123" }), envFor(duplicateDb));
  assert.equal(newResponse.status, 202);
  assert.equal(duplicateResponse.status, 202);
  assert.deepEqual(await newResponse.json(), await duplicateResponse.json());
  assert.ok(duplicateDb.statements.some(x => x.sql.includes("INSERT INTO account_action_tokens")));
});

test("email verification rejects malformed and expired tokens without changing the account", async () => {
  const db = createDb();
  const env = envFor(db);
  const malformed = await worker.fetch(post("/api/auth/verify-email", { token: "not-a-token" }), env);
  assert.equal(malformed.status, 400);
  const expiredDb = createDb({ first: sql => sql.includes("FROM account_action_tokens t JOIN users") ? null : null });
  const expired = await worker.fetch(post("/api/auth/verify-email", { token }), envFor(expiredDb));
  assert.equal(expired.status, 400);
  assert.equal(expiredDb.batches.length, 0);
});

test("valid email verification consumes the token and marks the account verified", async () => {
  const hash = await sha(token);
  const db = createDb({ first: (sql, params) => sql.includes("FROM account_action_tokens t JOIN users") && params[0] === hash
    ? { id: "action-1", user_id: "user-1" } : null });
  const response = await worker.fetch(post("/api/auth/verify-email", { token }), envFor(db));
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.verified, true);
  assert.equal(db.batches.length, 1);
  assert.ok(db.batches[0].some(x => x.sql.includes("UPDATE account_action_tokens SET used_at")));
  assert.ok(db.batches[0].some(x => x.sql.includes("UPDATE users SET email_verified_at")));
  assert.ok(db.statements.some(x => x.sql.includes("INSERT INTO audit_logs")));
});

test("valid password reset changes credentials, revokes all sessions and consumes outstanding reset tokens", async () => {
  const hash = await sha(token);
  const db = createDb({ first: (sql, params) => sql.includes("FROM account_action_tokens WHERE purpose='reset_password'") && params[0] === hash
    ? { id: "reset-1", user_id: "user-1" } : null });
  const response = await worker.fetch(post("/api/auth/reset-password", { token, password: "another-long-password-456" }), envFor(db));
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Set-Cookie"), /Max-Age=0/);
  assert.match(data.message, /Password updated/);
  assert.equal(db.batches.length, 1);
  assert.ok(db.batches[0].some(x => x.sql.includes("UPDATE users SET password_hash")));
  assert.ok(db.batches[0].some(x => x.sql.includes("UPDATE sessions SET expires_at") && x.params[0] === "user-1"));
  assert.ok(db.batches[0].some(x => x.sql.includes("UPDATE account_action_tokens SET used_at") && x.params[0] === "user-1"));
});

test("password-reset response does not reveal whether an email address exists", async () => {
  const missingDb = createDb({ first: sql => sql.includes("SELECT COUNT(*) AS n FROM auth_attempts") ? { n: 0 } : null });
  const existingDb = createDb({ first: sql => sql.includes("SELECT COUNT(*) AS n FROM auth_attempts") ? { n: 0 }
    : sql.includes("SELECT id,email,email_verified_at FROM users") ? { id: "user-1", email: "known@example.test", email_verified_at: "2026-12-01T00:00:00.000Z" } : null });
  const missing = await worker.fetch(post("/api/auth/request-password-reset", { email: "missing@example.test" }), envFor(missingDb));
  const existing = await worker.fetch(post("/api/auth/request-password-reset", { email: "known@example.test" }), envFor(existingDb));
  assert.equal(missing.status, 200);
  assert.equal(existing.status, 200);
  assert.deepEqual(await missing.json(), await existing.json());
});

test("login refuses a correct password until the account email is verified", async () => {
  const password = "a-long-test-password-123";
  const saltBytes = new Uint8Array(16).fill(7);
  const salt = Buffer.from(saltBytes).toString("base64url");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: saltBytes, iterations: 210000, hash: "SHA-256" }, key, 256);
  const passwordHash = Buffer.from(bits).toString("base64url");
  const db = createDb({
    first: (sql) => {
      if (sql.includes("SELECT COUNT(*) AS n FROM auth_attempts")) return { n: 0 };
      if (sql.includes("SELECT id,email,password_hash,password_salt,role,status,email_verified_at FROM users")) {
        return { id: "unverified-user", email: "pending@example.test", password_hash: passwordHash, password_salt: salt, role: "user", status: "active", email_verified_at: null };
      }
      return null;
    }
  });
  const response = await worker.fetch(post("/api/auth/login", { email: "pending@example.test", password }), envFor(db));
  const data = await response.json();
  assert.equal(response.status, 403);
  assert.match(data.error, /verify your email/i);
  assert.equal(db.statements.some(x => x.sql.includes("INSERT INTO sessions")), false);
  assert.equal(response.headers.get("Set-Cookie"), null);
});
