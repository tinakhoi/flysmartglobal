-- Step 5.1: register free, attribution-required global visa reference catalogues.
-- These are monitored as reference sources, not promoted into verified legal rules.
INSERT OR IGNORE INTO legal_sources
(id,country_code,jurisdiction,topic,agency,title,url,check_interval_hours)
VALUES
('global-travelrequirements-dataset','GL','GLOBAL','visa_reference_dataset','TravelRequirements.info / AXG Sp. z o.o.','Global entry requirements dataset (199 passports x 199 destinations; CC BY 4.0)','https://travelrequirements.info/data/index.json',24),
('global-official-evisa-portals','GL','GLOBAL','application_portals','Passport Privilege','Official eVisa and eTA portal catalogue (CC BY 4.0; government and third-party labels)','https://passportprivilege.co/data/official-visa-sites.json',24),
('ca-ircc-immigration-rss','CA','CA-FEDERAL','immigration_news','Immigration, Refugees and Citizenship Canada','IRCC official immigration newsroom Atom feed','https://api.io.canada.ca/io-server/gc/news/en/v2?dept=departmentofcitizenshipandimmigration&sort=publishedDate&orderBy=desc&pick=50&format=atom&atomtitle=Immigration%20Refugees%20and%20Citizenship%20Canada',6),
('global-expato-visa-guides','GL','GLOBAL','visa_application_reference','Expato','Free visa routes, application steps and source-linked guides (21-country coverage; reference only)','https://expato.ai/developers',24);
