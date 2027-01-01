-- Step 5.6.3: merchant-owned catalog, variants, branch inventory and operating hours.
-- Items remain drafts until a separately authorized publication workflow is implemented.
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK(item_type IN ('product','service')),
  sku TEXT,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 180),
  description TEXT NOT NULL DEFAULT '',
  category_key TEXT,
  currency TEXT NOT NULL CHECK(currency GLOB '[A-Z][A-Z][A-Z]'),
  price_minor INTEGER NOT NULL CHECK(price_minor >= 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','archived')),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_business_sku
  ON products(business_id,sku)
  WHERE sku IS NOT NULL AND trim(sku)!='';
CREATE INDEX IF NOT EXISTS idx_products_business_status_updated
  ON products(business_id,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_public_catalog
  ON products(category_key,updated_at DESC)
  WHERE status='active';
CREATE INDEX IF NOT EXISTS idx_businesses_public_approved
  ON businesses(country_code,id)
  WHERE lifecycle_status='approved';

CREATE TABLE IF NOT EXISTS product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku TEXT,
  options_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(options_json)),
  price_minor INTEGER CHECK(price_minor IS NULL OR price_minor >= 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','archived')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_product_variants_product_sku
  ON product_variants(product_id,sku)
  WHERE sku IS NOT NULL AND trim(sku)!='';
CREATE INDEX IF NOT EXISTS idx_product_variants_product_status
  ON product_variants(product_id,status);

CREATE TABLE IF NOT EXISTS branch_inventory (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES business_branches(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id TEXT REFERENCES product_variants(id) ON DELETE CASCADE,
  quantity_on_hand INTEGER NOT NULL DEFAULT 0 CHECK(quantity_on_hand >= 0),
  quantity_reserved INTEGER NOT NULL DEFAULT 0 CHECK(quantity_reserved >= 0 AND quantity_reserved <= quantity_on_hand),
  availability_status TEXT NOT NULL DEFAULT 'available' CHECK(availability_status IN ('available','out_of_stock','preorder','unavailable')),
  updated_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_branch_inventory_item_variant
  ON branch_inventory(branch_id,product_id,COALESCE(variant_id,''));
CREATE INDEX IF NOT EXISTS idx_branch_inventory_product_availability
  ON branch_inventory(product_id,availability_status);

CREATE TABLE IF NOT EXISTS store_hours (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES business_branches(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 0 AND 6),
  opens_at TEXT,
  closes_at TEXT,
  is_closed INTEGER NOT NULL DEFAULT 0 CHECK(is_closed IN (0,1)),
  timezone TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK((is_closed=1 AND opens_at IS NULL AND closes_at IS NULL) OR
        (is_closed=0 AND (opens_at GLOB '[0-1][0-9]:[0-5][0-9]' OR opens_at GLOB '2[0-3]:[0-5][0-9]') AND (closes_at GLOB '[0-1][0-9]:[0-5][0-9]' OR closes_at GLOB '2[0-3]:[0-5][0-9]')))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_store_hours_branch_day
  ON store_hours(branch_id,day_of_week);

CREATE TABLE IF NOT EXISTS service_areas (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  branch_id TEXT REFERENCES business_branches(id) ON DELETE CASCADE,
  area_type TEXT NOT NULL CHECK(area_type IN ('radius','postal_codes','polygon','country')),
  country_code TEXT NOT NULL CHECK(length(country_code)=2 AND country_code=upper(country_code)),
  area_data_json TEXT NOT NULL CHECK(json_valid(area_data_json)),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_service_areas_business_active
  ON service_areas(business_id,is_active);

-- Keep branch inventory and service-area ownership inside one merchant tenant.
CREATE TRIGGER IF NOT EXISTS trg_branch_inventory_tenant_insert
BEFORE INSERT ON branch_inventory
BEGIN
  SELECT CASE WHEN
    (SELECT business_id FROM business_branches WHERE id=NEW.branch_id) IS NULL OR
    (SELECT business_id FROM business_branches WHERE id=NEW.branch_id) !=
    (SELECT business_id FROM products WHERE id=NEW.product_id)
  THEN RAISE(ABORT,'branch inventory tenant mismatch') END;
  SELECT CASE WHEN NEW.variant_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM product_variants WHERE id=NEW.variant_id AND product_id=NEW.product_id
  ) THEN RAISE(ABORT,'inventory variant does not belong to product') END;
  SELECT CASE WHEN (SELECT item_type FROM products WHERE id=NEW.product_id)!='product'
  THEN RAISE(ABORT,'service items cannot have stock inventory') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_branch_inventory_tenant_update
BEFORE UPDATE OF branch_id,product_id,variant_id ON branch_inventory
BEGIN
  SELECT CASE WHEN
    (SELECT business_id FROM business_branches WHERE id=NEW.branch_id) IS NULL OR
    (SELECT business_id FROM business_branches WHERE id=NEW.branch_id) !=
    (SELECT business_id FROM products WHERE id=NEW.product_id)
  THEN RAISE(ABORT,'branch inventory tenant mismatch') END;
  SELECT CASE WHEN NEW.variant_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM product_variants WHERE id=NEW.variant_id AND product_id=NEW.product_id
  ) THEN RAISE(ABORT,'inventory variant does not belong to product') END;
  SELECT CASE WHEN (SELECT item_type FROM products WHERE id=NEW.product_id)!='product'
  THEN RAISE(ABORT,'service items cannot have stock inventory') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_service_area_tenant_insert
BEFORE INSERT ON service_areas
WHEN NEW.branch_id IS NOT NULL
BEGIN
  SELECT CASE WHEN (SELECT business_id FROM business_branches WHERE id=NEW.branch_id) != NEW.business_id
  THEN RAISE(ABORT,'service area tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_service_area_tenant_update
BEFORE UPDATE OF business_id,branch_id ON service_areas
WHEN NEW.branch_id IS NOT NULL
BEGIN
  SELECT CASE WHEN (SELECT business_id FROM business_branches WHERE id=NEW.branch_id) != NEW.business_id
  THEN RAISE(ABORT,'service area tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_product_type_change_reject_existing_inventory
BEFORE UPDATE OF item_type ON products
WHEN NEW.item_type='service' AND OLD.item_type!='service'
 AND EXISTS(SELECT 1 FROM branch_inventory WHERE product_id=OLD.id)
BEGIN
  SELECT RAISE(ABORT,'remove branch inventory before changing a product into a service');
END;

CREATE TRIGGER IF NOT EXISTS trg_product_variant_reject_inventory_reparent
BEFORE UPDATE OF product_id ON product_variants
WHEN NEW.product_id!=OLD.product_id
 AND EXISTS(SELECT 1 FROM branch_inventory WHERE variant_id=OLD.id)
BEGIN
  SELECT RAISE(ABORT,'cannot reassign a variant already used by branch inventory');
END;

-- Database-level publication guards mirror the Super Admin API checks.
CREATE TRIGGER IF NOT EXISTS trg_store_profile_publish_requires_verified_branch
BEFORE UPDATE OF publication_status ON store_profiles
WHEN NEW.publication_status='published'
 AND NOT EXISTS(
   SELECT 1 FROM business_branches
    WHERE business_id=NEW.business_id AND status='active' AND verification_status='approved'
 )
BEGIN
  SELECT RAISE(ABORT,'a verified active branch is required to publish a store');
END;

CREATE TRIGGER IF NOT EXISTS trg_store_profile_insert_requires_verified_branch
BEFORE INSERT ON store_profiles
WHEN NEW.publication_status='published'
 AND NOT EXISTS(
   SELECT 1 FROM business_branches
    WHERE business_id=NEW.business_id AND status='active' AND verification_status='approved'
 )
BEGIN
  SELECT RAISE(ABORT,'a verified active branch is required to publish a store');
END;

CREATE TRIGGER IF NOT EXISTS trg_product_publish_requires_approved_store
BEFORE UPDATE OF status ON products
WHEN NEW.status='active'
 AND (SELECT lifecycle_status FROM businesses WHERE id=NEW.business_id)<>'approved'
 OR NEW.status='active'
 AND NOT EXISTS(
   SELECT 1 FROM store_profiles
    WHERE business_id=NEW.business_id AND publication_status='published'
 )
 OR NEW.status='active'
 AND NOT EXISTS(
   SELECT 1 FROM business_branches
    WHERE business_id=NEW.business_id AND status='active' AND verification_status='approved'
 )
BEGIN
  SELECT RAISE(ABORT,'only an approved business with a published store and verified active branch can publish catalog items');
END;

CREATE TRIGGER IF NOT EXISTS trg_product_insert_requires_approved_store
BEFORE INSERT ON products
WHEN NEW.status='active'
 AND (SELECT lifecycle_status FROM businesses WHERE id=NEW.business_id)<>'approved'
 OR NEW.status='active'
 AND NOT EXISTS(
   SELECT 1 FROM store_profiles
    WHERE business_id=NEW.business_id AND publication_status='published'
 )
 OR NEW.status='active'
 AND NOT EXISTS(
   SELECT 1 FROM business_branches
    WHERE business_id=NEW.business_id AND status='active' AND verification_status='approved'
 )
BEGIN
  SELECT RAISE(ABORT,'only an approved business with a published store and verified active branch can publish catalog items');
END;
