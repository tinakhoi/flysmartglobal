-- Step 5.1: extend the official source monitor to additional high-traffic destinations.
-- These are source-discovery links only; no visa-free or visa-required decisions are seeded.
INSERT OR IGNORE INTO legal_sources(id,country_code,jurisdiction,topic,agency,title,url,check_interval_hours) VALUES
('in-indianvisaonline','IN','IN-FEDERAL','visa','Bureau of Immigration / Ministry of Home Affairs, India','India official visa application portal','https://www.indianvisaonline.gov.in/',12),
('ph-evisa-policy','PH','PH-NATIONAL','visa','Philippine Department of Foreign Affairs','Philippines official e-Visa and visa policy portal','https://evisa.gov.ph/visa-policy',12),
('ae-uae-government-visa','AE','AE-FEDERAL','visa','UAE Government / ICP and GDRFA','United Arab Emirates official visa application channels','https://u.ae/en/information-and-services/visa-and-emirates-id/Apply-and-track-visa/where-to-apply-for-entry-permits-or-visas',12),
('sa-visa-official-tourism','SA','SA-NATIONAL','visa','Saudi Ministry of Tourism / official eVisa portal','Saudi Arabia official tourist eVisa portal','https://visa.visitsaudi.com/',12),
('kr-korea-visa-portal-info','KR','KR-NATIONAL','visa','Korea Immigration Service / Ministry of Justice','Republic of Korea official visa portal','https://www.visa.go.kr/',12),
('fr-france-diplomatie-visa','FR','FR-NATIONAL','visa','French Ministry for Europe and Foreign Affairs','France official visa application guidance','https://www.diplomatie.gouv.fr/en/services-to-foreigners/visiting-france/requesting-a-visa',12),
('it-esteri-visa-entry','IT','IT-NATIONAL','visa','Italian Ministry of Foreign Affairs and International Cooperation','Italy official entry visa information','https://www.esteri.it/en/ministero/sportello_info/domandefrequenti/sezione_visti_entrare_in_italia/',12),
('co-cancilleria-visa','CO','CO-NATIONAL','visa','Colombian Ministry of Foreign Affairs','Colombia official visa and transit information','https://www.cancilleria.gov.co/atencion-y-servicio-al-ciudadano/tramites-y-servicios/visa/necesito-un-visa',12),
('cl-chile-abroad-visas','CL','CL-NATIONAL','visa','Ministry of Foreign Affairs of Chile','Chile official visa and entry-permit guidance','https://www.chile.gob.cl/en/blog/visas',12),
('saudi-national-portal-visas','SA','SA-NATIONAL','immigration','Saudi Government National Portal','Saudi Arabia official government visa services overview','https://my.gov.sa/en/content/tourism',24);
