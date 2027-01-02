const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
});
const fail = (message, status = 400, headers = {}) => json({ ok: false, error: message }, status, headers);
const id = () => crypto.randomUUID();
const text = (value, max = 160) => typeof value === "string" ? value.trim().slice(0, max) : "";
const uuid = value => /^[0-9a-fA-F-]{36}$/.test(value || "");
const currencyCode = value => /^[A-Z]{3}$/.test(value || "");
const financeRoles = new Set(["owner", "authorized_representative", "manager", "finance"]);

export function calculateCommissionAmount({
  eligibleBaseMinor, calculationModel, rateBps = null, fixedFeeMinor = 0,
  minimumFeeMinor = 0, maximumFeeMinor = null
}) {
  const base = Number(eligibleBaseMinor);
  const fixed = Number(fixedFeeMinor);
  const minimum = Number(minimumFeeMinor);
  const maximum = maximumFeeMinor == null ? null : Number(maximumFeeMinor);
  if (!Number.isSafeInteger(base) || base < 0 ||
      !Number.isSafeInteger(fixed) || fixed < 0 ||
      !Number.isSafeInteger(minimum) || minimum < 0 ||
      (maximum !== null && (!Number.isSafeInteger(maximum) || maximum < minimum))) {
    throw new RangeError("Commission amounts must be non-negative safe integer minor units.");
  }
  let percentage = 0;
  if (calculationModel === "percentage" || calculationModel === "percentage_plus_fixed") {
    const bps = Number(rateBps);
    if (!Number.isInteger(bps) || bps < 0 || bps > 10000) throw new RangeError("Commission rate must be between 0 and 10000 basis points.");
    percentage = Number((BigInt(base) * BigInt(bps) + 5000n) / 10000n);
  } else if (calculationModel !== "fixed") {
    throw new TypeError("Unsupported commission calculation model.");
  }
  if (calculationModel === "fixed" && fixed <= 0) throw new RangeError("A fixed commission must be greater than zero.");
  let amount = percentage + (calculationModel === "percentage" ? 0 : fixed);
  if (!Number.isSafeInteger(amount)) throw new RangeError("Commission exceeds supported safe integer limits.");
  amount = Math.max(amount, minimum);
  if (maximum !== null) amount = Math.min(amount, maximum);
  if (amount > base) throw new RangeError("Commission cannot exceed the eligible completed-order base.");
  return amount;
}

async function membership(env, businessId, userId) {
  return env.DB.prepare(
    "SELECT member_role,status FROM business_members WHERE business_id=? AND user_id=?"
  ).bind(businessId, userId).first();
}

async function audit(env, user, action, targetId, details = {}) {
  await env.DB.prepare(
    "INSERT INTO audit_logs(id,actor_user_id,action,target_type,target_id,details_json) VALUES(?,?,?,?,?,?)"
  ).bind(id(), user.id, action, "merchant_finance", targetId, JSON.stringify(details)).run();
}

async function recordCalculationEvent(env, calculationId, actor, eventType, details = {}) {
  await env.DB.prepare(
    "INSERT INTO commission_calculation_events(id,calculation_id,actor_user_id,event_type,details_json) VALUES(?,?,?,?,?)"
  ).bind(id(), calculationId, actor?.id || null, eventType, JSON.stringify(details)).run();
}

