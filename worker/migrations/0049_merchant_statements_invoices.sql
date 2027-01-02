-- Step 5.6.7: merchant commission statements and non-tax pro-forma documents.
-- Tax invoices remain blocked until jurisdiction-specific tax configuration is reviewed.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS merchant_statements (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
  currency TEXT NOT NULL CHECK(currency GLOB '[A-Z][A-Z][A-Z]'),
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  commission_total_minor INTEGER NOT NULL DEFAULT 0 CHECK(commission_total_minor>=0),
  adjustment_debit_minor INTEGER NOT NULL DEFAULT 0 CHECK(adjustment_debit_minor>=0),
  adjustment_credit_minor INTEGER NOT NULL DEFAULT 0 CHECK(adjustment_credit_minor>=0),
  amount_due_minor INTEGER NOT NULL DEFAULT 0 CHECK(amount_due_minor>=0),
  credit_balance_minor INTEGER NOT NULL DEFAULT 0 CHECK(credit_balance_minor>=0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','finalized','voided')),
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  finalized_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
  finalized_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(period_end>period_start),
  CHECK((status='finalized' AND finalized_by IS NOT NULL AND finalized_at IS NOT NULL) OR status!='finalized')
);
CREATE INDEX IF NOT EXISTS idx_merchant_statements_business_period
  ON merchant_statements(business_id,currency,period_start DESC,period_end DESC,status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_merchant_statement_active_period
  ON merchant_statements(business_id,currency,period_start,period_end) WHERE status IN ('draft','finalized');

CREATE TABLE IF NOT EXISTS merchant_statement_lines (
  id TEXT PRIMARY KEY,
  statement_id TEXT NOT NULL REFERENCES merchant_statements(id) ON DELETE RESTRICT,
  line_type TEXT NOT NULL CHECK(line_type IN ('commission','adjustment')),
  calculation_id TEXT REFERENCES commission_calculations(id) ON DELETE RESTRICT,
  adjustment_id TEXT REFERENCES commission_adjustments(id) ON DELETE RESTRICT,
  direction TEXT NOT NULL CHECK(direction IN ('debit','credit')),
  amount_minor INTEGER NOT NULL CHECK(amount_minor>0),
  currency TEXT NOT NULL CHECK(currency GLOB '[A-Z][A-Z][A-Z]'),
  description TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK((line_type='commission' AND calculation_id IS NOT NULL AND adjustment_id IS NULL AND direction='debit') OR
        (line_type='adjustment' AND adjustment_id IS NOT NULL AND calculation_id IS NULL)),
  UNIQUE(statement_id,calculation_id),
  UNIQUE(statement_id,adjustment_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_statement_line_calculation_once
  ON merchant_statement_lines(calculation_id) WHERE calculation_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_statement_line_adjustment_once
  ON merchant_statement_lines(adjustment_id) WHERE adjustment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_merchant_statement_lines_statement
  ON merchant_statement_lines(statement_id,created_at);

CREATE TRIGGER IF NOT EXISTS trg_statement_line_insert_only_draft
BEFORE INSERT ON merchant_statement_lines
WHEN (SELECT status FROM merchant_statements WHERE id=NEW.statement_id)!='draft'
BEGIN SELECT RAISE(ABORT,'statement lines can only be added to a draft statement'); END;
CREATE TRIGGER IF NOT EXISTS trg_statement_line_update_only_draft
BEFORE UPDATE ON merchant_statement_lines
WHEN (SELECT status FROM merchant_statements WHERE id=OLD.statement_id)!='draft'
BEGIN SELECT RAISE(ABORT,'finalized statement lines are immutable'); END;
CREATE TRIGGER IF NOT EXISTS trg_statement_line_delete_only_draft
BEFORE DELETE ON merchant_statement_lines
WHEN (SELECT status FROM merchant_statements WHERE id=OLD.statement_id)!='draft'
BEGIN SELECT RAISE(ABORT,'finalized statement lines cannot be deleted'); END;

CREATE TABLE IF NOT EXISTS merchant_statement_events (
  id TEXT PRIMARY KEY,
  statement_id TEXT NOT NULL REFERENCES merchant_statements(id) ON DELETE RESTRICT,
  actor_user_id TEXT REFERENCES users(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL,
  reason TEXT,
  details_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_merchant_statement_events_statement
  ON merchant_statement_events(statement_id,created_at);
CREATE TRIGGER IF NOT EXISTS trg_merchant_statement_events_no_update
BEFORE UPDATE ON merchant_statement_events
BEGIN SELECT RAISE(ABORT,'merchant statement events are append-only'); END;
CREATE TRIGGER IF NOT EXISTS trg_merchant_statement_events_no_delete
BEFORE DELETE ON merchant_statement_events
BEGIN SELECT RAISE(ABORT,'merchant statement events are append-only'); END;

CREATE TRIGGER IF NOT EXISTS trg_merchant_statement_finalized_totals_immutable
BEFORE UPDATE ON merchant_statements
WHEN OLD.status='finalized' AND (
  NEW.business_id IS NOT OLD.business_id OR NEW.currency IS NOT OLD.currency OR
  NEW.period_start IS NOT OLD.period_start OR NEW.period_end IS NOT OLD.period_end OR
  NEW.commission_total_minor IS NOT OLD.commission_total_minor OR
  NEW.adjustment_debit_minor IS NOT OLD.adjustment_debit_minor OR
  NEW.adjustment_credit_minor IS NOT OLD.adjustment_credit_minor OR
  NEW.amount_due_minor IS NOT OLD.amount_due_minor OR
  NEW.credit_balance_minor IS NOT OLD.credit_balance_minor OR NEW.finalized_by IS NOT OLD.finalized_by OR
  NEW.finalized_at IS NOT OLD.finalized_at
)
BEGIN SELECT RAISE(ABORT,'finalized merchant statement totals are immutable'); END;

CREATE TABLE IF NOT EXISTS merchant_invoices (
  id TEXT PRIMARY KEY,
  statement_id TEXT NOT NULL REFERENCES merchant_statements(id) ON DELETE RESTRICT,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
  proforma_number TEXT NOT NULL UNIQUE,
  invoice_number TEXT UNIQUE,
  currency TEXT NOT NULL CHECK(currency GLOB '[A-Z][A-Z][A-Z]'),
  subtotal_minor INTEGER NOT NULL CHECK(subtotal_minor>=0),
  tax_minor INTEGER,
  total_minor INTEGER,
  tax_status TEXT NOT NULL DEFAULT 'not_configured' CHECK(tax_status IN ('not_configured','pending_review','verified')),
  tax_snapshot_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(tax_snapshot_json)),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pro_forma','issued','partially_paid','paid','voided','overdue')),
  due_at TEXT,
  issued_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
  issued_at TEXT,
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK((tax_status='verified' AND tax_minor IS NOT NULL AND total_minor IS NOT NULL AND total_minor=subtotal_minor+tax_minor) OR
        (tax_status!='verified' AND tax_minor IS NULL AND total_minor IS NULL)),
  CHECK(status NOT IN ('issued','partially_paid','paid','overdue') OR
        (tax_status='verified' AND invoice_number IS NOT NULL AND issued_by IS NOT NULL AND issued_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_merchant_invoices_business_status
  ON merchant_invoices(business_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_merchant_invoices_statement_status
  ON merchant_invoices(statement_id,status,created_at DESC);

CREATE TRIGGER IF NOT EXISTS trg_merchant_invoice_tax_gate
BEFORE UPDATE OF status ON merchant_invoices
WHEN NEW.status IN ('issued','partially_paid','paid','overdue') AND (
  NEW.tax_status!='verified' OR NEW.tax_minor IS NULL OR NEW.total_minor IS NULL OR
  NEW.invoice_number IS NULL OR NEW.issued_by IS NULL OR NEW.issued_at IS NULL
)
BEGIN SELECT RAISE(ABORT,'tax invoice issuance requires reviewed jurisdiction tax configuration'); END;

CREATE TRIGGER IF NOT EXISTS trg_merchant_invoice_issued_terms_immutable
BEFORE UPDATE ON merchant_invoices
WHEN OLD.status IN ('issued','partially_paid','paid','overdue') AND (
  NEW.statement_id IS NOT OLD.statement_id OR NEW.business_id IS NOT OLD.business_id OR
  NEW.proforma_number IS NOT OLD.proforma_number OR NEW.invoice_number IS NOT OLD.invoice_number OR
  NEW.currency IS NOT OLD.currency OR NEW.subtotal_minor IS NOT OLD.subtotal_minor OR
  NEW.tax_minor IS NOT OLD.tax_minor OR NEW.total_minor IS NOT OLD.total_minor OR
  NEW.tax_status IS NOT OLD.tax_status OR NEW.tax_snapshot_json IS NOT OLD.tax_snapshot_json OR
  NEW.due_at IS NOT OLD.due_at OR NEW.issued_by IS NOT OLD.issued_by OR NEW.issued_at IS NOT OLD.issued_at
)
BEGIN SELECT RAISE(ABORT,'issued merchant invoice terms are immutable'); END;

CREATE TABLE IF NOT EXISTS merchant_invoice_events (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES merchant_invoices(id) ON DELETE RESTRICT,
  actor_user_id TEXT REFERENCES users(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL,
  reason TEXT,
  details_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_merchant_invoice_events_invoice
  ON merchant_invoice_events(invoice_id,created_at);
CREATE TRIGGER IF NOT EXISTS trg_merchant_invoice_events_no_update
BEFORE UPDATE ON merchant_invoice_events
BEGIN SELECT RAISE(ABORT,'merchant invoice events are append-only'); END;
CREATE TRIGGER IF NOT EXISTS trg_merchant_invoice_events_no_delete
BEFORE DELETE ON merchant_invoice_events
BEGIN SELECT RAISE(ABORT,'merchant invoice events are append-only'); END;
