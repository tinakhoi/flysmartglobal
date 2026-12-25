-- Step 5.1: expand monitored official immigration source catalogue beyond the initial six jurisdictions.
-- Source-discovery links only. This migration does not seed visa decisions, fees, or application outcomes.
INSERT OR IGNORE INTO legal_sources(id,country_code,jurisdiction,topic,agency,title,url,check_interval_hours) VALUES
('au-home-affairs-visitor-visa','AU','AU-FEDERAL','visa','Australian Department of Home Affairs','Australia official visitor visa information','https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/visitor-600',12),
('jp-mofa-visa-information','JP','JP-NATIONAL','visa','Japan Ministry of Foreign Affairs','Japan official visa information for foreign visitors','https://www.mofa.go.jp/j_info/visit/visa/',12),
('sg-ica-visa-guidelines','SG','SG-NATIONAL','visa','Singapore Immigration & Checkpoints Authority','Singapore official visa and entry guidelines','https://www.ica.gov.sg/information-and-e-services/entry-and-departure/entering-singapore/visa-guidelines/apply-for-an-entry-visa',12),
('th-evisa-tourist-visa','TH','TH-NATIONAL','visa','Ministry of Foreign Affairs of Thailand','Thailand official e-Visa tourist visa information','https://thaievisa.go.th/visa/tourist-visa',12),
('my-immigration-visa-requirements','MY','MY-FEDERAL','visa','Immigration Department of Malaysia','Malaysia official visa requirement by country','https://www.imi.gov.my/index.php/en/main-services/visa/visa-requirement-by-country/',12),
('nz-immigration-visitor-visa','NZ','NZ-NATIONAL','visa','Immigration New Zealand','New Zealand official visitor visa information','https://www.immigration.govt.nz/visas/visitor-visa/',12),
('za-government-visitor-visa','ZA','ZA-NATIONAL','visa','South African Government','South Africa official visitor and transit visa guidance','https://www.gov.za/services/temporary-residence/visa',12),
('tr-mfa-visa-information','TR','TR-NATIONAL','visa','Republic of Türkiye Ministry of Foreign Affairs','Türkiye official visa information for foreigners','https://www.mfa.gov.tr/visa-information-for-foreigners.en.mfa',12),
('br-gov-foreign-visa-service','BR','BR-FEDERAL','visa','Government of Brazil','Brazil official visa application information','https://www.gov.br/pt-br/servicos/obter-visto-para-viajar-ao-brasil',12),
('id-immigration-evisa-portal','ID','ID-NATIONAL','visa','Directorate General of Immigration, Indonesia','Indonesia official e-Visa application portal','https://evisa.imigrasi.go.id/',12);
