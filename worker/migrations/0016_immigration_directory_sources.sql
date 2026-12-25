-- Step 5.1: official consular directory, fee and processing-time source links.
-- These are source-discovery records, not office-level VAC listings or structured fee/time claims.
INSERT OR IGNORE INTO legal_sources(id,country_code,jurisdiction,topic,agency,title,url,check_interval_hours) VALUES
('mx-sre-embassy-directory','MX','MX-FEDERAL','consular_directory','Secretaría de Relaciones Exteriores','Mexico official embassies abroad directory','https://portales.sre.gob.mx/directorio/embajadas-de-mexico-en-el-exterior',24),
('mx-sre-consulate-directory','MX','MX-FEDERAL','consular_directory','Secretaría de Relaciones Exteriores','Mexico official consulates abroad directory','https://portales.sre.gob.mx/directorio/cancilleria/organigrama/89-directorio/consulados/1519-consulados-de-mexico-en-exterior',24),
('mx-inm-fees-directory','MX','MX-FEDERAL','fees','Instituto Nacional de Migración','Mexico immigration fees 2026','https://www.gob.mx/inm/es/articulos/tarifas-de-derechos-migratorios-2026',12),
('us-embassy-directory','US','US-FEDERAL','consular_directory','U.S. Department of State','U.S. embassies and consulates directory','https://www.usembassy.gov/',24),
('us-visa-global-wait-times','US','US-FEDERAL','processing_times','U.S. Department of State','Global visa appointment wait times','https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/global-visa-wait-times.html',12),
('ca-embassy-directory','CA','CA-FEDERAL','consular_directory','Global Affairs Canada','Canadian embassies, consulates and offices directory','https://travel.gc.ca/assistance/embassies-consulates',24),
('ca-ircc-processing-times','CA','CA-FEDERAL','processing_times','Immigration, Refugees and Citizenship Canada','IRCC application processing times','https://www.canada.ca/en/immigration-refugees-citizenship/services/application/check-processing-times.html',12),
('gb-embassy-directory','GB','GB-UK','consular_directory','Foreign, Commonwealth & Development Office','UK embassies, high commissions and consulates directory','https://www.gov.uk/world/embassies',24),
('gb-visa-processing-times','GB','GB-UK','processing_times','UK Visas and Immigration','UK visa processing times outside the UK','https://www.gov.uk/guidance/visa-processing-times-applications-outside-the-uk',12),
('es-consular-directory','ES','ES-NATIONAL','consular_directory','Ministerio de Asuntos Exteriores, Unión Europea y Cooperación','Spain consular services and representation search','https://www.exteriores.gob.es/en/ServiciosAlCiudadano/Paginas/Servicios-consulares.aspx',24),
('vn-consular-directory','VN','VN-NATIONAL','consular_directory','Ministry of Foreign Affairs of Vietnam','Vietnam consular information portal','https://lanhsuvietnam.gov.vn/',24),
('vn-evisa-fees-portal','VN','VN-NATIONAL','fees','Vietnam Immigration Department / Ministry of Public Security','Vietnam official e-Visa portal and fee information','https://evisa.gov.vn/',12);
