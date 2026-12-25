-- Step 5.1: expand official government visa/eVisa source monitoring across regions.
-- These are discovery/monitoring links only. They do not assert eligibility, fee amounts, or processing times.
-- Each source must still be checked for availability, provenance and content; rules remain human-reviewed.
INSERT OR IGNORE INTO legal_sources(id,country_code,jurisdiction,topic,agency,title,url,check_interval_hours) VALUES
('in-evisa','IN','IN-NATIONAL','visa','Ministry of External Affairs / Bureau of Immigration','Indian Visa Online e-Visa portal','https://indianvisaonline.gov.in/evisa/',12),
('id-evisa','ID','ID-NATIONAL','visa','Directorate General of Immigration','Official Indonesian e-Visa portal','https://evisa.imigrasi.go.id/',12),
('my-evisa','MY','MY-NATIONAL','visa','Immigration Department of Malaysia','Official Malaysia eVISA portal','https://malaysiavisa.imi.gov.my/evisa/evisa.jsp',12),
('ke-eta','KE','KE-NATIONAL','visa','Directorate of Immigration Services','Kenya Electronic Travel Authorisation portal','https://www.etakenya.go.ke/',12),
('lk-eta','LK','LK-NATIONAL','visa','Department of Immigration and Emigration','Sri Lanka Electronic Travel Authorisation portal','https://eta.gov.lk/slvisa/',12),
('eg-evisa','EG','EG-NATIONAL','visa','Ministry of Interior / Egyptian e-Visa system','Egypt official e-Visa portal','https://www.visa2egypt.gov.eg/',12),
('ma-evisa','MA','MA-NATIONAL','visa','Ministry of Foreign Affairs, African Cooperation and Moroccan Expatriates','Morocco Acces Maroc e-Visa portal','https://www.acces-maroc.ma/',12),
('om-evisa','OM','OM-NATIONAL','visa','Royal Oman Police','Oman e-Visa portal','https://evisa.rop.gov.om/en/home',12),
('ge-evisa','GE','GE-NATIONAL','visa','Ministry of Foreign Affairs','Georgia e-Visa portal','https://www.evisa.gov.ge/GeoVisa/',12),
('uz-evisa','UZ','UZ-NATIONAL','visa','Ministry of Foreign Affairs','Uzbekistan e-Visa portal','https://e-visa.gov.uz/',12),
('kh-evisa','KH','KH-NATIONAL','visa','Ministry of Foreign Affairs and International Cooperation','Cambodia official e-Visa portal','https://www.evisa.gov.kh/',12),
('th-evisa','TH','TH-NATIONAL','visa','Ministry of Foreign Affairs','Thailand e-Visa portal','https://www.thaievisa.go.th/',12),
('ph-evisa','PH','PH-NATIONAL','visa','Department of Foreign Affairs / Bureau of Immigration','Philippines e-Visa portal','https://evisa.gov.ph/',12),
('kw-evisa','KW','KW-NATIONAL','visa','Ministry of Interior','Kuwait visa portal','https://kuwaitvisa.moi.gov.kw/',12),
('kg-evisa','KG','KG-NATIONAL','visa','Ministry of Foreign Affairs','Kyrgyz Republic e-Visa portal','https://www.evisa.e-gov.kg/',12),
('la-evisa','LA','LA-NATIONAL','visa','Lao Ministry of Foreign Affairs','Lao PDR official e-Visa system','https://laoevisa.gov.la/',12),
('et-evisa','ET','ET-NATIONAL','visa','Ethiopian Immigration and Citizenship Service','Ethiopia e-Visa portal','https://www.evisa.gov.et/',12),
('am-evisa','AM','AM-NATIONAL','visa','Ministry of Foreign Affairs','Armenia e-Visa portal','https://evisa.mfa.am/',12),
('az-evisa','AZ','AZ-NATIONAL','visa','State Agency for Public Service and Social Innovations','Azerbaijan ASAN e-Visa portal','https://evisa.gov.az/en/',12),
('bh-evisa','BH','BH-NATIONAL','visa','Nationality, Passports and Residence Affairs','Bahrain e-Visa portal','https://www.evisa.gov.bh/',12),
('ao-evisa','AO','AO-NATIONAL','visa','Migration and Foreigners Service','Angola e-Visa portal','https://evisa.ao/',12),
('bj-evisa','BJ','BJ-NATIONAL','visa','Government of Benin','Benin official e-Visa portal','https://evisa.bj/',12),
('kg-visa-mfa','KG','KG-NATIONAL','visa','Ministry of Foreign Affairs','Kyrgyz Republic consular and visa source','https://mfa.gov.kg/en/consular-issues/visa-issues',12),
('jp-mofa-visa','JP','JP-NATIONAL','visa','Ministry of Foreign Affairs','Japan visa information and eVISA information','https://www.mofa.go.jp/j_info/visit/visa/',12);
