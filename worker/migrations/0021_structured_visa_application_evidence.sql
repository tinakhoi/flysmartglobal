-- Step 5.1: structured visa application evidence beyond a single fee and free-text checklist.
-- Arrays are JSON so the admin workflow can preserve exact official forms, itemized costs and procedural steps.
ALTER TABLE visa_application_routes ADD COLUMN forms_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE visa_application_routes ADD COLUMN fee_items_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE visa_application_routes ADD COLUMN payment_methods_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE visa_application_routes ADD COLUMN originals_copies_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE visa_application_routes ADD COLUMN application_steps_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE visa_application_routes ADD COLUMN appointment_wait_min_days INTEGER;
ALTER TABLE visa_application_routes ADD COLUMN appointment_wait_max_days INTEGER;
ALTER TABLE visa_application_routes ADD COLUMN appointment_wait_notes TEXT;
ALTER TABLE visa_application_routes ADD COLUMN form_language TEXT;
ALTER TABLE visa_application_routes ADD COLUMN form_version TEXT;
ALTER TABLE visa_application_routes ADD COLUMN passport_return_notes TEXT;
ALTER TABLE visa_application_routes ADD COLUMN processing_source_url TEXT;
CREATE INDEX IF NOT EXISTS idx_visa_application_wait_window ON visa_application_routes(status,destination_country,appointment_wait_min_days,appointment_wait_max_days);
