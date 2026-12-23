-- FLYSMARTGLOBAL Travel Wallet + immutable double-entry ledger foundation.
-- Schema only: no payments, custody, cash withdrawal, transferable tokens or trading.
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS wallet_assets (
 asset_code TEXT PRIMARY KEY, asset_name TEXT NOT NULL,
 asset_kind TEXT NOT NULL CHECK(asset_kind IN ('fiat','reward_credit','digital_asset')),
 decimals INTEGER NOT NULL CHECK(decimals BETWEEN 0 AND 6),
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 transferable INTEGER NOT NULL DEFAULT 0 CHECK(transferable IN (0,1)),
 redeemable INTEGER NOT NULL DEFAULT 0 CHECK(redeemable IN (0,1)),
 legal_review_required INTEGER NOT NULL DEFAULT 1 CHECK(legal_review_required IN (0,1)),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 CHECK(asset_code=upper(asset_code))
);
INSERT OR IGNORE INTO wallet_assets(asset_code,asset_name,asset_kind,decimals,enabled,transferable,redeemable,legal_review_required) VALUES
('USD','US Dollar','fiat',2,1,0,0,0),('MXN','Mexican Peso','fiat',2,1,0,0,0),
('EUR','Euro','fiat',2,1,0,0,0),('VND','Vietnamese Dong','fiat',0,1,0,0,0),
('FSGT','FLYSMARTGLOBAL Token (disabled rewards design placeholder)','reward_credit',0,0,0,0,1);
CREATE TABLE IF NOT EXISTS ledger_accounts (
 id TEXT PRIMARY KEY, owner_user_id TEXT REFERENCES users(id) ON DELETE RESTRICT,
 asset_code TEXT NOT NULL REFERENCES wallet_assets(asset_code) ON DELETE RESTRICT,
 account_code TEXT NOT NULL,
 account_type TEXT NOT NULL CHECK(account_type IN ('user_available','user_pending','platform_clearing','rewards_pool','partner_payable','system_equity')),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','frozen','closed')),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(owner_user_id,asset_code,account_type,account_code)
);
CREATE INDEX IF NOT EXISTS idx_ledger_accounts_owner_asset ON ledger_accounts(owner_user_id,asset_code);
CREATE TABLE IF NOT EXISTS user_wallets (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 asset_code TEXT NOT NULL REFERENCES wallet_assets(asset_code) ON DELETE RESTRICT,
 available_account_id TEXT NOT NULL UNIQUE REFERENCES ledger_accounts(id) ON DELETE RESTRICT,
 pending_account_id TEXT NOT NULL UNIQUE REFERENCES ledger_accounts(id) ON DELETE RESTRICT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(user_id,asset_code)
);
CREATE INDEX IF NOT EXISTS idx_user_wallets_user ON user_wallets(user_id);
CREATE TABLE IF NOT EXISTS ledger_transactions (
 id TEXT PRIMARY KEY,
 transaction_type TEXT NOT NULL CHECK(transaction_type IN ('REWARD_EARNED','REWARD_REDEEMED','BOOKING_PAYMENT','BOOKING_REFUND','BOOKING_REVERSAL','PARTNER_SETTLEMENT','ADMIN_ADJUSTMENT','TOKEN_TRANSFER')),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','posted','rejected')),
 idempotency_key TEXT NOT NULL UNIQUE, reference_type TEXT, reference_id TEXT,
 reversal_of_transaction_id TEXT REFERENCES ledger_transactions(id) ON DELETE RESTRICT,
 description TEXT NOT NULL DEFAULT '', created_by_user_id TEXT REFERENCES users(id) ON DELETE RESTRICT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), posted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_ledger_transactions_created ON ledger_transactions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_transactions_reference ON ledger_transactions(reference_type,reference_id);
