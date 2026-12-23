-- Curated official travel-safety references. Scope is explicit: nationality, destination and route determine applicability.
-- Extend the shared source registry with the metadata required for human verification.
ALTER TABLE legal_sources ADD COLUMN audience TEXT;
ALTER TABLE legal_sources ADD COLUMN last_verified_at TEXT;
ALTER TABLE legal_sources ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'needs_recheck'
  CHECK(verification_status IN ('verified','needs_recheck','inactive'));

-- These rows are monitored by the existing six-hour source checker. Page changes only create human-review items.
INSERT OR IGNORE INTO legal_sources(id,country_code,jurisdiction,topic,agency,title,url,check_interval_hours) VALUES
('mx-travel-safety-911','MX','MX-FEDERAL','travel_safety_emergency','Gobierno de México','National emergency number 911','https://www.gob.mx/911/es/articulos/servicio-de-atencion-de-llamadas-de-emergencias-9-1-1?idiom=es',6),
('mx-cdmx-travel-emergency','MX','MX-CDMX','travel_safety_emergency','Mexico City Government / MexicoCity.CDMX','Mexico City emergency and tourist assistance','https://mexicocity.cdmx.gob.mx/e/emergency/?lang=en',6),
('mx-cdmx-c5-travel-safety','MX','MX-CDMX','travel_safety_emergency_coordination','Gobierno de la Ciudad de México','C5 emergency coordination center','https://gobierno.cdmx.gob.mx/acciones/c5/',6),
('us-passport-lost-abroad','US','US-CITIZENS-ABROAD','travel_safety_passport','U.S. Department of State','Lost or stolen U.S. passport abroad','https://travel.state.gov/en/international-travel/help-abroad/lost-stolen-passport.html',12),
('nl-passport-lost-abroad','NL','NL-DUTCH-NATIONALS-ABROAD','travel_safety_passport','Netherlands Worldwide','Lost or stolen Dutch passport or ID abroad','https://www.netherlandsworldwide.nl/passport-id-card/lost-stolen',12),
('us-dot-baggage-rights','US','US-ROUTE-AND-TREATY-SCOPE','travel_safety_baggage','U.S. Department of Transportation','Lost, delayed or damaged baggage','https://www.transportation.gov/lost-delayed-or-damaged-baggage',12),
('us-state-travel-insurance','US','US-CITIZENS-ABROAD','travel_safety_insurance','U.S. Department of State','Travel insurance guidance','https://travel.state.gov/en/international-travel/planning/guidance/insurance.html',24),
('us-state-travel-scams','US','US-CITIZENS-ABROAD','travel_safety_scams','U.S. Department of State','Travel scams guidance','https://travel.state.gov/en/international-travel/travel-advisories/scams.html',24),
('uk-fcdo-mexico-advisory','GB','GB-BRITISH-NATIONALS','travel_safety_advisory','UK Foreign, Commonwealth & Development Office','Mexico travel advice: safety and security','https://www.gov.uk/foreign-travel-advice/mexico/safety-and-security',6),
('us-state-mexico-advisory','US','US-CITIZENS-ABROAD','travel_safety_advisory','U.S. Department of State','Mexico travel advisory','https://travel.state.gov/en/international-travel/travel-advisories/mexico.html',6),
('us-embassy-mexico-consular','US','US-MEXICO-POST','travel_safety_consular','U.S. Embassy & Consulates in Mexico','U.S. citizen emergency and consular contacts in Mexico','https://mx.usembassy.gov/contact/',12),
('us-embassy-global-directory','US','US-GLOBAL','travel_safety_consular','U.S. Department of State','Official U.S. missions and consular services directory','https://www.usembassy.gov/',12),
('nl-worldwide-contact-directory','NL','NL-GLOBAL','travel_safety_consular','Netherlands Worldwide / Ministry of Foreign Affairs','Dutch embassy and consulate contact directory','https://www.netherlandsworldwide.nl/contact',12),
('uk-world-embassy-directory','GB','GB-GLOBAL','travel_safety_consular','UK Foreign, Commonwealth & Development Office','British embassy, high commission and consulate directory','https://www.gov.uk/world/embassies',12),
('mx-sre-representations-directory','MX','MX-GLOBAL','travel_safety_consular','Secretaría de Relaciones Exteriores','Mexican representations abroad directory','https://www.gob.mx/sre/documentos/representaciones-de-mexico-en-resto-del-mundo',12),
('vn-consular-overseas-missions','VN','VN-GLOBAL','travel_safety_consular','Ministry of Foreign Affairs / Consular Department','Vietnamese overseas missions and consular portal','https://lanhsuvietnam.gov.vn/',12);

