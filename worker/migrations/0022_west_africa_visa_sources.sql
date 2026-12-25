-- Step 5.1: add verified official visa portals for Ghana and Nigeria.
-- These records are monitored source links only, not visa decisions or fee/processing assertions.
INSERT OR IGNORE INTO legal_sources(id,country_code,jurisdiction,topic,agency,title,url,check_interval_hours) VALUES
('gh-immigration-evisa','GH','GH-NATIONAL','visa','Ghana Immigration Service / Ministry of Foreign Affairs','Ghana official e-Visa application and information portal','https://evisa.immigration.gov.gh/visa-information',12),
('gh-diplomatic-visa-portal','GH','GH-NATIONAL','visa','Ghana Ministry of Foreign Affairs / Ghana Immigration Service','Ghana official diplomatic mission visa application portal','https://visa.immigration.gov.gh/',12),
('ng-immigration-evisa','NG','NG-NATIONAL','visa','Nigeria Immigration Service','Nigeria official e-Visa portal','https://evisa.immigration.gov.ng/',12),
('ng-immigration-visa-application','NG','NG-NATIONAL','visa','Nigeria Immigration Service','Nigeria official embassy visa application portal','https://visa.immigration.gov.ng/',12);
