-- Step 5.0.2 Phase 1 foundation: Connect profiles, authentication methods,
-- verification challenges, devices, sessions, security events and public identifiers.
-- Existing users/sessions tables remain compatible during migration; new auth code
-- must use authentication_methods as the credential source of truth.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  display_name TEXT NOT NULL,
  avatar_object_key TEXT,
  bio TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'en',
  timezone TEXT,
  profile_visibility TEXT NOT NULL DEFAULT 'connections' CHECK(profile_visibility IN ('private','connections','public')),
  discoverable_by_username INTEGER NOT NULL DEFAULT 1 CHECK(discoverable_by_username IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_user_profiles_username ON user_profiles(username COLLATE NOCASE);

CREATE TABLE IF NOT EXISTS authentication_methods (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  method_type TEXT NOT NULL CHECK(method_type IN ('email','phone','password','google','apple','passkey','totp')),
  identifier_normalized TEXT,
  provider_subject TEXT,
  credential_hash TEXT,
  credential_algorithm TEXT,
  credential_parameters_json TEXT NOT NULL DEFAULT '{}',
  verified_at TEXT,
  last_used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK((method_type IN ('email','phone') AND identifier_normalized IS NOT NULL) OR method_type NOT IN ('email','phone')),
  CHECK((method_type IN ('google','apple') AND provider_subject IS NOT NULL) OR method_type NOT IN ('google','apple'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_auth_method_identifier ON authentication_methods(method_type, identifier_normalized) WHERE identifier_normalized IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_auth_provider_subject ON authentication_methods(method_type, provider_subject) WHERE provider_subject IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_auth_methods_user ON authentication_methods(user_id, method_type);

CREATE TABLE IF NOT EXISTS verification_challenges (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK(purpose IN ('registration','email_change','phone_change','login','mfa','recovery','sensitive_action')),
  channel TEXT NOT NULL CHECK(channel IN ('email','sms','voice','totp','push')),
  destination_hash TEXT NOT NULL,
  challenge_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK(failed_attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK(max_attempts BETWEEN 1 AND 10),
  consumed_at TEXT,
  delivery_status TEXT NOT NULL DEFAULT 'pending' CHECK(delivery_status IN ('pending','sent','failed','unknown')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_verification_challenges_destination ON verification_challenges(destination_hash, purpose, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verification_challenges_expiry ON verification_challenges(expires_at, consumed_at);

CREATE TABLE IF NOT EXISTS user_devices (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK(platform IN ('web','android','ios','other')),
  device_label TEXT NOT NULL DEFAULT '',
  device_fingerprint_hash TEXT,
  push_provider TEXT CHECK(push_provider IN ('fcm','apns','webpush')),
  push_token_ciphertext TEXT,
  trusted_at TEXT,
  last_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_user_devices_user ON user_devices(user_id, revoked_at, last_seen_at DESC);

CREATE TABLE IF NOT EXISTS user_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id TEXT REFERENCES user_devices(id) ON DELETE SET NULL,
  access_jti_hash TEXT,
  refresh_token_hash TEXT NOT NULL UNIQUE,
  token_family_id TEXT NOT NULL,
  previous_session_id TEXT,
  expires_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  revoked_at TEXT,
  revoke_reason TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id, revoked_at, expires_at);
CREATE INDEX IF NOT EXISTS idx_user_sessions_family ON user_sessions(token_family_id, revoked_at);

CREATE TABLE IF NOT EXISTS security_events (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  device_id TEXT REFERENCES user_devices(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK(severity IN ('info','warning','high','critical')),
  source_ip_hash TEXT,
  user_agent_hash TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_security_events_user_time ON security_events(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_type_time ON security_events(event_type, created_at DESC);

CREATE TABLE IF NOT EXISTS connect_identifiers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  identifier_type TEXT NOT NULL CHECK(identifier_type IN ('public_connect_id','chat_id')),
  identifier_value TEXT NOT NULL UNIQUE,
  discoverable INTEGER NOT NULL DEFAULT 1 CHECK(discoverable IN (0,1)),
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(user_id, identifier_type)
);
CREATE INDEX IF NOT EXISTS idx_connect_identifiers_lookup ON connect_identifiers(identifier_type, identifier_value, revoked_at);

-- Public key material only. Private identity keys and private prekeys never leave clients.
CREATE TABLE IF NOT EXISTS device_key_bundles (
  device_id TEXT PRIMARY KEY REFERENCES user_devices(id) ON DELETE CASCADE,
  protocol_version TEXT NOT NULL,
  identity_public_key TEXT NOT NULL,
  signed_prekey_public TEXT NOT NULL,
  signed_prekey_signature TEXT NOT NULL,
  registration_id INTEGER NOT NULL,
  key_fingerprint TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS device_prekeys (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL REFERENCES user_devices(id) ON DELETE CASCADE,
  prekey_id INTEGER NOT NULL,
  public_key TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(device_id, prekey_id)
);
CREATE INDEX IF NOT EXISTS idx_device_prekeys_available ON device_prekeys(device_id, consumed_at);
