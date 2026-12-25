-- Step 5.1: official government visa and border-entry sources for Oceania, Asia and Türkiye.
-- Source links only; they are monitored for change but do not automatically publish legal rules.
INSERT OR IGNORE INTO legal_sources(id,country_code,jurisdiction,topic,agency,title,url,check_interval_hours) VALUES
('au-visitor-visa','AU','AU-NATIONAL','visa','Australian Department of Home Affairs','Australia Visitor visa subclass 600 and official visa processing guidance','https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/visitor-600',12),
('nz-visitor-visa','NZ','NZ-NATIONAL','visa','Immigration New Zealand','New Zealand Visitor Visa and official entry requirements','https://www.immigration.govt.nz/visas/visitor-visa/',12),
('nz-visa-waiver','NZ','NZ-NATIONAL','immigration','Immigration New Zealand','New Zealand visa waiver countries and NZeTA requirements','https://www.immigration.govt.nz/visit/what-you-need-to-visit-new-zealand/visa-waiver-countries-and-territories/',12),
('sg-entry-visa','SG','SG-NATIONAL','visa','Immigration and Checkpoints Authority','Singapore official visa guidelines and application routes','https://www.ica.gov.sg/information-and-e-services/entry-and-departure/entering-singapore/visa-guidelines/apply-for-an-entry-visa',12),
('sg-entry-requirements','SG','SG-NATIONAL','border_entry','Immigration and Checkpoints Authority','Singapore official entry requirements checker and visitor guidance','https://www.ica.gov.sg/information-and-e-services/entry-and-departure/entering-singapore',12),
('tr-visa-mfa','TR','TR-NATIONAL','visa','Republic of Türkiye Ministry of Foreign Affairs','Türkiye official visa information for foreigners','https://www.mfa.gov.tr/visa-information-for-foreigners.en.mfa',12);
