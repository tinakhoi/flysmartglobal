-- Step 5.6.6: direct-merchant payment confirmation and immutable commission agreement/calculation foundation.
-- FLYSMARTGLOBAL does not collect, hold, split, convert or transfer customer funds in this phase.
PRAGMA foreign_keys = ON;

ALTER TABLE orders ADD COLUMN merchant_payment_status TEXT NOT NULL DEFAULT 'unconfirmed'
  CHECK(merchant_payment_status IN ('unconfirmed','confirmed','partially_refunded','refunded','disputed'));
ALTER TABLE orders ADD COLUMN merchant_payment_method TEXT;
ALTER TABLE orders ADD COLUMN merchant_payment_reference TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN merchant_payment_confirmed_by TEXT REFERENCES users(id) ON DELETE RESTRICT;
ALTER TABLE orders ADD COLUMN merchant_payment_confirmed_at TEXT;
CREATE INDEX IF NOT EXISTS idx_orders_merchant_payment_status
  ON orders(business_id,merchant_payment_status,status,created_at DESC);

CREATE TABLE IF NOT EXISTS commission_agreements (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
  currency TEXT NOT NULL CHECK(currency GLOB '[A-Z][A-Z][A-Z]'),
  calculation_model TEXT NOT NULL CHECK(calculation_model IN ('percentage','fixed','percentage_plus_fixed')),
  rate_bps INTEGER CHECK(rate_bps IS NULL OR rate_bps BETWEEN 0 AND 10000),
  fixed_fee_minor INTEGER NOT NULL DEFAULT 0 CHECK(fixed_fee_minor>=0),
  minimum_fee_minor INTEGER NOT NULL DEFAULT 0 CHECK(minimum_fee_minor>=0),
  maximum_fee_minor INTEGER CHECK(maximum_fee_minor IS NULL OR maximum_fee_minor>=minimum_fee_minor),
  effective_from TEXT NOT NULL,
  effective_to TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','suspended','expired')),
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  approved_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
  approved_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(effective_to IS NULL OR effective_to>effective_from),
  CHECK(
    (calculation_model='percentage' AND rate_bps IS NOT NULL AND fixed_fee_minor=0) OR
    (calculation_model='fixed' AND rate_bps IS NULL AND fixed_fee_minor>0) OR
    (calculation_model='percentage_plus_fixed' AND rate_bps IS NOT NULL)
  ),
  CHECK(status!='active' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_commission_agreements_business_currency_effective
  ON commission_agreements(business_id,currency,status,effective_from DESC);

CREATE TRIGGER IF NOT EXISTS trg_commission_agreement_no_overlapping_active_insert
BEFORE INSERT ON commission_agreements
WHEN NEW.status='active' AND EXISTS(
  SELECT 1 FROM commission_agreements other
   WHERE other.business_id=NEW.business_id AND other.currency=NEW.currency AND other.status='active'
     AND (other.effective_to IS NULL OR other.effective_to>NEW.effective_from)
     AND (NEW.effective_to IS NULL OR NEW.effective_to>other.effective_from)
)
BEGIN
  SELECT RAISE(ABORT,'active commission agreement periods cannot overlap');
END;

CREATE TRIGGER IF NOT EXISTS trg_commission_agreement_no_overlapping_active_update
BEFORE UPDATE OF status,business_id,currency,effective_from,effective_to ON commission_agreements
WHEN NEW.status='active' AND EXISTS(
  SELECT 1 FROM commission_agreements other
   WHERE other.id<>NEW.id AND other.business_id=NEW.business_id AND other.currency=NEW.currency AND other.status='active'
     AND (other.effective_to IS NULL OR other.effective_to>NEW.effective_from)
     AND (NEW.effective_to IS NULL OR NEW.effective_to>other.effective_from)
)
BEGIN
  SELECT RAISE(ABORT,'active commission agreement periods cannot overlap');
END;

-- Once approved, the commercial terms are immutable. Close an agreement's effective window
-- or create a new version; never rewrite terms used by a historical calculation.
CREATE TRIGGER IF NOT EXISTS trg_commission_agreement_active_terms_immutable
BEFORE UPDATE ON commission_agreements
WHEN OLD.status='active' AND (
  NEW.business_id IS NOT OLD.business_id OR NEW.currency IS NOT OLD.currency OR
  NEW.calculation_model IS NOT OLD.calculation_model OR NEW.rate_bps IS NOT OLD.rate_bps OR
  NEW.fixed_fee_minor IS NOT OLD.fixed_fee_minor OR NEW.minimum_fee_minor IS NOT OLD.minimum_fee_minor OR
  NEW.maximum_fee_minor IS NOT OLD.maximum_fee_minor OR NEW.effective_from IS NOT OLD.effective_from OR
  NEW.created_by IS NOT OLD.created_by OR NEW.approved_by IS NOT OLD.approved_by OR NEW.approved_at IS NOT OLD.approved_at
)
BEGIN
  SELECT RAISE(ABORT,'approved commission agreement terms are immutable; create a new version');
END;

CREATE TABLE IF NOT EXISTS commission_agreement_events (
  id TEXT PRIMARY KEY,
  agreement_id TEXT NOT NULL REFERENCES commission_agreements(id) ON DELETE RESTRICT,
  actor_user_id TEXT REFERENCES users(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  reason TEXT,
  details_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_commission_agreement_events_agreement
  ON commission_agreement_events(agreement_id,created_at);
CREATE TRIGGER IF NOT EXISTS trg_commission_agreement_events_no_update
BEFORE UPDATE ON commission_agreement_events
BEGIN SELECT RAISE(ABORT,'commission agreement events are append-only'); END;
CREATE TRIGGER IF NOT EXISTS trg_commission_agreement_events_no_delete
BEFORE DELETE ON commission_agreement_events
BEGIN SELECT RAISE(ABORT,'commission agreement events are append-only'); END;

CREATE TABLE IF NOT EXISTS commission_calculations (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
  agreement_id TEXT REFERENCES commission_agreements(id) ON DELETE RESTRICT,
  currency TEXT NOT NULL CHECK(currency GLOB '[A-Z][A-Z][A-Z]'),
  eligible_base_minor INTEGER NOT NULL CHECK(eligible_base_minor>=0),
  commission_minor INTEGER CHECK(commission_minor IS NULL OR commission_minor>=0),
  status TEXT NOT NULL CHECK(status IN ('awaiting_agreement','review_required','calculated','reversed')),
  calculation_snapshot_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(calculation_snapshot_json)),
  created_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
  calculated_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK((status='awaiting_agreement' AND agreement_id IS NULL AND commission_minor IS NULL AND calculated_at IS NULL) OR
        (status='review_required' AND agreement_id IS NOT NULL AND commission_minor IS NULL AND calculated_at IS NULL) OR
        (status='calculated' AND agreement_id IS NOT NULL AND commission_minor IS NOT NULL AND calculated_at IS NOT NULL) OR
        status='reversed')
);
CREATE INDEX IF NOT EXISTS idx_commission_calculations_business_status
  ON commission_calculations(business_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_commission_calculations_agreement
  ON commission_calculations(agreement_id,created_at DESC);

CREATE TRIGGER IF NOT EXISTS trg_commission_calculation_calculated_immutable
BEFORE UPDATE ON commission_calculations
WHEN OLD.status IN ('calculated','reversed')
BEGIN
  SELECT RAISE(ABORT,'posted commission calculations are immutable; use an adjustment or reversal');
END;
CREATE TRIGGER IF NOT EXISTS trg_commission_calculations_no_delete
BEFORE DELETE ON commission_calculations
BEGIN
  SELECT RAISE(ABORT,'commission calculations cannot be deleted');
END;

CREATE TABLE IF NOT EXISTS commission_calculation_events (
  id TEXT PRIMARY KEY,
  calculation_id TEXT NOT NULL REFERENCES commission_calculations(id) ON DELETE RESTRICT,
  actor_user_id TEXT REFERENCES users(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_commission_calculation_events_calculation
  ON commission_calculation_events(calculation_id,created_at);
CREATE TRIGGER IF NOT EXISTS trg_commission_calculation_events_no_update
BEFORE UPDATE ON commission_calculation_events
BEGIN SELECT RAISE(ABORT,'commission calculation events are append-only'); END;
CREATE TRIGGER IF NOT EXISTS trg_commission_calculation_events_no_delete
BEFORE DELETE ON commission_calculation_events
BEGIN SELECT RAISE(ABORT,'commission calculation events are append-only'); END;

CREATE TABLE IF NOT EXISTS commission_adjustments (
  id TEXT PRIMARY KEY,
  calculation_id TEXT NOT NULL REFERENCES commission_calculations(id) ON DELETE RESTRICT,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
  adjustment_type TEXT NOT NULL CHECK(adjustment_type IN ('refund','credit','manual_debit','manual_credit')),
  direction TEXT NOT NULL CHECK(direction IN ('debit','credit')),
  amount_minor INTEGER NOT NULL CHECK(amount_minor>0),
  currency TEXT NOT NULL CHECK(currency GLOB '[A-Z][A-Z][A-Z]'),
  reason TEXT NOT NULL,
  external_reference TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending_approval' CHECK(status IN ('pending_approval','approved','rejected','reversed')),
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  approved_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
  approved_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(status!='approved' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_commission_adjustments_business_status
  ON commission_adjustments(business_id,status,created_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_commission_adjustments_no_update_after_approval
BEFORE UPDATE ON commission_adjustments
WHEN OLD.status IN ('approved','reversed')
BEGIN SELECT RAISE(ABORT,'approved commission adjustments are immutable'); END;
CREATE TRIGGER IF NOT EXISTS trg_commission_adjustments_no_delete
BEFORE DELETE ON commission_adjustments
BEGIN SELECT RAISE(ABORT,'commission adjustments cannot be deleted'); END;

CREATE TABLE IF NOT EXISTS merchant_payment_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
  actor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL CHECK(event_type IN ('confirmed','refund_reported','disputed')),
  payment_method TEXT NOT NULL,
  reference TEXT NOT NULL DEFAULT '',
  details_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_merchant_payment_events_order
  ON merchant_payment_events(order_id,created_at);
CREATE TRIGGER IF NOT EXISTS trg_merchant_payment_events_no_update
BEFORE UPDATE ON merchant_payment_events
BEGIN SELECT RAISE(ABORT,'merchant payment events are append-only'); END;
CREATE TRIGGER IF NOT EXISTS trg_merchant_payment_events_no_delete
BEFORE DELETE ON merchant_payment_events
BEGIN SELECT RAISE(ABORT,'merchant payment events are append-only'); END;

CREATE TRIGGER IF NOT EXISTS trg_order_merchant_payment_confirmation_requires_evidence
BEFORE UPDATE OF merchant_payment_status ON orders
WHEN NEW.merchant_payment_status='confirmed' AND (
  NEW.merchant_payment_method IS NULL OR NEW.merchant_payment_confirmed_by IS NULL OR
  NEW.merchant_payment_confirmed_at IS NULL
)
BEGIN
  SELECT RAISE(ABORT,'merchant payment confirmation requires method, actor and timestamp');
END;

CREATE TRIGGER IF NOT EXISTS trg_order_merchant_payment_confirmation_immutable
BEFORE UPDATE OF merchant_payment_status,merchant_payment_method,merchant_payment_reference,merchant_payment_confirmed_by,merchant_payment_confirmed_at ON orders
WHEN OLD.merchant_payment_status='confirmed' AND (
  NEW.merchant_payment_status NOT IN ('confirmed','partially_refunded','refunded','disputed') OR
  NEW.merchant_payment_method IS NOT OLD.merchant_payment_method OR
  NEW.merchant_payment_reference IS NOT OLD.merchant_payment_reference OR
  NEW.merchant_payment_confirmed_by IS NOT OLD.merchant_payment_confirmed_by OR
  NEW.merchant_payment_confirmed_at IS NOT OLD.merchant_payment_confirmed_at
)
BEGIN
  SELECT RAISE(ABORT,'merchant payment confirmation is immutable; use a refund or dispute event');
END;
