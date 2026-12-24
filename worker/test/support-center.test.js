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