CREATE TABLE IF NOT EXISTS ledger_entries (
 id TEXT PRIMARY KEY, transaction_id TEXT NOT NULL REFERENCES ledger_transactions(id) ON DELETE RESTRICT,
 account_id TEXT NOT NULL REFERENCES ledger_accounts(id) ON DELETE RESTRICT,
 asset_code TEXT NOT NULL REFERENCES wallet_assets(asset_code) ON DELETE RESTRICT,
 direction TEXT NOT NULL CHECK(direction IN ('debit','credit')),
 amount_minor INTEGER NOT NULL CHECK(amount_minor>0),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_ledger_entries_transaction ON ledger_entries(transaction_id);
CREATE INDEX IF NOT EXISTS idx_ledger_entries_account_asset ON ledger_entries(account_id,asset_code);
CREATE TABLE IF NOT EXISTS wallet_notifications (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 notification_type TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '',
 related_transaction_id TEXT REFERENCES ledger_transactions(id) ON DELETE SET NULL,
 read_at TEXT, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_wallet_notifications_user_date ON wallet_notifications(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS reward_rules (
 id TEXT PRIMARY KEY, rule_name TEXT NOT NULL,
 asset_code TEXT NOT NULL REFERENCES wallet_assets(asset_code) ON DELETE RESTRICT,
 earning_rate_num INTEGER NOT NULL DEFAULT 0 CHECK(earning_rate_num>=0),
 earning_rate_den INTEGER NOT NULL DEFAULT 1 CHECK(earning_rate_den>0),
 redemption_rate_num INTEGER NOT NULL DEFAULT 0 CHECK(redemption_rate_num>=0),
 redemption_rate_den INTEGER NOT NULL DEFAULT 1 CHECK(redemption_rate_den>0),
 minimum_minor INTEGER NOT NULL DEFAULT 0 CHECK(minimum_minor>=0), maximum_minor INTEGER,
 eligible_services_json TEXT NOT NULL DEFAULT '[]', country_allowlist_json TEXT NOT NULL DEFAULT '[]',
 expiration_days INTEGER, enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 requires_legal_approval INTEGER NOT NULL DEFAULT 1 CHECK(requires_legal_approval IN (0,1)),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TRIGGER IF NOT EXISTS trg_ledger_tx_state_transition
BEFORE UPDATE ON ledger_transactions
WHEN NOT (OLD.status='pending' AND NEW.status IN ('posted','rejected')
 AND NEW.id=OLD.id AND NEW.transaction_type=OLD.transaction_type
 AND NEW.idempotency_key=OLD.idempotency_key AND NEW.reference_type IS OLD.reference_type
 AND NEW.reference_id IS OLD.reference_id AND NEW.reversal_of_transaction_id IS OLD.reversal_of_transaction_id
 AND NEW.description=OLD.description AND NEW.created_by_user_id IS OLD.created_by_user_id
 AND NEW.created_at=OLD.created_at
 AND ((NEW.status='posted' AND NEW.posted_at IS NOT NULL) OR (NEW.status='rejected' AND NEW.posted_at IS NULL)))
BEGIN SELECT RAISE(ABORT,'ledger transaction is immutable'); END;
CREATE TRIGGER IF NOT EXISTS trg_ledger_tx_no_delete BEFORE DELETE ON ledger_transactions
BEGIN SELECT RAISE(ABORT,'ledger transactions cannot be deleted; use a reversal'); END;
CREATE TRIGGER IF NOT EXISTS trg_ledger_tx_post_balanced
BEFORE UPDATE OF status ON ledger_transactions WHEN NEW.status='posted'
BEGIN
 SELECT CASE WHEN (SELECT COUNT(*) FROM ledger_entries WHERE transaction_id=NEW.id)<2
 THEN RAISE(ABORT,'a posted ledger transaction requires at least two entries') END;
 SELECT CASE WHEN EXISTS (SELECT asset_code FROM ledger_entries WHERE transaction_id=NEW.id
 GROUP BY asset_code HAVING SUM(CASE WHEN direction='debit' THEN amount_minor ELSE -amount_minor END)<>0)
 THEN RAISE(ABORT,'ledger entries must balance for each asset') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_ledger_entry_insert_pending_only
BEFORE INSERT ON ledger_entries WHEN (SELECT status FROM ledger_transactions WHERE id=NEW.transaction_id)<>'pending'
BEGIN SELECT RAISE(ABORT,'entries can only be added to a pending transaction'); END;
CREATE TRIGGER IF NOT EXISTS trg_ledger_entry_asset_matches_account
BEFORE INSERT ON ledger_entries
WHEN (SELECT asset_code FROM ledger_accounts WHERE id=NEW.account_id)<>NEW.asset_code
BEGIN SELECT RAISE(ABORT,'ledger entry asset must match its account'); END;
CREATE TRIGGER IF NOT EXISTS trg_ledger_entries_no_update BEFORE UPDATE ON ledger_entries
BEGIN SELECT RAISE(ABORT,'ledger entries are immutable'); END;
CREATE TRIGGER IF NOT EXISTS trg_ledger_entries_no_delete BEFORE DELETE ON ledger_entries
BEGIN SELECT RAISE(ABORT,'ledger entries cannot be deleted; use a reversal'); END;
CREATE TRIGGER IF NOT EXISTS trg_block_disabled_asset_ledger_entry
BEFORE INSERT ON ledger_entries WHEN (SELECT enabled FROM wallet_assets WHERE asset_code=NEW.asset_code)<>1
BEGIN SELECT RAISE(ABORT,'asset is disabled'); END;

-- Prevent bypassing the pending -> posted validation by inserting an already-posted row.
CREATE TRIGGER IF NOT EXISTS trg_ledger_tx_insert_pending_only
BEFORE INSERT ON ledger_transactions WHEN NEW.status<>'pending'
BEGIN SELECT RAISE(ABORT,'ledger transactions must start pending'); END;

-- TOKEN_TRANSFER remains unavailable until a separately reviewed release.
CREATE TRIGGER IF NOT EXISTS trg_block_token_transfer_transaction
BEFORE INSERT ON ledger_transactions WHEN NEW.transaction_type='TOKEN_TRANSFER'
BEGIN SELECT RAISE(ABORT,'token transfers are disabled'); END;

-- FSGT cannot be activated or made transferable/redeemable through ordinary data writes.
CREATE TRIGGER IF NOT EXISTS trg_fsgt_remains_disabled
BEFORE UPDATE ON wallet_assets WHEN OLD.asset_code='FSGT'
 AND (NEW.enabled<>0 OR NEW.transferable<>0 OR NEW.redeemable<>0)
BEGIN SELECT RAISE(ABORT,'FSGT requires a separately approved legal and release migration'); END;

CREATE TRIGGER IF NOT EXISTS trg_ledger_account_identity_immutable
BEFORE UPDATE ON ledger_accounts
WHEN NEW.id<>OLD.id OR NEW.owner_user_id IS NOT OLD.owner_user_id
 OR NEW.asset_code<>OLD.asset_code OR NEW.account_code<>OLD.account_code
 OR NEW.account_type<>OLD.account_type OR NEW.created_at<>OLD.created_at
BEGIN SELECT RAISE(ABORT,'ledger account identity is immutable'); END;

CREATE TRIGGER IF NOT EXISTS trg_ledger_post_audit
AFTER UPDATE OF status ON ledger_transactions WHEN NEW.status='posted'
BEGIN
 INSERT INTO audit_logs(id,actor_user_id,action,target_type,target_id,details_json)
 VALUES(lower(hex(randomblob(16))),NEW.created_by_user_id,'ledger.transaction.posted','ledger_transaction',NEW.id,
        json_object('transaction_type',NEW.transaction_type,'idempotency_key',NEW.idempotency_key,'posted_at',NEW.posted_at));
END;
