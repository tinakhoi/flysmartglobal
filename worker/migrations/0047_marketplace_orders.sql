-- Step 5.6.4: single-merchant checkout intent and merchant fulfillment state machine.
-- FLYSMARTGLOBAL does not collect, hold, split or transfer customer funds in this phase.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS carts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','converted','abandoned')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_carts_one_open_per_user
  ON carts(user_id) WHERE status='open';

CREATE TABLE IF NOT EXISTS cart_items (
  id TEXT PRIMARY KEY,
  cart_id TEXT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
  branch_id TEXT NOT NULL REFERENCES business_branches(id) ON DELETE RESTRICT,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  variant_id TEXT REFERENCES product_variants(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 99),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_cart_items_unique_line
  ON cart_items(cart_id,branch_id,product_id,COALESCE(variant_id,''));
CREATE INDEX IF NOT EXISTS idx_cart_items_cart ON cart_items(cart_id,created_at);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  customer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
  branch_id TEXT NOT NULL REFERENCES business_branches(id) ON DELETE RESTRICT,
  idempotency_key TEXT NOT NULL,
  currency TEXT NOT NULL CHECK(currency GLOB '[A-Z][A-Z][A-Z]'),
  subtotal_minor INTEGER NOT NULL CHECK(subtotal_minor>=0),
  delivery_fee_minor INTEGER NOT NULL DEFAULT 0 CHECK(delivery_fee_minor=0),
  total_minor INTEGER NOT NULL CHECK(total_minor=subtotal_minor+delivery_fee_minor),
  delivery_method TEXT NOT NULL DEFAULT 'pickup' CHECK(delivery_method='pickup'),
  merchant_payment_option TEXT NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'not_processed_by_fsg' CHECK(payment_status='not_processed_by_fsg'),
  status TEXT NOT NULL DEFAULT 'pending_merchant_acceptance' CHECK(status IN ('pending_merchant_acceptance','accepted','rejected','preparing','ready_for_pickup','completed','cancelled')),
  customer_note TEXT NOT NULL DEFAULT '',
  accepted_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(customer_user_id,idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_orders_customer_created ON orders(customer_user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_merchant_queue ON orders(business_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_branch_created ON orders(branch_id,created_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  variant_id TEXT REFERENCES product_variants(id) ON DELETE SET NULL,
  item_type TEXT NOT NULL CHECK(item_type IN ('product','service')),
  product_name_snapshot TEXT NOT NULL,
  sku_snapshot TEXT,
  variant_options_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(variant_options_json)),
  quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 99),
  unit_price_minor INTEGER NOT NULL CHECK(unit_price_minor>=0),
  line_total_minor INTEGER NOT NULL CHECK(line_total_minor=unit_price_minor*quantity),
  currency TEXT NOT NULL CHECK(currency GLOB '[A-Z][A-Z][A-Z]'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS order_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  actor_user_id TEXT REFERENCES users(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  reason TEXT,
  details_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_order_events_order_created ON order_events(order_id,created_at);

-- Cart lines can only reference a currently public, verified store/product/branch.
CREATE TRIGGER IF NOT EXISTS trg_cart_item_publication_insert
BEFORE INSERT ON cart_items
BEGIN
  SELECT CASE WHEN NOT EXISTS(
    SELECT 1 FROM carts c JOIN products p ON p.id=NEW.product_id
    JOIN businesses b ON b.id=NEW.business_id
    JOIN store_profiles sp ON sp.business_id=b.id
    JOIN business_branches br ON br.id=NEW.branch_id
    WHERE c.id=NEW.cart_id AND c.user_id IS NOT NULL
      AND p.business_id=NEW.business_id AND br.business_id=NEW.business_id
      AND p.status='active' AND b.lifecycle_status='approved'
      AND sp.publication_status='published'
      AND br.status='active' AND br.verification_status='approved'
  ) THEN RAISE(ABORT,'cart item is not from an approved public store') END;
  SELECT CASE WHEN NEW.variant_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM product_variants WHERE id=NEW.variant_id AND product_id=NEW.product_id AND status='active'
  ) THEN RAISE(ABORT,'cart variant is not active for this product') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_cart_item_publication_update
BEFORE UPDATE OF business_id,branch_id,product_id,variant_id,quantity ON cart_items
BEGIN
  SELECT CASE WHEN NOT EXISTS(
    SELECT 1 FROM carts c JOIN products p ON p.id=NEW.product_id
    JOIN businesses b ON b.id=NEW.business_id
    JOIN store_profiles sp ON sp.business_id=b.id
    JOIN business_branches br ON br.id=NEW.branch_id
    WHERE c.id=NEW.cart_id AND p.business_id=NEW.business_id AND br.business_id=NEW.business_id
      AND p.status='active' AND b.lifecycle_status='approved'
      AND sp.publication_status='published'
      AND br.status='active' AND br.verification_status='approved'
  ) THEN RAISE(ABORT,'cart item is not from an approved public store') END;
  SELECT CASE WHEN NEW.variant_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM product_variants WHERE id=NEW.variant_id AND product_id=NEW.product_id AND status='active'
  ) THEN RAISE(ABORT,'cart variant is not active for this product') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_order_publication_insert
BEFORE INSERT ON orders
BEGIN
  SELECT CASE WHEN NOT EXISTS(
    SELECT 1 FROM businesses b JOIN store_profiles sp ON sp.business_id=b.id
    JOIN business_branches br ON br.business_id=b.id
    WHERE b.id=NEW.business_id AND b.lifecycle_status='approved'
      AND sp.publication_status='published'
      AND br.id=NEW.branch_id AND br.status='active' AND br.verification_status='approved'
  ) THEN RAISE(ABORT,'order requires an approved public store and verified active branch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_order_item_snapshot_insert
BEFORE INSERT ON order_items
BEGIN
  SELECT CASE WHEN NOT EXISTS(
    SELECT 1 FROM orders o JOIN products p ON p.id=NEW.product_id
    WHERE o.id=NEW.order_id AND p.business_id=o.business_id AND p.status='active'
  ) THEN RAISE(ABORT,'order item product is not active for this merchant') END;
  SELECT CASE WHEN NEW.variant_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM product_variants v WHERE v.id=NEW.variant_id AND v.product_id=NEW.product_id AND v.status='active'
  ) THEN RAISE(ABORT,'order item variant is not active for this product') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_order_events_no_update
BEFORE UPDATE ON order_events
BEGIN
  SELECT RAISE(ABORT,'order events are append-only');
END;
CREATE TRIGGER IF NOT EXISTS trg_order_events_no_delete
BEFORE DELETE ON order_events
BEGIN
  SELECT RAISE(ABORT,'order events are append-only');
END;
