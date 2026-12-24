-- Expand affiliate registry to cover the Money & Payments ecosystem.
-- Existing URLs are seeded as pending: an admin must re-check partner ownership,
-- destination, eligibility and tracking before a public /go redirect is enabled.
CREATE TABLE affiliate_links_expanded (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN (
    'flights','hotels','cars','transfers','tours','esim','insurance',
    'money','atm','remittance','crypto','financial','other'
  )),
  destination_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','paused')),
  verification_note TEXT,
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  verified_at TEXT
);
INSERT INTO affiliate_links_expanded
  (id,slug,provider,category,destination_url,status,verification_note,created_at,updated_at,verified_at)
SELECT id,slug,provider,category,destination_url,status,verification_note,created_at,updated_at,verified_at
FROM affiliate_links;
DROP TABLE affiliate_links;
ALTER TABLE affiliate_links_expanded RENAME TO affiliate_links;
CREATE INDEX IF NOT EXISTS idx_affiliate_links_status ON affiliate_links(status, updated_at DESC);

-- Known FSG tracking URLs already present in the website's partner inventory.
-- They intentionally remain pending until an administrator re-tests each link.
INSERT OR IGNORE INTO affiliate_links
  (id,slug,provider,category,destination_url,status,verification_note)
VALUES
  ('seed-klook-2026','klook','Klook','tours','https://klook.tpo.li/J6j8f2SN','pending','Existing FSG source-code link; re-test redirect and partner attribution before activation.'),
  ('seed-kkday-2026','kkday','KKday','tours','https://kkday.tpo.li/57Qm6Uso','pending','Existing FSG source-code link; verify eligible product category and attribution.'),
  ('seed-tiqets-2026','tiqets','Tiqets','tours','https://tiqets.tpo.li/gIrl6alA','pending','Existing FSG source-code link; re-test redirect and ticket attribution.'),
  ('seed-localrent-2026','localrent','Localrent','cars','https://localrent.tpo.li/5xKPxf9s','pending','Existing FSG source-code link; verify markets and booking attribution.'),
  ('seed-kiwitaxi-2026','kiwitaxi','Kiwitaxi','transfers','https://kiwitaxi.tpo.li/2Fze38Lu','pending','Existing FSG source-code link; verify routes and attribution.'),
  ('seed-airalo-2026','airalo','Airalo','esim','https://airalo.tpo.li/FzRR9rih','pending','Existing FSG source-code link; verify destination packages and attribution.');