-- Manual verification metadata. "verified" is assigned only to sources reviewed for URL, content and audience.
UPDATE legal_sources SET audience='Anyone in Mexico; local police, ambulance, fire and civil-protection emergencies',last_verified_at='2026-12-23T00:00:00Z',verification_status='verified' WHERE id='mx-travel-safety-911';
UPDATE legal_sources SET audience='People in Mexico City, including international visitors',last_verified_at='2026-12-23T00:00:00Z',verification_status='verified' WHERE id='mx-cdmx-travel-emergency';
UPDATE legal_sources SET audience='Mexico City local emergency coordination; recheck this page before relying on specific service details',verification_status='needs_recheck' WHERE id='mx-cdmx-c5-travel-safety';
UPDATE legal_sources SET audience='U.S. citizens abroad; not a general passport procedure for other nationalities',last_verified_at='2026-12-23T00:00:00Z',verification_status='verified' WHERE id='us-passport-lost-abroad';
UPDATE legal_sources SET audience='Dutch nationals abroad; procedures depend on residence and destination',last_verified_at='2026-12-23T00:00:00Z',verification_status='verified' WHERE id='nl-passport-lost-abroad';
UPDATE legal_sources SET audience='U.S. domestic flights; international itineraries only as applicable under treaty and route rules',last_verified_at='2026-12-23T00:00:00Z',verification_status='verified' WHERE id='us-dot-baggage-rights';
UPDATE legal_sources SET audience='U.S. citizens planning or taking trips abroad; insurance coverage remains policy-specific',last_verified_at='2026-12-23T00:00:00Z',verification_status='verified' WHERE id='us-state-travel-insurance';
UPDATE legal_sources SET audience='U.S. citizens and U.S. travel guidance; not a universal government scam bulletin',last_verified_at='2026-12-23T00:00:00Z',verification_status='verified' WHERE id='us-state-travel-scams';
UPDATE legal_sources SET audience='British nationals and UK government travel advice; not a universal legal rule',last_verified_at='2026-12-23T00:00:00Z',verification_status='verified' WHERE id='uk-fcdo-mexico-advisory';
UPDATE legal_sources SET audience='U.S. citizens and U.S. government travel advice; not a universal travel advisory',last_verified_at='2026-12-23T00:00:00Z',verification_status='verified' WHERE id='us-state-mexico-advisory';
UPDATE legal_sources SET audience='U.S. citizens in Mexico; consular services and emergency contact instructions',last_verified_at='2026-12-23T00:00:00Z',verification_status='verified' WHERE id='us-embassy-mexico-consular';
UPDATE legal_sources SET audience='U.S. citizens abroad; worldwide U.S. mission directory',last_verified_at='2026-12-23T00:00:00Z',verification_status='verified' WHERE id='us-embassy-global-directory';
UPDATE legal_sources SET audience='Dutch nationals abroad; Netherlands Worldwide contact and embassy/consulate directory',last_verified_at='2026-12-23T00:00:00Z',verification_status='verified' WHERE id='nl-worldwide-contact-directory';
UPDATE legal_sources SET audience='British nationals abroad; official UK embassy, high commission and consulate directory',last_verified_at='2026-12-23T00:00:00Z',verification_status='verified' WHERE id='uk-world-embassy-directory';
UPDATE legal_sources SET audience='Mexican nationals abroad; SRE representations directory; verify current office details',verification_status='needs_recheck' WHERE id='mx-sre-representations-directory';
UPDATE legal_sources SET audience='Vietnamese nationals abroad; Ministry of Foreign Affairs consular portal; individual mission details need recheck',verification_status='needs_recheck' WHERE id='vn-consular-overseas-missions';
