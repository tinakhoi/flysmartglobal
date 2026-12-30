-- Step 5.6.1: merchant organization, registration, branches and review evidence.
-- Private document bytes are stored in private object storage; this schema stores metadata only.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS business_categories (
  id TEXT PRIMARY KEY,
  category_key TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

INSERT OR IGNORE INTO business_categories(id,category_key,display_name,sort_order) VALUES
('cat_restaurants','restaurants','Restaurants',10),
('cat_food_beverage','food_beverage','Food & Beverage',20),
('cat_grocery','grocery_stores','Grocery Stores',30),
('cat_supermarkets','supermarkets','Supermarkets',40),
('cat_convenience','convenience_stores','Convenience Stores',50),
('cat_bakeries_coffee','bakeries_coffee','Bakeries & Coffee Shops',60),
('cat_local_retail','local_retail','Local Retail Stores',70),
('cat_shopping_specialty','shopping_specialty','Shopping & Specialty Stores',80),
('cat_hotels','hotels_accommodation','Hotels & Accommodation',90),
('cat_transport','transportation_providers','Transportation Providers',100),
('cat_delivery','delivery_providers','Delivery Providers',110),
('cat_other_services','other_local_services','Other Local Services',120);

CREATE TABLE IF NOT EXISTS businesses (
  id TEXT PRIMARY KEY,
  legal_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  registration_number TEXT,
  country_code TEXT NOT NULL CHECK(length(country_code)=2 AND country_code=upper(country_code)),
  business_type TEXT NOT NULL,
  category_id TEXT REFERENCES business_categories(id) ON DELETE RESTRICT,
  primary_email TEXT NOT NULL COLLATE NOCASE,
  primary_phone TEXT NOT NULL,
  website_url TEXT,
  social_links_json TEXT NOT NULL DEFAULT '{}',
  legal_address_json TEXT NOT NULL DEFAULT '{}',
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  lifecycle_status TEXT NOT NULL DEFAULT 'draft' CHECK(lifecycle_status IN ('draft','submitted','documents_required','under_review','additional_information_required','approved','rejected','suspended','expired')),
  verification_status TEXT NOT NULL DEFAULT 'not_submitted' CHECK(verification_status IN ('not_submitted','ai_screening','official_verification_pending','human_review_pending','additional_information_required','approved','rejected','suspended','verification_expired','unable_to_verify')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_businesses_owner_updated ON businesses(owner_user_id,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_businesses_country_status ON businesses(country_code,lifecycle_status);
CREATE INDEX IF NOT EXISTS idx_businesses_registration ON businesses(country_code,registration_number);

CREATE TABLE IF NOT EXISTS business_members (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  member_role TEXT NOT NULL CHECK(member_role IN ('owner','authorized_representative','manager','staff','finance')),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('invited','active','suspended','removed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(business_id,user_id)
);
CREATE INDEX IF NOT EXISTS idx_business_members_user ON business_members(user_id,status);

CREATE TABLE IF NOT EXISTS business_applications (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  submitted_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','documents_required','under_review','additional_information_required','approved','rejected','suspended','expired')),
  owner_full_name TEXT NOT NULL,
  authorized_representative TEXT,
  operating_hours_json TEXT NOT NULL DEFAULT '{}',
  branch_count INTEGER NOT NULL DEFAULT 1 CHECK(branch_count>=1),
  submitted_at TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
  decision_reason TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_business_applications_queue ON business_applications(status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_business_applications_business ON business_applications(business_id,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_business_applications_one_open
  ON business_applications(business_id)
  WHERE status IN ('draft','submitted','documents_required','under_review','additional_information_required');

CREATE TABLE IF NOT EXISTS business_branches (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  branch_name TEXT NOT NULL,
  branch_code TEXT,
  address_json TEXT NOT NULL DEFAULT '{}',
  latitude REAL,
  longitude REAL,
  phone TEXT,
  email TEXT,
  operating_hours_json TEXT NOT NULL DEFAULT '{}',
  delivery_area_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending_verification' CHECK(status IN ('pending_verification','active','suspended','closed')),
  verification_status TEXT NOT NULL DEFAULT 'not_submitted' CHECK(verification_status IN ('not_submitted','pending','approved','rejected','expired','unable_to_verify')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(latitude IS NULL OR latitude BETWEEN -90 AND 90),
  CHECK(longitude IS NULL OR longitude BETWEEN -180 AND 180),
  UNIQUE(business_id,branch_code)
);
CREATE INDEX IF NOT EXISTS idx_business_branches_business ON business_branches(business_id,status);

CREATE TABLE IF NOT EXISTS business_documents (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  application_id TEXT REFERENCES business_applications(id) ON DELETE CASCADE,
  branch_id TEXT REFERENCES business_branches(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL CHECK(document_type IN ('business_registration','tax_registration','operating_license','owner_identity','representative_authorization','industry_permit','other')),
  storage_key TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK(size_bytes>0),
  sha256 TEXT NOT NULL,
  issuing_authority TEXT,
  issued_at TEXT,
  expires_at TEXT,
  document_status TEXT NOT NULL DEFAULT 'uploaded' CHECK(document_status IN ('uploaded','scan_pending','clean','quarantined','rejected','expired','deleted')),
  uploaded_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_business_documents_business ON business_documents(business_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_business_documents_application ON business_documents(application_id,document_type);

CREATE TABLE IF NOT EXISTS business_application_events (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES business_applications(id) ON DELETE RESTRICT,
  actor_user_id TEXT REFERENCES users(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  reason TEXT,
  evidence_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_business_application_events_application ON business_application_events(application_id,created_at);

CREATE TABLE IF NOT EXISTS store_profiles (
  business_id TEXT PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
  logo_storage_key TEXT,
  cover_storage_key TEXT,
  description TEXT NOT NULL DEFAULT '',
  public_contact_json TEXT NOT NULL DEFAULT '{}',
  payment_options_json TEXT NOT NULL DEFAULT '[]',
  delivery_options_json TEXT NOT NULL DEFAULT '[]',
  publication_status TEXT NOT NULL DEFAULT 'hidden' CHECK(publication_status IN ('hidden','published','unpublished')),
  published_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- A business cannot be made public unless its lifecycle is approved.
CREATE TRIGGER IF NOT EXISTS trg_store_profile_publish_requires_approval
BEFORE UPDATE OF publication_status ON store_profiles
WHEN NEW.publication_status='published'
 AND (SELECT lifecycle_status FROM businesses WHERE id=NEW.business_id)<>'approved'
BEGIN
  SELECT RAISE(ABORT,'only an approved business can publish a store profile');
END;

CREATE TRIGGER IF NOT EXISTS trg_store_profile_insert_publish_requires_approval
BEFORE INSERT ON store_profiles
WHEN NEW.publication_status='published'
 AND (SELECT lifecycle_status FROM businesses WHERE id=NEW.business_id)<>'approved'
BEGIN
  SELECT RAISE(ABORT,'only an approved business can publish a store profile');
END;

-- If an approved business is later suspended/rejected/expired, immediately hide its public store profile.
CREATE TRIGGER IF NOT EXISTS trg_business_unpublish_when_not_approved
AFTER UPDATE OF lifecycle_status ON businesses
WHEN OLD.lifecycle_status='approved' AND NEW.lifecycle_status<>'approved'
BEGIN
  UPDATE store_profiles
     SET publication_status='unpublished',published_at=NULL,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
   WHERE business_id=NEW.id AND publication_status='published';
END;
