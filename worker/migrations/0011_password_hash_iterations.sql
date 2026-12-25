-- Persist the PBKDF2 work factor used for each account password hash.
-- New hashes use 100,000 rounds, the maximum supported by Cloudflare Workers WebCrypto.
ALTER TABLE users ADD COLUMN password_iterations INTEGER NOT NULL DEFAULT 100000;
