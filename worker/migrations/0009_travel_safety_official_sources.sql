-- Curated official travel-safety references. Scope is explicit: nationality, destination and route determine applicability.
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
('us-embassy-mexico-consular','US','US-MEXICO-POST','travel_safety_consular','U.S. Embassy & Consulates in Mexico','U.S. citizen emergency and consular contacts in Mexico','https://mx.usembassy.gov/contact/',12);
