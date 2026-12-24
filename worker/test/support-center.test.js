import test from "node:test";
import assert from "node:assert/strict";
import { handleSupportRequest } from "../src/support-center.js";

test("admin support reply sends real line breaks before the ticket reference", async () => {
  const ticketId = "11111111-1111-4111-8111-111111111111";
  const ticket = {
    id: ticketId,
    ticket_number: "FSM-2026-000001",
    customer_email: "traveler@example.test"
  };
  const statements = [];
  const db = {
    prepare(sql) {
      const statement = {
        sql,
        values: [],
        bind(...values) { this.values = values; return this; },
        async first() {
          if (sql.includes("SELECT * FROM support_tickets")) return ticket;
          if (sql.includes("INSERT INTO email_send_usage")) return { send_count: 1 };
          throw new Error("Unexpected first(): " + sql);
        },
        async run() { statements.push({ sql, values: this.values }); return { success: true }; }
      };
      return statement;
    },
    async batch(items) {
      for (const item of items) statements.push({ sql: item.sql, values: item.values });
      return items.map(() => ({ success: true }));
    }
  };
  const env = {
    DB: db,
    RESEND_API_KEY: "test-key",
    FSG_SUPPORT_FROM_EMAIL: "support@example.test"
  };
  const originalFetch = globalThis.fetch;
  let sentEmail;
  globalThis.fetch = async (_url, options) => {
    sentEmail = JSON.parse(options.body);
    return new Response(JSON.stringify({ id: "email_test_1" }), { status: 200 });
  };
  try {
    const response = await handleSupportRequest(
      new Request("https://flysmartglobal.pages.dev/api/admin/support/tickets/" + ticketId + "/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Your request is being reviewed." })
      }),
      env,
      { id: "admin-user-1", role: "admin" }
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).emailStatus, "accepted");
    assert.equal(sentEmail.text, "Your request is being reviewed.\n\nReference: FSM-2026-000001");
    assert.ok(statements.some(x => x.sql.includes("INSERT INTO support_ticket_messages")));
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("public crypto travel inquiry is accepted and stored as a crypto support ticket", async () => {
  const statements = [];
  const db = {
    prepare(sql) {
      const statement = {
        sql, values: [],
        bind(...values) { this.values = values; return this; },
        async first() {
          if (sql.includes("SELECT COUNT(*)")) return { n: 0 };
          if (sql.includes("UPDATE support_ticket_sequence")) return { next_value: 7 };
          if (sql.includes("INSERT INTO email_send_usage")) return { send_count: 1 };
          throw new Error("Unexpected first(): " + sql);
        },
        async run() { statements.push({ sql, values: this.values }); return { success: true }; }
      };
      return statement;
    },
    async batch(items) {
      for (const item of items) statements.push({ sql: item.sql, values: item.values });
      return items.map(() => ({ success: true }));
    }
  };
  const env = { DB: db, RESEND_API_KEY: "test-key", FSG_SUPPORT_FROM_EMAIL: "support@example.test" };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ id: "email_crypto_test" }), { status: 200 });
  try {
    const response = await handleSupportRequest(new Request("https://flysmartglobal.pages.dev/api/support/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.10" },
      body: JSON.stringify({
        fullName: "Traveler", email: "traveler@example.test", country: "MX", language: "en",
        category: "crypto", subject: "Crypto travel provider question",
        message: "Which crypto-friendly travel providers can I access?", consent: true, details: {}
      })
    }), env, null);
    const body = await response.json();
    assert.equal(response.status, 201);
    assert.equal(body.ok, true);
    assert.equal(body.emailStatus, "accepted");
    const ticketInsert = statements.find(x => x.sql.includes("INSERT INTO support_tickets"));
    assert.ok(ticketInsert);
    assert.equal(ticketInsert.values[7], "crypto");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


function supportDbForEmailTests() {
  const statements = [];
  const db = {
    prepare(sql) {
      const statement = {
        sql, values: [],
        bind(...values) { this.values = values; return this; },
        async first() {
          if (sql.includes("SELECT COUNT(*)")) return { n: 0 };
          if (sql.includes("UPDATE support_ticket_sequence")) return { next_value: 8 };
          if (sql.includes("INSERT INTO email_send_usage")) return { send_count: 1 };
          throw new Error("Unexpected first(): " + sql);
        },
        async run() { statements.push({ sql, values: this.values }); return { success: true }; }
      };
      return statement;
    },
    async batch(items) {
      for (const item of items) statements.push({ sql: item.sql, values: item.values });
      return items.map(() => ({ success: true }));
    }
  };
  return { db, statements };
}

function publicSupportRequest() {
  return new Request("https://flysmartglobal.pages.dev/api/support/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.11" },
    body: JSON.stringify({
      fullName: "Traveler", email: "traveler@example.test", country: "MX", language: "en",
      category: "general", subject: "Help request", message: "Please help with my trip.",
      consent: true, details: {}
    })
  });
}

