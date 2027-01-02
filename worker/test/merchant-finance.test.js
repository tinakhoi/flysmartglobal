import test from "node:test";
import assert from "node:assert/strict";
import { calculateCommissionAmount, handleMerchantFinanceRoutes } from "../src/merchant-finance.js";

const BUSINESS = "00000000-0000-4000-8000-000000000060";
const ORDER = "00000000-0000-4000-8000-000000000063";
const AGREEMENT = "00000000-0000-4000-8000-000000000068";
const CALCULATION = "00000000-0000-4000-8000-000000000069";
const merchantUser = { id: "merchant-user-1", email: "finance@example.test", role: "user" };
const superAdmin = { id: "super-admin-1", email: "admin@example.test", role: "super_admin" };

function request(path, method, body) {
  return new Request("https://flysmartglobal.pages.dev" + path, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

function makeEnv({
  member = { member_role: "finance", status: "active" },
  order = {
    id: ORDER, business_id: BUSINESS, status: "completed", currency: "MXN",
    subtotal_minor: 250000, merchant_payment_option: "cash_at_store",
    merchant_payment_status: "unconfirmed", merchant_payment_method: null,
    merchant_payment_reference: "", merchant_payment_confirmed_by: null,
    merchant_payment_confirmed_at: null, completed_at: "2027-01-01T12:00:00.000Z",
    updated_at: "2027-01-01T12:00:00.000Z"
  },
  agreement = null,
  calculation = null,
  business = { id: BUSINESS, lifecycle_status: "approved" }
} = {}) {
  const state = { member, order: { ...order }, agreement, calculation, business, audit: [], paymentEvents: [], calculationEvents: [], agreementEvents: [] };
  const env = { DB: {
    prepare(sql) {
      const stmt = {
        sql, params: [],
        bind(...params) { this.params = params; return this; },
        async first() {
          if (sql.includes("SELECT member_role,status FROM business_members")) return state.member;
          if (sql.includes("FROM orders WHERE id=? AND business_id=?")) return state.order?.id === this.params[0] && state.order?.business_id === this.params[1] ? state.order : null;
          if (sql.includes("FROM orders WHERE id=?")) return state.order?.id === this.params[0] ? state.order : null;
          if (sql.includes("FROM commission_agreements WHERE business_id=?")) return state.agreement;
          if (sql.includes("FROM commission_agreements WHERE id=?")) return state.agreement?.id === this.params[0] ? state.agreement : null;
          if (sql.includes("FROM commission_calculations WHERE order_id=?")) return state.calculation?.order_id === this.params[0] ? state.calculation : null;
          if (sql.includes("FROM commission_calculations WHERE id=?")) return state.calculation?.id === this.params[0] ? state.calculation : null;
          if (sql.includes("FROM businesses WHERE id=?")) return state.business?.id === this.params[0] ? state.business : null;
          return null;
        },
        async all() {
          if (sql.includes("FROM commission_agreements")) return { results: state.agreement ? [state.agreement] : [] };
          if (sql.includes("FROM commission_calculations")) return { results: state.calculation ? [state.calculation] : [] };
          return { results: [] };
        },
        async run() {
          if (sql.includes("INSERT OR IGNORE INTO commission_calculations")) {
            if (!state.calculation) {
              const p = this.params;
              if (sql.includes("'awaiting_agreement'")) {
                state.calculation = { id: p[0], order_id: p[1], business_id: p[2], agreement_id: null, currency: p[3], eligible_base_minor: p[4], commission_minor: null, status: "awaiting_agreement", calculation_snapshot_json: p[5], calculated_at: null };
              } else if (sql.includes("'review_required'")) {
                state.calculation = { id: p[0], order_id: p[1], business_id: p[2], agreement_id: p[3], currency: p[4], eligible_base_minor: p[5], commission_minor: null, status: "review_required", calculation_snapshot_json: p[6], calculated_at: null };
              } else {
                state.calculation = { id: p[0], order_id: p[1], business_id: p[2], agreement_id: p[3], currency: p[4], eligible_base_minor: p[5], commission_minor: p[6], status: "calculated", calculation_snapshot_json: p[7], calculated_at: "2027-01-01T12:01:00.000Z" };
              }
              return { success: true, meta: { changes: 1 } };
            }
            return { success: true, meta: { changes: 0 } };
          }
          if (sql.includes("UPDATE commission_calculations")) {
            const p = this.params;
            if (state.calculation && ["awaiting_agreement", "review_required"].includes(state.calculation.status)) {
              state.calculation = { ...state.calculation, agreement_id: p[0], commission_minor: p[1] ?? null, status: sql.includes("status='calculated'") ? "calculated" : "review_required", calculation_snapshot_json: p[2] ?? p[1], calculated_at: sql.includes("status='calculated'") ? "2027-01-01T12:01:00.000Z" : null };
              return { success: true, meta: { changes: 1 } };
            }
            return { success: true, meta: { changes: 0 } };
          }
          if (sql.includes("INSERT INTO audit_logs")) state.audit.push(this.params);
          if (sql.includes("INSERT INTO merchant_payment_events")) state.paymentEvents.push(this.params);
          if (sql.includes("INSERT INTO commission_calculation_events")) state.calculationEvents.push(this.params);
          if (sql.includes("INSERT INTO commission_agreement_events")) state.agreementEvents.push(this.params);
          if (sql.includes("INSERT INTO commission_agreements")) {
            const p = this.params;
            state.agreement = { id: p[0], business_id: p[1], currency: p[2], calculation_model: p[3], rate_bps: p[4], fixed_fee_minor: p[5], minimum_fee_minor: p[6], maximum_fee_minor: p[7], effective_from: p[8], effective_to: p[9], status: "draft" };
          }
          if (sql.includes("UPDATE commission_agreements")) {
            state.agreement = { ...state.agreement, status: "active" };
          }
          return { success: true, meta: { changes: 1 } };
        }
      };
      return stmt;
    },
    async batch(statements) {
      const p = statements[0].params;
      state.order = {
        ...state.order, merchant_payment_status: "confirmed",
        merchant_payment_method: p[0], merchant_payment_reference: p[1],
        merchant_payment_confirmed_by: p[2], merchant_payment_confirmed_at: p[3],
        updated_at: p[3]
      };
      state.paymentEvents.push(statements[1].params);
      return statements.map(() => ({ success: true, meta: { changes: 1 } }));
    }
  }};
  return { env, state };
}

test("commission percentage, fixed and combined models use integer minor units", () => {
  assert.equal(calculateCommissionAmount({ eligibleBaseMinor: 10000, calculationModel: "percentage", rateBps: 500 }), 500);
  assert.equal(calculateCommissionAmount({ eligibleBaseMinor: 10000, calculationModel: "fixed", fixedFeeMinor: 250 }), 250);
  assert.equal(calculateCommissionAmount({ eligibleBaseMinor: 10000, calculationModel: "percentage_plus_fixed", rateBps: 500, fixedFeeMinor: 100 }), 600);
});

test("commission rounding is deterministic and min/max bounds are applied", () => {
  assert.equal(calculateCommissionAmount({ eligibleBaseMinor: 1, calculationModel: "percentage", rateBps: 5000 }), 1);
  assert.equal(calculateCommissionAmount({ eligibleBaseMinor: 10000, calculationModel: "percentage", rateBps: 100, minimumFeeMinor: 200 }), 200);
  assert.equal(calculateCommissionAmount({ eligibleBaseMinor: 10000, calculationModel: "percentage", rateBps: 5000, maximumFeeMinor: 3000 }), 3000);
});

test("commission rejects invalid rates, unsafe values and fees above the eligible order base", () => {
  assert.throws(() => calculateCommissionAmount({ eligibleBaseMinor: 1000, calculationModel: "percentage", rateBps: 10001 }), /basis points/);
  assert.throws(() => calculateCommissionAmount({ eligibleBaseMinor: -1, calculationModel: "fixed", fixedFeeMinor: 1 }), /minor units/);
  assert.throws(() => calculateCommissionAmount({ eligibleBaseMinor: 100, calculationModel: "fixed", fixedFeeMinor: 101 }), /cannot exceed/);
  assert.throws(() => calculateCommissionAmount({ eligibleBaseMinor: 100, calculationModel: "percentage", rateBps: 100, minimumFeeMinor: 101 }), /cannot exceed/);
});

test("only active finance members can confirm direct merchant payment after order completion", async () => {
  const { env, state } = makeEnv({ member: { member_role: "staff", status: "active" } });
  const response = await handleMerchantFinanceRoutes({
    request: request(`/api/merchant/businesses/${BUSINESS}/orders/${ORDER}/payment-confirmation`, "POST", { method: "cash_at_store" }),
    env, path: `/api/merchant/businesses/${BUSINESS}/orders/${ORDER}/payment-confirmation`, method: "POST", user: merchantUser, headers: {}
  });
  assert.equal(response.status, 403);
  assert.equal(state.order.merchant_payment_status, "unconfirmed");
});

test("merchant payment confirmation is idempotent and creates an awaiting-agreement commission record without processing funds", async () => {
  const { env, state } = makeEnv();
  const path = `/api/merchant/businesses/${BUSINESS}/orders/${ORDER}/payment-confirmation`;
  const input = { method: "cash_at_store", reference: "" };
  const first = await handleMerchantFinanceRoutes({ request: request(path, "POST", input), env, path, method: "POST", user: merchantUser, headers: {} });
  const body = await first.json();
  assert.equal(first.status, 200);
  assert.equal(body.created, true);
  assert.equal(body.paymentProcessedByFsg, false);
  assert.equal(body.merchantPaymentStatus, "confirmed");
  assert.equal(body.commission.status, "awaiting_agreement");
  assert.equal(state.order.merchant_payment_status, "confirmed");
  assert.equal(state.calculation.status, "awaiting_agreement");
  assert.equal(state.paymentEvents.length, 1);

  const second = await handleMerchantFinanceRoutes({ request: request(path, "POST", input), env, path, method: "POST", user: merchantUser, headers: {} });
  const secondBody = await second.json();
  assert.equal(second.status, 200);
  assert.equal(secondBody.created, false);
  assert.equal(state.paymentEvents.length, 1);
});

test("active commission agreement calculates once using the order completion date and currency", async () => {
  const agreement = {
    id: AGREEMENT, business_id: BUSINESS, currency: "MXN", calculation_model: "percentage",
    rate_bps: 500, fixed_fee_minor: 0, minimum_fee_minor: 0, maximum_fee_minor: null,
    effective_from: "2027-01-01T00:00:00.000Z", effective_to: null, status: "active"
  };
  const { env, state } = makeEnv({ agreement });
  const path = `/api/merchant/businesses/${BUSINESS}/orders/${ORDER}/payment-confirmation`;
  const response = await handleMerchantFinanceRoutes({
    request: request(path, "POST", { method: "cash_at_store" }),
    env, path, method: "POST", user: merchantUser, headers: {}
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.commission.status, "calculated");
  assert.equal(body.commission.commission_minor, 12500);
  assert.equal(state.calculation.status, "calculated");
  assert.equal(state.calculation.agreement_id, AGREEMENT);
});

test("merchant payment confirmation rejects a method different from the customer's selected option", async () => {
  const { env, state } = makeEnv();
  const path = `/api/merchant/businesses/${BUSINESS}/orders/${ORDER}/payment-confirmation`;
  const response = await handleMerchantFinanceRoutes({
    request: request(path, "POST", { method: "bank_transfer_to_merchant", reference: "TXN-1" }),
    env, path, method: "POST", user: merchantUser, headers: {}
  });
  assert.equal(response.status, 400);
  assert.equal(state.order.merchant_payment_status, "unconfirmed");
});

test("merchant payment cannot be confirmed before order completion", async () => {
  const { env } = makeEnv({ order: { ...makeEnv().state.order, status: "ready_for_pickup" } });
  const path = `/api/merchant/businesses/${BUSINESS}/orders/${ORDER}/payment-confirmation`;
  const response = await handleMerchantFinanceRoutes({
    request: request(path, "POST", { method: "cash_at_store" }),
    env, path, method: "POST", user: merchantUser, headers: {}
  });
  assert.equal(response.status, 409);
});

test("only Super Admin can create and activate merchant commission agreements", async () => {
  const { env, state } = makeEnv();
  const path = "/api/admin/merchant/commission-agreements";
  const denied = await handleMerchantFinanceRoutes({
    request: request(path, "POST", { businessId: BUSINESS, currency: "MXN", calculationModel: "percentage", rateBps: 500, effectiveFrom: "2027-01-01T00:00:00.000Z", reason: "Reviewed merchant contract." }),
    env, path, method: "POST", user: { ...merchantUser, role: "admin" }, headers: {}
  });
  assert.equal(denied.status, 403);

  const created = await handleMerchantFinanceRoutes({
    request: request(path, "POST", { businessId: BUSINESS, currency: "MXN", calculationModel: "percentage", rateBps: 500, effectiveFrom: "2027-01-01T00:00:00.000Z", reason: "Reviewed merchant contract." }),
    env, path, method: "POST", user: superAdmin, headers: {}
  });
  const createdBody = await created.json();
  assert.equal(created.status, 201);
  assert.equal(createdBody.status, "draft");
  assert.equal(state.agreement.status, "draft");
});

test("commission terms that exceed the eligible order base are routed to review instead of failing payment confirmation", async () => {
  const agreement = {
    id: AGREEMENT, business_id: BUSINESS, currency: "MXN", calculation_model: "fixed",
    rate_bps: null, fixed_fee_minor: 250001, minimum_fee_minor: 0, maximum_fee_minor: null,
    effective_from: "2027-01-01T00:00:00.000Z", effective_to: null, status: "active"
  };
  const { env, state } = makeEnv({ agreement });
  const path = `/api/merchant/businesses/${BUSINESS}/orders/${ORDER}/payment-confirmation`;
  const response = await handleMerchantFinanceRoutes({
    request: request(path, "POST", { method: "cash_at_store" }),
    env, path, method: "POST", user: merchantUser, headers: {}
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.merchantPaymentStatus, "confirmed");
  assert.equal(body.commission.status, "review_required");
  assert.equal(state.order.merchant_payment_status, "confirmed");
  assert.equal(state.calculation.status, "review_required");
  assert.equal(state.calculation.commission_minor, null);
});

test("bank transfer and merchant POS confirmations require a non-sensitive transaction reference", async () => {
  const { env, state } = makeEnv({ order: { ...makeEnv().state.order, merchant_payment_option: "bank_transfer_to_merchant" } });
  const path = `/api/merchant/businesses/${BUSINESS}/orders/${ORDER}/payment-confirmation`;
  const response = await handleMerchantFinanceRoutes({
    request: request(path, "POST", { method: "bank_transfer_to_merchant", reference: "" }),
    env, path, method: "POST", user: merchantUser, headers: {}
  });
  assert.equal(response.status, 400);
  assert.equal(state.order.merchant_payment_status, "unconfirmed");
});

test("Super Admin can activate a reviewed draft commission agreement with an audit reason", async () => {
  const agreement = {
    id: AGREEMENT, business_id: BUSINESS, currency: "MXN", status: "draft",
    effective_from: "2027-01-01T00:00:00.000Z", effective_to: null
  };
  const { env, state } = makeEnv({ agreement });
  const path = `/api/admin/merchant/commission-agreements/${AGREEMENT}/activate`;
  const response = await handleMerchantFinanceRoutes({
    request: request(path, "POST", { reason: "Merchant contract and fee schedule reviewed." }),
    env, path, method: "POST", user: superAdmin, headers: {}
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.status, "active");
  assert.equal(state.agreement.status, "active");
  assert.equal(state.agreementEvents.length, 1);
});