async function calculateForOrder(env, order, actor) {
  if (!order || order.status !== "completed") return { status: "awaiting_order_completion" };
  if (order.merchant_payment_status !== "confirmed") return { status: "awaiting_merchant_payment_confirmation" };
  const existing = await env.DB.prepare(
    "SELECT id,order_id,business_id,agreement_id,currency,eligible_base_minor,commission_minor,status,calculation_snapshot_json,calculated_at FROM commission_calculations WHERE order_id=?"
  ).bind(order.id).first();
  if (existing?.status === "calculated" || existing?.status === "reversed") return existing;

  const effectiveAt = String(order.completed_at || order.updated_at || new Date().toISOString());
  const agreement = await env.DB.prepare(
    "SELECT id,business_id,currency,calculation_model,rate_bps,fixed_fee_minor,minimum_fee_minor,maximum_fee_minor,effective_from,effective_to,status " +
    "FROM commission_agreements WHERE business_id=? AND currency=? AND status='active' AND effective_from<=? " +
    "AND (effective_to IS NULL OR effective_to>?) ORDER BY effective_from DESC LIMIT 1"
  ).bind(order.business_id, order.currency, effectiveAt, effectiveAt).first();

  const base = Number(order.subtotal_minor);
  if (!Number.isSafeInteger(base) || base < 0) throw new RangeError("Order commission base is invalid.");
  const calculationId = existing?.id || id();
  if (!agreement) {
    const snapshot = JSON.stringify({
      status: "awaiting_agreement",
      reason: "NO_ACTIVE_AGREEMENT_FOR_ORDER_COMPLETION_DATE",
      orderId: order.id,
      businessId: order.business_id,
      currency: order.currency,
      eligibleBaseMinor: base,
      orderCompletedAt: effectiveAt,
      paymentConfirmedByMerchant: true,
      paymentProcessedByFsg: false
    });
    if (!existing) {
      const inserted = await env.DB.prepare(
        "INSERT OR IGNORE INTO commission_calculations(id,order_id,business_id,currency,eligible_base_minor,commission_minor,status,calculation_snapshot_json,created_by) VALUES(?,?,?,?,?,NULL,'awaiting_agreement',?,?)"
      ).bind(calculationId, order.id, order.business_id, order.currency, base, snapshot, actor?.id || null).run();
      const saved = await env.DB.prepare(
        "SELECT id,order_id,business_id,agreement_id,currency,eligible_base_minor,commission_minor,status,calculation_snapshot_json,calculated_at FROM commission_calculations WHERE order_id=?"
      ).bind(order.id).first();
      if (Number(inserted?.meta?.changes || 0) === 1 && saved) await recordCalculationEvent(env, saved.id, actor, "awaiting_agreement", { orderId: order.id });
      return saved || { id: calculationId, order_id: order.id, status: "awaiting_agreement" };
    }
    return existing;
  }

  let commission;
  try {
    commission = calculateCommissionAmount({
      eligibleBaseMinor: base,
      calculationModel: agreement.calculation_model,
      rateBps: agreement.rate_bps,
      fixedFeeMinor: agreement.fixed_fee_minor,
      minimumFeeMinor: agreement.minimum_fee_minor,
      maximumFeeMinor: agreement.maximum_fee_minor
    });
  } catch (error) {
    const snapshot = JSON.stringify({
      status: "review_required",
      reason: text(error?.message || "Commission terms require review.", 240),
      orderId: order.id, businessId: order.business_id, currency: order.currency,
      eligibleBaseMinor: base, agreementId: agreement.id, orderCompletedAt: effectiveAt,
      paymentProcessedByFsg: false
    });
    let changed = false;
    if (existing) {
      const updated = await env.DB.prepare(
        "UPDATE commission_calculations SET agreement_id=?,status='review_required',commission_minor=NULL,calculation_snapshot_json=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status IN ('awaiting_agreement','review_required')"
      ).bind(agreement.id, snapshot, existing.id).run();
      changed = Number(updated?.meta?.changes || 0) === 1;
    } else {
      const inserted = await env.DB.prepare(
        "INSERT OR IGNORE INTO commission_calculations(id,order_id,business_id,agreement_id,currency,eligible_base_minor,commission_minor,status,calculation_snapshot_json,created_by) VALUES(?,?,?,?,?,?,NULL,'review_required',?,?)"
      ).bind(calculationId, order.id, order.business_id, agreement.id, order.currency, base, snapshot, actor?.id || null).run();
      changed = Number(inserted?.meta?.changes || 0) === 1;
    }
    const saved = await env.DB.prepare(
      "SELECT id,order_id,business_id,agreement_id,currency,eligible_base_minor,commission_minor,status,calculation_snapshot_json,calculated_at FROM commission_calculations WHERE order_id=?"
    ).bind(order.id).first();
    if (changed && saved) await recordCalculationEvent(env, saved.id, actor, "review_required", { agreementId: agreement.id, reason: text(error?.message || "Terms require review.", 240) });
    return saved;
  }
  const snapshot = JSON.stringify({
    orderId: order.id,
    businessId: order.business_id,
    currency: order.currency,
    eligibleBaseMinor: base,
    commissionMinor: commission,
    orderCompletedAt: effectiveAt,
    agreement: {
      id: agreement.id,
      calculationModel: agreement.calculation_model,
      rateBps: agreement.rate_bps,
      fixedFeeMinor: agreement.fixed_fee_minor,
      minimumFeeMinor: agreement.minimum_fee_minor,
      maximumFeeMinor: agreement.maximum_fee_minor,
      effectiveFrom: agreement.effective_from,
      effectiveTo: agreement.effective_to
    },
    paymentConfirmation: {
      method: order.merchant_payment_method,
      confirmedAt: order.merchant_payment_confirmed_at,
      confirmedBy: order.merchant_payment_confirmed_by
    },
    paymentProcessedByFsg: false
  });
  if (existing && ["awaiting_agreement", "review_required"].includes(existing.status)) {
    const result = await env.DB.prepare(
      "UPDATE commission_calculations SET agreement_id=?,commission_minor=?,status='calculated',calculation_snapshot_json=?,calculated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status IN ('awaiting_agreement','review_required')"
    ).bind(agreement.id, commission, snapshot, existing.id).run();
    if (Number(result?.meta?.changes || 0) === 1) {
      await recordCalculationEvent(env, existing.id, actor, "calculated", { agreementId: agreement.id, commissionMinor: commission });
    }
  } else if (!existing) {
    const inserted = await env.DB.prepare(
      "INSERT OR IGNORE INTO commission_calculations(id,order_id,business_id,agreement_id,currency,eligible_base_minor,commission_minor,status,calculation_snapshot_json,created_by,calculated_at) VALUES(?,?,?,?,?,?,?,'calculated',?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))"
    ).bind(calculationId, order.id, order.business_id, agreement.id, order.currency, base, commission, snapshot, actor?.id || null).run();
    const saved = await env.DB.prepare(
      "SELECT id,status FROM commission_calculations WHERE order_id=?"
    ).bind(order.id).first();
    if (Number(inserted?.meta?.changes || 0) === 1 && saved?.status === "calculated") {
      await recordCalculationEvent(env, saved.id, actor, "calculated", { agreementId: agreement.id, commissionMinor: commission });
    }
  }
  return env.DB.prepare(
    "SELECT id,order_id,business_id,agreement_id,currency,eligible_base_minor,commission_minor,status,calculation_snapshot_json,calculated_at FROM commission_calculations WHERE order_id=?"
  ).bind(order.id).first();
}

