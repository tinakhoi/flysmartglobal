-- Extend source discovery with additional official mission and application portals.
INSERT OR IGNORE INTO legal_sources(id,country_code,jurisdiction,topic,agency,title,url,check_interval_hours) VALUES
('mx-sre-foreign-visas','MX','MX-FEDERAL','visa','Secretaría de Relaciones Exteriores','Mexico official visa information and consular filing portal','https://www.gob.mx/sre/acciones-y-programas/visas-para-extranjeros',24),
('us-state-visa-posts','US','US-FEDERAL','consular_directory','U.S. Department of State','U.S. visa issuing posts and consular locations','https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/list-of-posts.html',24),
('ca-ircc-international-offices','CA','CA-FEDERAL','consular_directory','Immigration, Refugees and Citizenship Canada','IRCC international visa offices','https://www.canada.ca/en/immigration-refugees-citizenship/corporate/contact-ircc/offices/international-visa-offices.html',24),
('gb-visa-application-centres','GB','GB-UK','consular_directory','UK Visas and Immigration','Find an official UK visa application centre','https://www.gov.uk/find-a-visa-application-centre',24),
('es-consular-services-directory','ES','ES-NATIONAL','consular_directory','Ministerio de Asuntos Exteriores, Unión Europea y Cooperación','Spain official consular services and offices','https://www.exteriores.gob.es/en/ServiciosAlCiudadano/Paginas/Servicios-consulares.aspx',24),
('vn-mofa-missions','VN','VN-NATIONAL','consular_directory','Ministry of Foreign Affairs of Vietnam','Vietnam official diplomatic missions directory','https://mofa.gov.vn/en/cn_vakv/',24),
('es-schengen-visa-processing-law','ES','ES-SCHENGEN','processing_times','European Union / EUR-Lex','Schengen short-stay visa decision period under Visa Code','https://eur-lex.europa.eu/eli/reg/2009/810/oj/eng',24),
('vn-evisa-processing-portal','VN','VN-NATIONAL','processing_times','Vietnam Immigration Department / Ministry of Public Security','Vietnam official e-Visa application and processing portal','https://evisa.gov.vn/',12),
('mx-sre-visa-appointments','MX','MX-FEDERAL','appointment_portal','Secretaría de Relaciones Exteriores','Mexico official consular visa appointment portal','https://citas.sre.gob.mx/',12);

-- Step 5.1 extension: destination-specific visa application procedures and consular jurisdiction.
-- Explicit entry outcome prevents a verified source reference from being mistaken for a visa-free decision.
ALTER TABLE visa_rules ADD COLUMN entry_outcome TEXT NOT NULL DEFAULT 'unknown'
  CHECK(entry_outcome IN ('visa_free','visa_required','evisa','electronic_authorization','visa_on_arrival','conditional','transit_only','unknown'));
ALTER TABLE visa_readiness_reports ADD COLUMN stay_days INTEGER CHECK(stay_days IS NULL OR stay_days BETWEEN 1 AND 3650);

