const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
});
const fail = (message, status = 400, headers = {}, code) => json({ ok: false, error: message, ...(code ? { code } : {}) }, status, headers);
const id = () => crypto.randomUUID();
const text = (value, max = 180) => typeof value === "string" ? value.trim().slice(0, max) : "";
const uuid = value => /^[0-9a-fA-F-]{36}$/.test(value || "");
const currencyCode = value => /^[A-Z]{3}$/.test(value || "");
const financeRoles = new Set(["owner", "authorized_representative", "manager", "finance"]);

function isoDate(value) {
  if (typeof value !== "string" || !value.trim() || !Number.isFinite(Date.parse(value))) return null;
  return new Date(value).toISOString();
}

async function membership(env, businessId, userId) {
  return env.DB.prepare(
    "SELECT member_role,status FROM business_members WHERE business_id=? AND user_id=?"
  ).bind(businessId, userId).first();
}

async function audit(env, user, action, targetId, details = {}) {
  await env.DB.prepare(
    "INSERT INTO audit_logs(id,actor_user_id,action,target_type,target_id,details_json) VALUES(?,?,?,?,?,?)"
  ).bind(id(), user.id, action, "merchant_statement", targetId, JSON.stringify(details)).run();
}

async function event(env, table, eventId, targetId, user, eventType, reason, details = {}) {
  const targetColumn = table === "merchant_statement_events" ? "statement_id" : "invoice_id";
  await env.DB.prepare(
    `INSERT INTO ${table}(id,${targetColumn},actor_user_id,event_type,reason,details_json) VALUES(?,?,?,?,?,?)`
  ).bind(eventId, targetId, user?.id || null, eventType, reason || null, JSON.stringify(details)).run();
}

export function summarizeLines(calculations, adjustments) {
  const commissionTotal = calculations.reduce((sum, row) => sum + Number(row.commission_minor), 0);
  const adjustmentDebit = adjustments.filter(row => row.direction === "debit").reduce((sum, row) => sum + Number(row.amount_minor), 0);
  const adjustmentCredit = adjustments.filter(row => row.direction === "credit").reduce((sum, row) => sum + Number(row.amount_minor), 0);
  if (![commissionTotal, adjustmentDebit, adjustmentCredit].every(Number.isSafeInteger)) {
    throw new RangeError("Statement totals exceed supported safe integer minor-unit limits.");
  }
  const net = commissionTotal + adjustmentDebit - adjustmentCredit;
  if (!Number.isSafeInteger(net)) throw new RangeError("Statement net amount exceeds supported safe integer minor-unit limits.");
  return {
    commissionTotalMinor: commissionTotal,
    adjustmentDebitMinor: adjustmentDebit,
    adjustmentCreditMinor: adjustmentCredit,
    amountDueMinor: Math.max(0, net),
    creditBalanceMinor: Math.max(0, -net)
  };
}