export async function handleMerchantFinanceRoutes({ request, env, path, method, user, headers }) {
  const paymentConfirmation = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/orders\/([0-9a-fA-F-]{36})\/payment-confirmation$/);
  if (paymentConfirmation && method === "POST") {
    const businessId = paymentConfirmation[1], orderId = paymentConfirmation[2];
    const member = await membership(env, businessId, user.id);
    if (!member || member.status !== "active" || !financeRoles.has(member.member_role)) return fail("Merchant finance access denied.", 403, headers);
    const order = await env.DB.prepare(
      "SELECT id,business_id,status,currency,subtotal_minor,merchant_payment_option,merchant_payment_status,merchant_payment_method,merchant_payment_reference,merchant_payment_confirmed_by,merchant_payment_confirmed_at,completed_at,updated_at FROM orders WHERE id=? AND business_id=?"
    ).bind(orderId, businessId).first();
    if (!order) return fail("Order not found.", 404, headers);
    if (order.status !== "completed") return fail("Direct merchant payment can only be confirmed for a completed order.", 409, headers);
    const body = await request.json().catch(() => null);
    const method = text(body?.method, 40);
    const reference = text(body?.reference, 120);
    if (!method || method !== order.merchant_payment_option) return fail("Payment method must match the option selected by the customer at checkout.", 400, headers);
    if (/bank|transfer|pos|card/i.test(method) && !reference) return fail("Enter the merchant's non-sensitive transaction reference for this payment method.", 400, headers);
    if (!/^[A-Za-z0-9._:-]{0,120}$/.test(reference)) return fail("Payment reference contains unsupported characters.", 400, headers);
    if (order.merchant_payment_status === "confirmed") {
      if (order.merchant_payment_method === method && order.merchant_payment_reference === reference) {
        const calculation = await calculateForOrder(env, order, user);
        return json({ ok: true, created: false, merchantPaymentStatus: "confirmed", paymentProcessedByFsg: false, commission: calculation || { status: "awaiting_agreement" } }, 200, headers);
      }
      return fail("Merchant payment was already confirmed; use a separately approved refund or dispute adjustment.", 409, headers);
    }
    if (order.merchant_payment_status !== "unconfirmed") return fail("This merchant payment state requires a separately approved finance review.", 409, headers);
    const now = new Date().toISOString();
    const statements = [
      env.DB.prepare(
        "UPDATE orders SET merchant_payment_status='confirmed',merchant_payment_method=?,merchant_payment_reference=?,merchant_payment_confirmed_by=?,merchant_payment_confirmed_at=?,updated_at=? WHERE id=? AND business_id=? AND status='completed' AND merchant_payment_status='unconfirmed'"
      ).bind(method, reference, user.id, now, orderId, businessId),
      env.DB.prepare(
        "INSERT INTO merchant_payment_events(id,order_id,business_id,actor_user_id,event_type,payment_method,reference,details_json) SELECT ?,?,?,?,'confirmed',?,?,? WHERE changes()=1"
      ).bind(id(), orderId, businessId, user.id, method, reference, JSON.stringify({ paymentProcessedByFsg: false })),
      env.DB.prepare(
        "INSERT INTO order_events(id,order_id,actor_user_id,event_type,details_json) SELECT ?,?,?, 'merchant_payment_confirmed',? WHERE changes()=1"
      ).bind(id(), orderId, user.id, JSON.stringify({ method, reference, paymentProcessedByFsg: false }))
    ];
    const results = await env.DB.batch(statements);
    if (Number(results?.[0]?.meta?.changes || 0) !== 1) return fail("Order payment state changed. Reload before retrying.", 409, headers);
    const confirmedOrder = {
      ...order,
      merchant_payment_status: "confirmed",
      merchant_payment_method: method,
      merchant_payment_reference: reference,
      merchant_payment_confirmed_by: user.id,
      merchant_payment_confirmed_at: now,
      updated_at: now
    };
    const commission = await calculateForOrder(env, confirmedOrder, user);
    await audit(env, user, "marketplace.merchant_payment.confirmed", orderId, { businessId, method, reference, paymentProcessedByFsg: false, commissionStatus: commission?.status || "unknown" });
    return json({
      ok: true, created: true, merchantPaymentStatus: "confirmed", paymentProcessedByFsg: false,
      commission: commission || { status: "awaiting_agreement" },
      notice: "The merchant confirms direct payment received outside FLYSMARTGLOBAL. No customer funds were collected or processed by FLYSMARTGLOBAL."
    }, 200, headers);
  }

  const merchantFinance = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/finance\/commission$/);
  if (merchantFinance && method === "GET") {
    const businessId = merchantFinance[1], member = await membership(env, businessId, user.id);
    if (!member || member.status !== "active" || !financeRoles.has(member.member_role)) return fail("Merchant finance access denied.", 403, headers);
    const [agreements, calculations] = await Promise.all([
      env.DB.prepare("SELECT id,currency,calculation_model,rate_bps,fixed_fee_minor,minimum_fee_minor,maximum_fee_minor,effective_from,effective_to,status,approved_at FROM commission_agreements WHERE business_id=? ORDER BY effective_from DESC LIMIT 100").bind(businessId).all(),
      env.DB.prepare("SELECT id,order_id,currency,eligible_base_minor,commission_minor,status,calculated_at,created_at FROM commission_calculations WHERE business_id=? ORDER BY created_at DESC LIMIT 200").bind(businessId).all()
    ]);
    return json({ ok: true, agreements: agreements.results || [], calculations: calculations.results || [], paymentProcessedByFsg: false }, 200, headers);
  }

  if (path === "/api/admin/merchant/commission-agreements" && method === "GET") {
    if (!["admin", "super_admin"].includes(user.role)) return fail("Administrator access required.", 403, headers);
    const rows = await env.DB.prepare(
      "SELECT a.id,a.business_id,b.display_name AS business_name,a.currency,a.calculation_model,a.rate_bps,a.fixed_fee_minor,a.minimum_fee_minor,a.maximum_fee_minor,a.effective_from,a.effective_to,a.status,a.created_at,a.approved_at FROM commission_agreements a JOIN businesses b ON b.id=a.business_id ORDER BY a.created_at DESC LIMIT 500"
    ).all();
    return json({ ok: true, agreements: rows.results || [] }, 200, headers);
  }

  if (path === "/api/admin/merchant/commission-agreements" && method === "POST") {
    if (user.role !== "super_admin") return fail("Super Admin approval is required to create commission agreements.", 403, headers);
    const body = await request.json().catch(() => null);
    const businessId = text(body?.businessId, 36), currency = text(body?.currency, 3).toUpperCase();
    const model = text(body?.calculationModel, 32);
    const rateBps = body?.rateBps == null ? null : Number(body.rateBps);
    const fixedFeeMinor = Number(body?.fixedFeeMinor ?? 0), minimumFeeMinor = Number(body?.minimumFeeMinor ?? 0);
    const maximumFeeMinor = body?.maximumFeeMinor == null ? null : Number(body.maximumFeeMinor);
    const effectiveFrom = text(body?.effectiveFrom, 40), effectiveTo = body?.effectiveTo == null ? null : text(body.effectiveTo, 40);
    const reason = text(body?.reason, 1000);
    if (!uuid(businessId) || !currencyCode(currency) || !["percentage", "fixed", "percentage_plus_fixed"].includes(model) ||
        !Number.isSafeInteger(fixedFeeMinor) || fixedFeeMinor < 0 ||
        !Number.isSafeInteger(minimumFeeMinor) || minimumFeeMinor < 0 ||
        (maximumFeeMinor !== null && (!Number.isSafeInteger(maximumFeeMinor) || maximumFeeMinor < minimumFeeMinor)) ||
        (model !== "fixed" && (!Number.isInteger(rateBps) || rateBps < 0 || rateBps > 10000)) ||
        (model === "fixed" && (rateBps !== null || fixedFeeMinor <= 0)) ||
        (model === "percentage" && fixedFeeMinor !== 0) ||
        !Number.isFinite(Date.parse(effectiveFrom)) || (effectiveTo && !Number.isFinite(Date.parse(effectiveTo))) ||
        (effectiveTo && effectiveTo <= effectiveFrom) || !reason) return fail("Provide valid commission terms, effective dates and an approval reason.", 400, headers);
    const business = await env.DB.prepare("SELECT id,lifecycle_status FROM businesses WHERE id=?").bind(businessId).first();
    if (!business || business.lifecycle_status !== "approved") return fail("Commission agreements can only be drafted for an approved merchant.", 409, headers);
    const agreementId = id();
    await env.DB.prepare(
      "INSERT INTO commission_agreements(id,business_id,currency,calculation_model,rate_bps,fixed_fee_minor,minimum_fee_minor,maximum_fee_minor,effective_from,effective_to,status,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,'draft',?)"
    ).bind(agreementId, businessId, currency, model, rateBps, fixedFeeMinor, minimumFeeMinor, maximumFeeMinor, new Date(effectiveFrom).toISOString(), effectiveTo ? new Date(effectiveTo).toISOString() : null, user.id).run();
    await env.DB.prepare(
      "INSERT INTO commission_agreement_events(id,agreement_id,actor_user_id,event_type,new_status,reason,details_json) VALUES(?,?,?,'created','draft',?,?)"
    ).bind(id(), agreementId, user.id, reason, JSON.stringify({ currency, model, rateBps, fixedFeeMinor, minimumFeeMinor, maximumFeeMinor, effectiveFrom, effectiveTo })).run();
    await audit(env, user, "marketplace.commission_agreement.created", agreementId, { businessId, currency, model, reason });
    return json({ ok: true, agreementId, status: "draft", note: "Draft only; no commission applies until a Super Admin activates the agreement." }, 201, headers);
  }

  const activateAgreement = path.match(/^\/api\/admin\/merchant\/commission-agreements\/([0-9a-fA-F-]{36})\/activate$/);
  if (activateAgreement && method === "POST") {
    if (user.role !== "super_admin") return fail("Super Admin approval is required to activate a commission agreement.", 403, headers);
    const agreement = await env.DB.prepare("SELECT id,status,business_id,currency,effective_from,effective_to FROM commission_agreements WHERE id=?").bind(activateAgreement[1]).first();
    if (!agreement) return fail("Commission agreement not found.", 404, headers);
    if (agreement.status !== "draft") return fail("Only a draft commission agreement can be activated.", 409, headers);
    const body = await request.json().catch(() => ({})), reason = text(body?.reason, 1000);
    if (!reason) return fail("An approval reason is required.", 400, headers);
    const result = await env.DB.prepare(
      "UPDATE commission_agreements SET status='active',approved_by=?,approved_at=?,updated_at=? WHERE id=? AND status='draft'"
    ).bind(user.id, new Date().toISOString(), new Date().toISOString(), agreement.id).run();
    if (Number(result?.meta?.changes || 0) !== 1) return fail("Agreement changed during approval. Reload before retrying.", 409, headers);
    await env.DB.prepare(
      "INSERT INTO commission_agreement_events(id,agreement_id,actor_user_id,event_type,previous_status,new_status,reason) VALUES(?,?,?,'activated','draft','active',?)"
    ).bind(id(), agreement.id, user.id, reason).run();
    await audit(env, user, "marketplace.commission_agreement.activated", agreement.id, { businessId: agreement.business_id, currency: agreement.currency, reason });
    return json({ ok: true, agreementId: agreement.id, status: "active" }, 200, headers);
  }

  if (path === "/api/admin/merchant/commission-calculations" && method === "GET") {
    if (!["admin", "super_admin"].includes(user.role)) return fail("Administrator access required.", 403, headers);
    const rows = await env.DB.prepare(
      "SELECT c.id,c.order_id,c.business_id,b.display_name AS business_name,c.agreement_id,c.currency,c.eligible_base_minor,c.commission_minor,c.status,c.calculated_at,c.created_at FROM commission_calculations c JOIN businesses b ON b.id=c.business_id ORDER BY c.created_at DESC LIMIT 500"
    ).all();
    return json({ ok: true, calculations: rows.results || [], paymentProcessedByFsg: false }, 200, headers);
  }

  const recalculate = path.match(/^\/api\/admin\/merchant\/commission-calculations\/([0-9a-fA-F-]{36})\/recalculate$/);
  if (recalculate && method === "POST") {
    if (user.role !== "super_admin") return fail("Super Admin approval is required to recalculate commission.", 403, headers);
    const calculation = await env.DB.prepare(
      "SELECT id,order_id,status FROM commission_calculations WHERE id=?"
    ).bind(recalculate[1]).first();
    if (!calculation) return fail("Commission calculation not found.", 404, headers);
    if (!["awaiting_agreement", "review_required"].includes(calculation.status)) return fail("Only calculations awaiting an agreement or manual review can be recalculated.", 409, headers);
    const order = await env.DB.prepare(
      "SELECT id,business_id,status,currency,subtotal_minor,merchant_payment_status,merchant_payment_method,merchant_payment_confirmed_by,merchant_payment_confirmed_at,completed_at,updated_at FROM orders WHERE id=?"
    ).bind(calculation.order_id).first();
    if (!order) return fail("Order not found.", 404, headers);
    const result = await calculateForOrder(env, order, user);
    return json({ ok: true, commission: result || { status: "awaiting_agreement" } }, 200, headers);
  }

  return null;
}