-- Empty registry means no verified application instructions; never infer a process.
CREATE TABLE IF NOT EXISTS visa_application_offices (
  id TEXT PRIMARY KEY,
  destination_country TEXT NOT NULL,
  office_name TEXT NOT NULL,
  office_type TEXT NOT NULL CHECK(office_type IN ('embassy','consulate','high_commission','visa_application_centre','immigration_authority','online_portal','representing_mission','other')),
  address TEXT,
  city TEXT,
  host_country TEXT,
  phone TEXT,
  email TEXT,
  website_url TEXT,
  appointment_url TEXT,
  jurisdiction_description TEXT NOT NULL,
  accepted_residence_countries_json TEXT NOT NULL DEFAULT '[]',
  third_country_applicants TEXT NOT NULL DEFAULT 'unknown' CHECK(third_country_applicants IN ('yes','no','conditional','unknown')),
  submission_modes_json TEXT NOT NULL DEFAULT '[]',
  source_url TEXT NOT NULL,
  last_verified_at TEXT,
  effective_from TEXT NOT NULL,
  effective_to TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','verified','future_effective','conflicting','withdrawn')),
  reviewer_id TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(length(destination_country)=2),
  CHECK(length(source_url)<=1000),
  CHECK(effective_to IS NULL OR effective_to>=effective_from),
  CHECK(status!='verified' OR (reviewer_id IS NOT NULL AND last_verified_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_visa_offices_country_status
  ON visa_application_offices(destination_country,status,host_country);

CREATE TABLE IF NOT EXISTS visa_application_routes (
  id TEXT PRIMARY KEY,
  route_version INTEGER NOT NULL DEFAULT 1 CHECK(route_version>0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','verified','future_effective','conflicting','withdrawn')),
  destination_country TEXT NOT NULL,
  passport_nationality TEXT NOT NULL,
  passport_type TEXT NOT NULL DEFAULT '*',
  residence_country TEXT NOT NULL DEFAULT '*',
  purpose TEXT NOT NULL,
  minimum_stay_days INTEGER,
  maximum_stay_days INTEGER,
  visa_category TEXT NOT NULL,
  application_method TEXT NOT NULL CHECK(application_method IN ('visa_free','electronic_authorization','evisa','online_application','in_person','mail','authorized_center','visa_on_arrival','diplomatic_channel','unknown')),
  authority_name TEXT NOT NULL,
  office_id TEXT REFERENCES visa_application_offices(id),
  application_url TEXT,
  appointment_url TEXT,
  terms_url TEXT,
  authority_url TEXT NOT NULL,
  third_country_applications_allowed TEXT NOT NULL DEFAULT 'unknown' CHECK(third_country_applications_allowed IN ('yes','no','conditional','unknown')),
  third_country_conditions TEXT,
  interview_requirement TEXT NOT NULL DEFAULT 'unknown' CHECK(interview_requirement IN ('required','not_required','conditional','unknown')),
  biometrics_requirement TEXT NOT NULL DEFAULT 'unknown' CHECK(biometrics_requirement IN ('required','not_required','conditional','unknown')),
  passport_submission TEXT NOT NULL DEFAULT 'unknown' CHECK(passport_submission IN ('in_person','mail','after_decision','electronic_only','not_required','unknown')),
  decision_delivery TEXT NOT NULL DEFAULT 'unknown' CHECK(decision_delivery IN ('passport_pickup','courier','online_account','email','on_arrival','unknown')),
  requirements_json TEXT NOT NULL DEFAULT '[]',
  fee_amount REAL,
  fee_currency TEXT,
  fee_notes TEXT,
  processing_min_days INTEGER,
  processing_max_days INTEGER,
  processing_notes TEXT,
  effective_from TEXT NOT NULL,
  effective_to TEXT,
  source_url TEXT NOT NULL,
  source_published_at TEXT,
  last_verified_at TEXT,
  reviewer_id TEXT,
  review_note TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(length(destination_country)=2),
  CHECK(passport_nationality='*' OR length(passport_nationality)=2),
  CHECK(residence_country='*' OR length(residence_country)=2),
  CHECK(length(source_url)<=1000),
  CHECK(length(authority_url)<=1000),
  CHECK(minimum_stay_days IS NULL OR minimum_stay_days>=1),
  CHECK(maximum_stay_days IS NULL OR maximum_stay_days>=1),
  CHECK(minimum_stay_days IS NULL OR maximum_stay_days IS NULL OR maximum_stay_days>=minimum_stay_days),
  CHECK(fee_amount IS NULL OR fee_amount>=0),
  CHECK(fee_currency IS NULL OR length(fee_currency)=3),
  CHECK(processing_min_days IS NULL OR processing_min_days>=0),
  CHECK(processing_max_days IS NULL OR processing_max_days>=0),
  CHECK(processing_min_days IS NULL OR processing_max_days IS NULL OR processing_max_days>=processing_min_days),
  CHECK(effective_to IS NULL OR effective_to>=effective_from),
  CHECK(status!='verified' OR (reviewer_id IS NOT NULL AND last_verified_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_visa_application_route_lookup
  ON visa_application_routes(status,destination_country,passport_nationality,residence_country,purpose,effective_from,effective_to);
CREATE INDEX IF NOT EXISTS idx_visa_application_route_office
  ON visa_application_routes(office_id,status);

CREATE TABLE IF NOT EXISTS visa_application_route_versions (
  id TEXT PRIMARY KEY,
  route_id TEXT NOT NULL REFERENCES visa_application_routes(id) ON DELETE CASCADE,
  route_version INTEGER NOT NULL,
  snapshot_json TEXT NOT NULL,
  changed_by TEXT,
  change_reason TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(route_id,route_version)
);
CREATE INDEX IF NOT EXISTS idx_visa_application_versions
  ON visa_application_route_versions(route_id,route_version DESC);

CREATE TABLE IF NOT EXISTS visa_application_office_versions (
  id TEXT PRIMARY KEY,
  office_id TEXT NOT NULL REFERENCES visa_application_offices(id) ON DELETE CASCADE,
  office_version INTEGER NOT NULL,
  snapshot_json TEXT NOT NULL,
  changed_by TEXT,
  change_reason TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(office_id,office_version)
);