test("public support ticket is saved truthfully when email is not configured", async () => {
  const { db, statements } = supportDbForEmailTests();
  const response = await handleSupportRequest(publicSupportRequest(), { DB: db }, null);
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.ok, true);
  assert.match(body.ticketId, /^FSM-\d{4}-\d{6}$/);
  assert.equal(body.emailStatus, "not_configured");
  assert.equal(body.adminNotificationStatus, "not_configured");
  assert.ok(statements.some(x => x.sql.includes("INSERT INTO support_tickets")));
  assert.ok(!JSON.stringify(body).includes("RESEND_API_KEY"));
});

test("public support ticket reports provider email failures without losing the ticket", async () => {
  const { db, statements } = supportDbForEmailTests();
  const env = {
    DB: db,
    RESEND_API_KEY: "test-secret-never-return-this",
    FSG_SUPPORT_FROM_EMAIL: "support@example.test",
    FSG_SUPPORT_ADMIN_EMAIL: "admin@example.test"
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("provider unavailable", { status: 503 });
  try {
    const response = await handleSupportRequest(publicSupportRequest(), env, null);
    const body = await response.json();
    assert.equal(response.status, 201);
    assert.equal(body.ok, true);
    assert.equal(body.emailStatus, "failed");
    assert.equal(body.adminNotificationStatus, "failed");
    assert.ok(statements.some(x => x.sql.includes("INSERT INTO support_tickets")));
    assert.ok(!JSON.stringify(body).includes("test-secret-never-return-this"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("public support ticket tracks customer and admin email outcomes independently", async () => {
  const { db } = supportDbForEmailTests();
  const env = {
    DB: db,
    RESEND_API_KEY: "test-key",
    FSG_SUPPORT_FROM_EMAIL: "support@example.test",
    FSG_SUPPORT_ADMIN_EMAIL: "admin@example.test"
  };
  const originalFetch = globalThis.fetch;
  const attemptedRecipients = [];
  globalThis.fetch = async (_url, options) => {
    const payload = JSON.parse(options.body);
    attemptedRecipients.push(payload.to[0]);
    return payload.to[0] === "admin@example.test"
      ? new Response(JSON.stringify({ id: "admin-accepted" }), { status: 200 })
      : new Response("customer mailbox rejected", { status: 400 });
  };
  try {
    const response = await handleSupportRequest(publicSupportRequest(), env, null);
    const body = await response.json();
    assert.equal(response.status, 201);
    assert.equal(body.adminNotificationStatus, "accepted");
    assert.equal(body.emailStatus, "failed");
    assert.deepEqual(attemptedRecipients, ["admin@example.test", "traveler@example.test"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("support administration rejects unauthenticated access before querying ticket data", async () => {
  let databaseTouched = false;
  const env = {
    DB: {
      prepare() {
        databaseTouched = true;
        throw new Error("Unauthorized request must not query support data");
      }
    }
  };
  const response = await handleSupportRequest(
    new Request("https://flysmartglobal.pages.dev/api/admin/support/tickets", { method: "GET" }),
    env,
    null
  );
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, "Administrator access required.");
  assert.equal(databaseTouched, false);
});

test("admin support reply is retained and marked failed when the email provider is unavailable", async () => {
  const ticketId = "22222222-2222-4222-8222-222222222222";
  const ticket = { id: ticketId, ticket_number: "FSM-2026-000002", customer_email: "traveler@example.test" };
  const statements = [];
  const db = {
    prepare(sql) {
      const statement = {
        sql, values: [],
        bind(...values) { this.values = values; return this; },
        async first() {
          if (sql.includes("SELECT * FROM support_tickets")) return ticket;
          if (sql.includes("INSERT INTO email_send_usage")) return { send_count: 2 };
          throw new Error("Unexpected first(): " + sql);
        },
        async run() { statements.push({ sql, values: this.values }); return { success: true }; }
      };
      return statement;
    },
    async batch(items) {
      for (const item of items) statements.push({ sql: item.sql, values: item.values });
      return items.map(() => ({ success: true }));
    }
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("provider unavailable", { status: 503 });
  try {
    const response = await handleSupportRequest(
      new Request("https://flysmartglobal.pages.dev/api/admin/support/tickets/" + ticketId + "/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "We are reviewing your request." })
      }),
      { DB: db, RESEND_API_KEY: "test-key", FSG_SUPPORT_FROM_EMAIL: "support@example.test" },
      { id: "admin-user-2", role: "admin" }
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).emailStatus, "failed");
    assert.ok(statements.some(x => x.sql.includes("INSERT INTO support_ticket_messages") && x.values.includes("We are reviewing your request.")));
    assert.ok(statements.some(x => x.sql.includes("UPDATE support_ticket_messages SET email_status=?") && x.values[0] === "failed"));
    assert.ok(statements.some(x => x.sql.includes("UPDATE support_tickets SET status='waiting_customer'")));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