export async function handleMerchantStatementRoutes({ request, env, path, method, user, headers }) {
  const merchantStatements = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/finance\/statements$/);
  if (merchantStatements && method === "GET") {
    const businessId = merchantStatements[1], member = await membership(env, businessId, user.id);
    if (!member || member.status !== "active" || !financeRoles.has(member.member_role)) return fail("Merchant finance access denied.", 403, headers);
    const rows = await env.DB.prepare(
      "SELECT id,business_id,currency,period_start,period_end,commission_total_minor,adjustment_debit_minor,adjustment_credit_minor,amount_due_minor,credit_balance_minor,status,finalized_at,created_at FROM merchant_statements WHERE business_id=? ORDER BY period_start DESC LIMIT 200"
    ).bind(businessId).all();
    return json({ ok: true, statements: rows.results || [], taxInvoiceIssuanceEnabled: false }, 200, headers);
  }

  const merchantInvoices = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/finance\/invoices$/);
  if (merchantInvoices && method === "GET") {
    const businessId = merchantInvoices[1], member = await membership(env, businessId, user.id);
    if (!member || member.status !== "active" || !financeRoles.has(member.member_role)) return fail("Merchant finance access denied.", 403, headers);
    const rows = await env.DB.prepare(
      "SELECT id,statement_id,business_id,proforma_number,invoice_number,currency,subtotal_minor,tax_minor,total_minor,tax_status,tax_snapshot_json,status,due_at,issued_at,created_at FROM merchant_invoices WHERE business_id=? ORDER BY created_at DESC LIMIT 200"
    ).bind(businessId).all();
    return json({ ok: true, invoices: rows.results || [], taxInvoiceIssuanceEnabled: false, notice: "Pro-forma documents are not tax invoices. Tax issuance remains disabled until jurisdiction-specific tax rules are reviewed." }, 200, headers);
  }

  if (path === "/api/admin/merchant/statements" && method === "GET") {
    if (!["admin", "super_admin"].includes(user.role)) return fail("Administrator access required.", 403, headers);
    const rows = await env.DB.prepare(
      "SELECT s.id,s.business_id,b.display_name AS business_name,s.currency,s.period_start,s.period_end,s.commission_total_minor,s.adjustment_debit_minor,s.adjustment_credit_minor,s.amount_due_minor,s.credit_balance_minor,s.status,s.finalized_at,s.created_at FROM merchant_statements s JOIN businesses b ON b.id=s.business_id ORDER BY s.period_start DESC LIMIT 500"
    ).all();
    return json({ ok: true, statements: rows.results || [] }, 200, headers);
  }

  if (path === "/api/admin/merchant/invoices" && method === "GET") {
    if (!["admin", "super_admin"].includes(user.role)) return fail("Administrator access required.", 403, headers);
    const rows = await env.DB.prepare(
      "SELECT i.id,i.statement_id,i.business_id,b.display_name AS business_name,i.proforma_number,i.invoice_number,i.currency,i.subtotal_minor,i.tax_minor,i.total_minor,i.tax_status,i.status,i.due_at,i.issued_at,i.created_at FROM merchant_invoices i JOIN businesses b ON b.id=i.business_id ORDER BY i.created_at DESC LIMIT 500"
    ).all();
    return json({ ok: true, invoices: rows.results || [], taxInvoiceIssuanceEnabled: false }, 200, headers);
  }

  if (path === "/api/admin/merchant/statements/generate" && method === "POST") {
    if (user.role !== "super_admin") return fail("Super Admin authorization is required to generate merchant statements.", 403, headers);
    const body = await request.json().catch(() => null);
    const businessId = text(body?.businessId, 36);
    const currency = text(body?.currency, 3).toUpperCase();
    const periodStart = isoDate(body?.periodStart), periodEnd = isoDate(body?.periodEnd);
    const reason = text(body?.reason, 1000);
    if (!uuid(businessId) || !currencyCode(currency) || !periodStart || !periodEnd || periodEnd <= periodStart || !reason) {
      return fail("Provide a merchant, currency, valid exclusive period range and generation reason.", 400, headers);
    }
    const business = await env.DB.prepare("SELECT id,lifecycle_status FROM businesses WHERE id=?").bind(businessId).first();
    if (!business || business.lifecycle_status !== "approved") return fail("Statements can only be generated for an approved merchant.", 409, headers);
    const existing = await env.DB.prepare(
      "SELECT id,status FROM merchant_statements WHERE business_id=? AND currency=? AND period_start=? AND period_end=? AND status IN ('draft','finalized')"
    ).bind(businessId, currency, periodStart, periodEnd).first();
    if (existing) return fail("A statement already exists for this merchant, currency and period.", 409, headers, "STATEMENT_PERIOD_EXISTS");

    const [calculations, adjustments] = await Promise.all([
      env.DB.prepare(
        "SELECT c.id,c.order_id,c.currency,c.commission_minor,o.completed_at FROM commission_calculations c JOIN orders o ON o.id=c.order_id WHERE c.business_id=? AND c.currency=? AND c.status='calculated' AND o.completed_at>=? AND o.completed_at<? AND NOT EXISTS(SELECT 1 FROM merchant_statement_lines l WHERE l.calculation_id=c.id) ORDER BY o.completed_at,c.id"
      ).bind(businessId, currency, periodStart, periodEnd).all(),
      env.DB.prepare(
        "SELECT a.id,a.order_id,a.adjustment_type,a.direction,a.amount_minor,a.currency,a.reason FROM commission_adjustments a WHERE a.business_id=? AND a.currency=? AND a.status='approved' AND a.created_at>=? AND a.created_at<? AND NOT EXISTS(SELECT 1 FROM merchant_statement_lines l WHERE l.adjustment_id=a.id) ORDER BY a.created_at,a.id"
      ).bind(businessId, currency, periodStart, periodEnd).all()
    ]);
    const commissionRows = calculations.results || [], adjustmentRows = adjustments.results || [];
    if (!commissionRows.length && !adjustmentRows.length) return fail("No unreported calculated commissions or approved adjustments exist in this period.", 409, headers, "STATEMENT_HAS_NO_LINES");
    const totals = summarizeLines(commissionRows, adjustmentRows);
    const statementId = id();
    const statements = [
      env.DB.prepare(
        "INSERT INTO merchant_statements(id,business_id,currency,period_start,period_end,commission_total_minor,adjustment_debit_minor,adjustment_credit_minor,amount_due_minor,credit_balance_minor,status,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,'draft',?)"
      ).bind(statementId, businessId, currency, periodStart, periodEnd, totals.commissionTotalMinor, totals.adjustmentDebitMinor, totals.adjustmentCreditMinor, totals.amountDueMinor, totals.creditBalanceMinor, user.id),
      ...commissionRows.map(row => env.DB.prepare(
        "INSERT INTO merchant_statement_lines(id,statement_id,line_type,calculation_id,direction,amount_minor,currency,description) VALUES(?,?,'commission',?,'debit',?,?,?)"
      ).bind(id(), statementId, row.id, Number(row.commission_minor), currency, "Commission for completed order " + row.order_id)),
      ...adjustmentRows.map(row => env.DB.prepare(
        "INSERT INTO merchant_statement_lines(id,statement_id,line_type,adjustment_id,direction,amount_minor,currency,description) VALUES(?,?,'adjustment',?,?,?,?,?)"
      ).bind(id(), statementId, row.id, row.direction, Number(row.amount_minor), currency, "Approved " + row.adjustment_type + " adjustment: " + text(row.reason, 180)))
    ];
    await env.DB.batch(statements);
    await event(env, "merchant_statement_events", id(), statementId, user, "generated", reason, {
      calculationCount: commissionRows.length, adjustmentCount: adjustmentRows.length, ...totals,
      periodStart, periodEnd, currency
    });
    await audit(env, user, "marketplace.statement.generated", statementId, { businessId, currency, periodStart, periodEnd, ...totals });
    return json({ ok: true, statementId, status: "draft", ...totals, lineCount: commissionRows.length + adjustmentRows.length, taxInvoiceIssuanceEnabled: false }, 201, headers);
  }

  const voidStatement = path.match(/^\/api\/admin\/merchant\/statements\/([0-9a-fA-F-]{36})\/void$/);
  if (voidStatement && method === "POST") {
    if (user.role !== "super_admin") return fail("Super Admin authorization is required to void a draft statement.", 403, headers);
    const statement = await env.DB.prepare("SELECT id,status FROM merchant_statements WHERE id=?").bind(voidStatement[1]).first();
    if (!statement) return fail("Merchant statement not found.", 404, headers);
    if (statement.status !== "draft") return fail("Only a draft statement can be voided; finalized statements require a separately approved adjustment.", 409, headers);
    const body = await request.json().catch(() => ({})), reason = text(body?.reason, 1000);
    if (!reason) return fail("A void reason is required.", 400, headers);
    const results = await env.DB.batch([
      env.DB.prepare("DELETE FROM merchant_statement_lines WHERE statement_id=?").bind(statement.id),
      env.DB.prepare("UPDATE merchant_statements SET status='voided',updated_at=? WHERE id=? AND status='draft'").bind(new Date().toISOString(), statement.id)
    ]);
    if (Number(results?.[1]?.meta?.changes || 0) !== 1) return fail("Statement changed during voiding. Reload before retrying.", 409, headers);
    await event(env, "merchant_statement_events", id(), statement.id, user, "voided", reason, { linesReleased: Number(results?.[0]?.meta?.changes || 0) });
    await audit(env, user, "marketplace.statement.voided", statement.id, { reason, linesReleased: Number(results?.[0]?.meta?.changes || 0) });
    return json({ ok: true, statementId: statement.id, status: "voided", linesReleased: Number(results?.[0]?.meta?.changes || 0) }, 200, headers);
  }

  const finalizeStatement = path.match(/^\/api\/admin\/merchant\/statements\/([0-9a-fA-F-]{36})\/finalize$/);
  if (finalizeStatement && method === "POST") {
    if (user.role !== "super_admin") return fail("Super Admin authorization is required to finalize a merchant statement.", 403, headers);
    const statement = await env.DB.prepare(
      "SELECT id,status,commission_total_minor,adjustment_debit_minor,adjustment_credit_minor,amount_due_minor,credit_balance_minor FROM merchant_statements WHERE id=?"
    ).bind(finalizeStatement[1]).first();
    if (!statement) return fail("Merchant statement not found.", 404, headers);
    if (statement.status !== "draft") return fail("Only a draft merchant statement can be finalized.", 409, headers);
    const body = await request.json().catch(() => ({})), reason = text(body?.reason, 1000);
    if (!reason) return fail("A finalization reason is required.", 400, headers);
    const lineTotals = await env.DB.prepare(
      "SELECT COALESCE(SUM(CASE WHEN line_type='commission' THEN amount_minor ELSE 0 END),0) AS commission_total,COALESCE(SUM(CASE WHEN direction='debit' AND line_type='adjustment' THEN amount_minor ELSE 0 END),0) AS adjustment_debit,COALESCE(SUM(CASE WHEN direction='credit' AND line_type='adjustment' THEN amount_minor ELSE 0 END),0) AS adjustment_credit FROM merchant_statement_lines WHERE statement_id=?"
    ).bind(statement.id).first();
    const expected = summarizeLines(
      [{ commission_minor: Number(lineTotals?.commission_total || 0) }],
      [
        ...(Number(lineTotals?.adjustment_debit || 0) ? [{ direction: "debit", amount_minor: Number(lineTotals.adjustment_debit) }] : []),
        ...(Number(lineTotals?.adjustment_credit || 0) ? [{ direction: "credit", amount_minor: Number(lineTotals.adjustment_credit) }] : [])
      ]
    );
    if (expected.commissionTotalMinor !== Number(statement.commission_total_minor) ||
        expected.adjustmentDebitMinor !== Number(statement.adjustment_debit_minor) ||
        expected.adjustmentCreditMinor !== Number(statement.adjustment_credit_minor) ||
        expected.amountDueMinor !== Number(statement.amount_due_minor) ||
        expected.creditBalanceMinor !== Number(statement.credit_balance_minor)) {
      return fail("Statement lines do not reconcile to the stored totals; keep the statement in draft for review.", 409, headers, "STATEMENT_RECONCILIATION_FAILED");
    }
    const now = new Date().toISOString();
    const result = await env.DB.prepare(
      "UPDATE merchant_statements SET status='finalized',finalized_by=?,finalized_at=?,updated_at=? WHERE id=? AND status='draft'"
    ).bind(user.id, now, now, statement.id).run();
    if (Number(result?.meta?.changes || 0) !== 1) return fail("Statement changed during finalization. Reload before retrying.", 409, headers);
    await event(env, "merchant_statement_events", id(), statement.id, user, "finalized", reason, expected);
    await audit(env, user, "marketplace.statement.finalized", statement.id, { reason, ...expected });
    return json({ ok: true, statementId: statement.id, status: "finalized", ...expected }, 200, headers);
  }

  const createProforma = path.match(/^\/api\/admin\/merchant\/statements\/([0-9a-fA-F-]{36})\/create-proforma$/);
  if (createProforma && method === "POST") {
    if (user.role !== "super_admin") return fail("Super Admin authorization is required to create merchant pro-forma documents.", 403, headers);
    const statement = await env.DB.prepare(
      "SELECT id,business_id,currency,amount_due_minor,status FROM merchant_statements WHERE id=?"
    ).bind(createProforma[1]).first();
    if (!statement) return fail("Merchant statement not found.", 404, headers);
    if (statement.status !== "finalized") return fail("Finalize the statement before creating a pro-forma document.", 409, headers);
    if (Number(statement.amount_due_minor) <= 0) return fail("A credit-balance statement does not require an invoice.", 409, headers);
    const existing = await env.DB.prepare("SELECT id,proforma_number,status,tax_status FROM merchant_invoices WHERE statement_id=? AND status='pro_forma' ORDER BY created_at DESC LIMIT 1").bind(statement.id).first();
    if (existing) return json({ ok: true, created: false, invoice: existing, taxInvoiceIssuanceEnabled: false }, 200, headers);
    const invoiceId = id(), proformaNumber = "FSG-PRO-" + new Date().getUTCFullYear() + "-" + crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
    await env.DB.prepare(
      "INSERT INTO merchant_invoices(id,statement_id,business_id,proforma_number,currency,subtotal_minor,tax_status,status,created_by) VALUES(?,?,?,?,?,?,'not_configured','pro_forma',?)"
    ).bind(invoiceId, statement.id, statement.business_id, proformaNumber, statement.currency, Number(statement.amount_due_minor), user.id).run();
    await event(env, "merchant_invoice_events", id(), invoiceId, user, "pro_forma_created", "Tax configuration is not yet approved.", { statementId: statement.id, proformaNumber, subtotalMinor: Number(statement.amount_due_minor), taxInvoice: false });
    await audit(env, user, "marketplace.proforma.created", invoiceId, { statementId: statement.id, businessId: statement.business_id, proformaNumber });
    return json({ ok: true, created: true, invoiceId, proformaNumber, status: "pro_forma", taxStatus: "not_configured", taxInvoice: false, totalMinor: null, notice: "This is a pro-forma statement, not a tax invoice. No tax is calculated or collected." }, 201, headers);
  }

  const voidInvoice = path.match(/^\/api\/admin\/merchant\/invoices\/([0-9a-fA-F-]{36})\/void$/);
  if (voidInvoice && method === "POST") {
    if (user.role !== "super_admin") return fail("Super Admin authorization is required to void a pro-forma document.", 403, headers);
    const invoice = await env.DB.prepare("SELECT id,status,proforma_number FROM merchant_invoices WHERE id=?").bind(voidInvoice[1]).first();
    if (!invoice) return fail("Merchant pro-forma document not found.", 404, headers);
    if (invoice.status !== "pro_forma" && invoice.status !== "draft") return fail("Only a draft or pro-forma document can be voided.", 409, headers);
    const body = await request.json().catch(() => ({})), reason = text(body?.reason, 1000);
    if (!reason) return fail("A void reason is required.", 400, headers);
    const result = await env.DB.prepare("UPDATE merchant_invoices SET status='voided',updated_at=? WHERE id=? AND status IN ('draft','pro_forma')").bind(new Date().toISOString(), invoice.id).run();
    if (Number(result?.meta?.changes || 0) !== 1) return fail("Invoice changed during voiding. Reload before retrying.", 409, headers);
    await event(env, "merchant_invoice_events", id(), invoice.id, user, "voided", reason, { proformaNumber: invoice.proforma_number });
    await audit(env, user, "marketplace.proforma.voided", invoice.id, { reason, proformaNumber: invoice.proforma_number });
    return json({ ok: true, invoiceId: invoice.id, status: "voided" }, 200, headers);
  }

  return null;
}
