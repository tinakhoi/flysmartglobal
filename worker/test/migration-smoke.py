#!/usr/bin/env python3
"""Apply every D1 migration to a clean SQLite database in migration order."""
from pathlib import Path
import re
import sqlite3
import sys

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "migrations"
pattern = re.compile(r"^\d{4}_[a-z0-9_]+\.sql$")


def validate_migration_versions(versions):
    if len(versions) != len(set(versions)):
        raise AssertionError("D1 migration version prefixes must be unique")
    if versions != sorted(versions):
        raise AssertionError("D1 migrations must be applied in ascending version order")
    return True


def main():
    files = sorted(p for p in MIGRATIONS.iterdir() if pattern.match(p.name))
    if not files:
        raise AssertionError("No numbered D1 migrations were found")

    # Wrangler applies named migrations in lexical order; version gaps are valid.
    # Keep prefixes unique and ordered, and explicitly guard against regressions.
    versions = [path.name[:4] for path in files]
    validate_migration_versions(versions)
    assert validate_migration_versions(["0001", "0002", "0045", "0046", "0047", "0048"]) is True
    for invalid in (["0001", "0001"], ["0002", "0001"]):
        try:
            validate_migration_versions(invalid)
        except AssertionError:
            pass
        else:
            raise AssertionError(f"Invalid D1 migration sequence was accepted: {invalid}")

    db = sqlite3.connect(":memory:")
    db.execute("PRAGMA foreign_keys = ON")
    applied = []
    for path in files:
        try:
            db.executescript(path.read_text(encoding="utf-8"))
        except sqlite3.Error as exc:
            raise AssertionError(f"Migration {path.name} failed: {exc}") from exc
        applied.append(path.name)

    expected = {
        "legal_sources": {
            "verification_evidence_url",
            "verification_evidence_note",
            "verification_checked_at",
            "verification_checked_by",
        },
        "visa_rules": {"status", "reviewer_id", "last_verified_at"},
        "visa_application_routes": {"status", "reviewer_id", "last_verified_at"},
        "visa_application_offices": {"status", "reviewer_id", "last_verified_at"},
        "legal_updates": {"review_status", "reviewed_by", "reviewed_at"},
        "products": {"business_id", "item_type", "sku", "currency", "price_minor", "status", "created_by"},
        "product_variants": {"product_id", "sku", "options_json", "price_minor", "status"},
        "branch_inventory": {"branch_id", "product_id", "variant_id", "quantity_on_hand", "quantity_reserved", "availability_status", "updated_by"},
        "store_hours": {"branch_id", "day_of_week", "opens_at", "closes_at", "is_closed", "timezone"},
        "service_areas": {"business_id", "branch_id", "area_type", "country_code", "area_data_json", "is_active"},
        "carts": {"user_id", "status"},
        "cart_items": {"cart_id", "business_id", "branch_id", "product_id", "variant_id", "quantity"},
        "orders": {"customer_user_id", "business_id", "branch_id", "idempotency_key", "currency", "subtotal_minor", "total_minor", "payment_status", "status", "merchant_payment_status", "merchant_payment_method", "merchant_payment_reference", "merchant_payment_confirmed_by", "merchant_payment_confirmed_at"},
        "order_items": {"order_id", "product_id", "product_name_snapshot", "quantity", "unit_price_minor", "line_total_minor", "currency"},
        "order_events": {"order_id", "actor_user_id", "event_type", "previous_status", "new_status"},
    }
    for table, required_columns in expected.items():
        rows = db.execute(f"PRAGMA table_info({table})").fetchall()
        actual = {row[1] for row in rows}
        missing = required_columns - actual
        if missing:
            raise AssertionError(f"{table} is missing columns after migrations: {sorted(missing)}")

    if not any(name.startswith("0033_") for name in applied):
        raise AssertionError("Migration 0033 legal-source evidence migration was not applied")

    # Parse and EXPLAIN the review SQL used by the Worker. This validates
    # statement syntax and referenced columns against the migrated schema.
    worker_sources = [
        ROOT / "src" / "index.js",
        ROOT / "src" / "visa-engine.js",
        ROOT / "src" / "merchant-finance.js",
        ROOT / "src" / "marketplace-orders.js",
    ]
    review_tables = (
        "legal_sources",
        "visa_rules",
        "visa_application_routes",
        "visa_application_offices",
        "visa_rule_versions",
        "visa_application_route_versions",
        "visa_application_office_versions",
        "audit_logs",
    )
    checked_sql = 0
    sql_pattern = re.compile(r'env\.DB\.prepare\(\s*"((?:[^"\\]|\\.)*)"\s*\)', re.S)
    for source_path in worker_sources:
        worker_source = source_path.read_text(encoding="utf-8")
        for match in sql_pattern.finditer(worker_source):
            sql = match.group(1)
            if not any(re.search(r"\b(?:UPDATE|INSERT INTO|FROM|JOIN)\s+" + re.escape(table) + r"\b", sql, re.I) for table in review_tables):
                continue
            placeholders = sql.count("?")
            try:
                db.execute("EXPLAIN " + sql, [None] * placeholders)
            except sqlite3.Error as exc:
                raise AssertionError(f"Worker visa/source SQL failed schema validation in {source_path.name}: {sql}: {exc}") from exc
            checked_sql += 1
    if checked_sql < 10:
        raise AssertionError(f"Expected at least 10 visa review SQL statements, checked {checked_sql}")

    finance_tables = (
        "businesses", "business_members", "orders", "order_items", "order_events",
        "products", "product_variants", "branch_inventory", "store_profiles", "branches",
        "commission_agreements", "commission_agreement_events", "commission_calculations",
        "commission_calculation_events", "commission_adjustments", "merchant_payment_events",
        "audit_logs",
    )
    checked_finance_sql = 0
    for source_path in (ROOT / "src" / "merchant-finance.js", ROOT / "src" / "marketplace-orders.js"):
        worker_source = source_path.read_text(encoding="utf-8")
        for match in sql_pattern.finditer(worker_source):
            sql = match.group(1)
            if not any(re.search(r"\b(?:UPDATE|INSERT INTO|FROM|JOIN)\s+" + re.escape(table) + r"\b", sql, re.I) for table in finance_tables):
                continue
            placeholders = sql.count("?")
            try:
                db.execute("EXPLAIN " + sql, [None] * placeholders)
            except sqlite3.Error as exc:
                raise AssertionError(f"Worker merchant-finance SQL failed schema validation in {source_path.name}: {sql}: {exc}") from exc
            checked_finance_sql += 1
    if checked_finance_sql < 10:
        raise AssertionError(f"Expected to validate at least 10 merchant SQL statements, found {checked_finance_sql}")


    # Step 5.6.1 merchant schema: required domains, category seeds and publication guard.
    marketplace_tables = {
        "business_categories", "businesses", "business_members",
        "business_applications", "business_branches", "business_documents",
        "business_application_events", "store_profiles", "products",
        "product_variants", "branch_inventory", "store_hours", "service_areas",
        "carts", "cart_items", "orders", "order_items", "order_events",
        "commission_agreements", "commission_agreement_events", "commission_calculations",
        "commission_calculation_events", "commission_adjustments", "merchant_payment_events",
    }
    existing_tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    missing_tables = marketplace_tables - existing_tables
    if missing_tables:
        raise AssertionError(f"Marketplace migration is missing tables: {sorted(missing_tables)}")

    seeded_categories = db.execute("SELECT COUNT(*) FROM business_categories").fetchone()[0]
    if seeded_categories < 12:
        raise AssertionError(f"Expected at least 12 default business categories, found {seeded_categories}")

    db.execute(
        "INSERT INTO users(id,email,password_hash,password_salt,role) VALUES(?,?,?,?,?)",
        ("marketplace-test-owner", "marketplace-test@example.invalid", "hash", "salt", "user"),
    )
    db.execute(
        """INSERT INTO businesses(id,legal_name,display_name,country_code,business_type,
           primary_email,primary_phone,owner_user_id,lifecycle_status)
           VALUES(?,?,?,?,?,?,?,?,?)""",
        ("marketplace-test-business", "Example Legal Ltd", "Example Store", "MX",
         "company", "store@example.invalid", "+520000000000",
         "marketplace-test-owner", "submitted"),
    )
    db.execute(
        "INSERT INTO business_branches(id,business_id,branch_name,latitude,longitude,status,verification_status) VALUES(?,?,?,?,?,?,?)",
        ("marketplace-test-branch", "marketplace-test-business", "Branch 1", 19.4326, -99.1332, "pending_verification", "not_submitted"),
    )
    try:
        db.execute(
            "INSERT INTO store_profiles(business_id,publication_status) VALUES(?,?)",
            ("marketplace-test-business", "published"),
        )
    except sqlite3.IntegrityError:
        pass
    else:
        raise AssertionError("An unapproved business was able to publish a store profile")

    # Business approval alone is insufficient: at least one branch must also be verified and active.
    db.execute("UPDATE businesses SET lifecycle_status='approved' WHERE id='marketplace-test-business'")
    try:
        db.execute(
            "INSERT INTO store_profiles(business_id,publication_status) VALUES(?,?)",
            ("marketplace-test-business", "published"),
        )
    except sqlite3.IntegrityError:
        pass
    else:
        raise AssertionError("A business without a verified active branch was able to publish")
    db.execute("UPDATE business_branches SET status='active',verification_status='approved' WHERE id='marketplace-test-branch'")
    db.execute(
        "INSERT INTO store_profiles(business_id,publication_status) VALUES(?,?)",
        ("marketplace-test-business", "published"),
    )
    db.execute("UPDATE businesses SET lifecycle_status='suspended' WHERE id='marketplace-test-business'")
    publication = db.execute(
        "SELECT publication_status FROM store_profiles WHERE business_id='marketplace-test-business'"
    ).fetchone()[0]
    if publication != "unpublished":
        raise AssertionError("A suspended business retained a published store profile")

    db.execute(
        "INSERT INTO business_applications(id,business_id,submitted_by,status,owner_full_name) VALUES(?,?,?,?,?)",
        ("marketplace-test-app", "marketplace-test-business", "marketplace-test-owner", "draft", "Test Owner"),
    )
    try:
        db.execute(
            "INSERT INTO business_applications(id,business_id,submitted_by,status,owner_full_name) VALUES(?,?,?,?,?)",
            ("marketplace-test-app-duplicate", "marketplace-test-business", "marketplace-test-owner", "draft", "Test Owner"),
        )
    except sqlite3.IntegrityError:
        pass
    else:
        raise AssertionError("A second open application for one business was accepted")

    try:
        db.execute(
            "INSERT INTO business_branches(id,business_id,branch_name,latitude,longitude) VALUES(?,?,?,?,?)",
            ("marketplace-test-invalid-branch", "marketplace-test-business", "Invalid", 120, -99),
        )
    except sqlite3.IntegrityError:
        pass
    else:
        raise AssertionError("Branch GPS coordinates outside valid bounds were accepted")

    # Step 5.6.3 catalog schema and tenant-boundary regression checks.
    db.execute(
        "INSERT INTO products(id,business_id,item_type,sku,name,currency,price_minor,created_by) VALUES(?,?,?,?,?,?,?,?)",
        ("marketplace-test-product", "marketplace-test-business", "product", "SKU-1", "Travel Adapter", "MXN", 125000, "marketplace-test-owner"),
    )
    try:
        db.execute("UPDATE products SET status='active' WHERE id='marketplace-test-product'")
    except sqlite3.IntegrityError as exc:
        if "approved business" not in str(exc):
            raise
    else:
        raise AssertionError("An unapproved or unpublished business exposed an active catalog item")
    db.execute("UPDATE businesses SET lifecycle_status='approved' WHERE id='marketplace-test-business'")
    db.execute("UPDATE store_profiles SET publication_status='published' WHERE business_id='marketplace-test-business'")
    db.execute("UPDATE products SET status='active' WHERE id='marketplace-test-product'")
    published_product = db.execute("SELECT status FROM products WHERE id='marketplace-test-product'").fetchone()[0]
    if published_product != "active":
        raise AssertionError("An approved business with a published store and verified branch could not publish its catalog item")

    db.execute(
        "INSERT INTO product_variants(id,product_id,sku,options_json,price_minor) VALUES(?,?,?,?,?)",
        ("marketplace-test-variant", "marketplace-test-product", "SKU-1-BLACK", '{"color":"black"}', 130000),
    )
    db.execute(
        "INSERT INTO branch_inventory(id,branch_id,product_id,variant_id,quantity_on_hand,quantity_reserved,updated_by) VALUES(?,?,?,?,?,?,?)",
        ("marketplace-test-inventory", "marketplace-test-branch", "marketplace-test-product", "marketplace-test-variant", 10, 2, "marketplace-test-owner"),
    )
    try:
        db.execute(
            "INSERT INTO branch_inventory(id,branch_id,product_id,quantity_on_hand,quantity_reserved,updated_by) VALUES(?,?,?,?,?,?)",
            ("marketplace-test-invalid-stock", "marketplace-test-branch", "marketplace-test-product", 1, 2, "marketplace-test-owner"),
        )
    except sqlite3.IntegrityError:
        pass
    else:
        raise AssertionError("Reserved stock greater than on-hand stock was accepted")

    db.execute(
        "INSERT INTO products(id,business_id,item_type,name,currency,price_minor,created_by) VALUES(?,?,?,?,?,?,?)",
        ("marketplace-test-service", "marketplace-test-business", "service", "Airport Transfer", "MXN", 50000, "marketplace-test-owner"),
    )
    try:
        db.execute(
            "INSERT INTO branch_inventory(id,branch_id,product_id,quantity_on_hand,updated_by) VALUES(?,?,?,?,?)",
            ("marketplace-test-service-stock", "marketplace-test-branch", "marketplace-test-service", 1, "marketplace-test-owner"),
        )
    except sqlite3.IntegrityError as exc:
        if "service items cannot have stock inventory" not in str(exc):
            raise
    else:
        raise AssertionError("A service catalog item was allowed to have stock inventory")

    db.execute(
        """INSERT INTO businesses(id,legal_name,display_name,country_code,business_type,
           primary_email,primary_phone,owner_user_id,lifecycle_status)
           VALUES(?,?,?,?,?,?,?,?,?)""",
        ("marketplace-test-business-2", "Other Legal Ltd", "Other Store", "MX", "company",
         "other@example.invalid", "+520000000001", "marketplace-test-owner", "draft"),
    )
    db.execute(
        "INSERT INTO products(id,business_id,item_type,name,currency,price_minor,created_by) VALUES(?,?,?,?,?,?,?)",
        ("marketplace-test-product-2", "marketplace-test-business-2", "product", "Other Product", "MXN", 100, "marketplace-test-owner"),
    )
    try:
        db.execute(
            "INSERT INTO branch_inventory(id,branch_id,product_id,quantity_on_hand,updated_by) VALUES(?,?,?,?,?)",
            ("marketplace-test-cross-tenant", "marketplace-test-branch", "marketplace-test-product-2", 1, "marketplace-test-owner"),
        )
    except sqlite3.IntegrityError as exc:
        if "tenant mismatch" not in str(exc):
            raise
    else:
        raise AssertionError("Branch inventory crossed merchant tenant boundaries")

    try:
        db.execute(
            "INSERT INTO store_hours(id,branch_id,day_of_week,opens_at,closes_at,timezone) VALUES(?,?,?,?,?,?)",
            ("marketplace-test-invalid-hours", "marketplace-test-branch", 1, "24:00", "25:00", "America/Mexico_City"),
        )
    except sqlite3.IntegrityError:
        pass
    else:
        raise AssertionError("Invalid store opening hours were accepted")

    db.execute(
        "INSERT INTO service_areas(id,business_id,branch_id,area_type,country_code,area_data_json) VALUES(?,?,?,?,?,?)",
        ("marketplace-test-area", "marketplace-test-business", "marketplace-test-branch", "postal_codes", "MX", '{"postalCodes":["06000"]}'),
    )
    try:
        db.execute(
            "INSERT INTO service_areas(id,business_id,branch_id,area_type,country_code,area_data_json) VALUES(?,?,?,?,?,?)",
            ("marketplace-test-cross-area", "marketplace-test-business-2", "marketplace-test-branch", "postal_codes", "MX", '{"postalCodes":["06000"]}'),
        )
    except sqlite3.IntegrityError as exc:
        if "tenant mismatch" not in str(exc):
            raise
    else:
        raise AssertionError("Service area crossed merchant tenant boundaries")

    try:
        db.execute("UPDATE products SET item_type='service' WHERE id='marketplace-test-product'")
    except sqlite3.IntegrityError as exc:
        if "remove branch inventory" not in str(exc):
            raise
    else:
        raise AssertionError("A product with inventory was silently converted into a service")

    try:
        db.execute("UPDATE product_variants SET product_id='marketplace-test-product-2' WHERE id='marketplace-test-variant'")
    except sqlite3.IntegrityError as exc:
        if "cannot reassign a variant" not in str(exc):
            raise
    else:
        raise AssertionError("A variant referenced by inventory was reassigned to another product")

    # Step 5.6.4: single-store checkout intent, idempotency and append-only order events.
    db.execute(
        "INSERT INTO carts(id,user_id,status) VALUES(?,?,?)",
        ("marketplace-test-cart", "marketplace-test-owner", "open"),
    )
    db.execute(
        "INSERT INTO cart_items(id,cart_id,business_id,branch_id,product_id,quantity) VALUES(?,?,?,?,?,?)",
        ("marketplace-test-cart-line", "marketplace-test-cart", "marketplace-test-business", "marketplace-test-branch", "marketplace-test-product", 1),
    )
    db.execute(
        """INSERT INTO orders(id,customer_user_id,business_id,branch_id,idempotency_key,currency,
           subtotal_minor,delivery_fee_minor,total_minor,merchant_payment_option)
           VALUES(?,?,?,?,?,?,?,?,?,?)""",
        ("marketplace-test-order", "marketplace-test-owner", "marketplace-test-business",
         "marketplace-test-branch", "checkout-test-key", "MXN", 125000, 0, 125000, "cash_at_store"),
    )
    db.execute(
        """INSERT INTO order_items(id,order_id,product_id,item_type,product_name_snapshot,sku_snapshot,
           variant_options_json,quantity,unit_price_minor,line_total_minor,currency)
           VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
        ("marketplace-test-order-line", "marketplace-test-order", "marketplace-test-product",
         "product", "Travel Adapter", "SKU-1", "{}", 1, 125000, 125000, "MXN"),
    )
    db.execute(
        "INSERT INTO order_events(id,order_id,actor_user_id,event_type,new_status) VALUES(?,?,?,?,?)",
        ("marketplace-test-order-event", "marketplace-test-order", "marketplace-test-owner", "order_created", "pending_merchant_acceptance"),
    )
    try:
        db.execute(
            """INSERT INTO orders(id,customer_user_id,business_id,branch_id,idempotency_key,currency,
               subtotal_minor,delivery_fee_minor,total_minor,merchant_payment_option)
               VALUES(?,?,?,?,?,?,?,?,?,?)""",
            ("marketplace-test-order-duplicate", "marketplace-test-owner", "marketplace-test-business",
             "marketplace-test-branch", "checkout-test-key", "MXN", 125000, 0, 125000, "cash_at_store"),
        )
    except sqlite3.IntegrityError:
        pass
    else:
        raise AssertionError("Duplicate customer idempotency key created a second order")
    try:
        db.execute("UPDATE order_events SET reason='edited' WHERE id='marketplace-test-order-event'")
    except sqlite3.IntegrityError as exc:
        if "append-only" not in str(exc):
            raise
    else:
        raise AssertionError("Order audit events were mutable")
    try:
        db.execute("DELETE FROM order_events WHERE id='marketplace-test-order-event'")
    except sqlite3.IntegrityError as exc:
        if "append-only" not in str(exc):
            raise
    else:
        raise AssertionError("Order audit events were deletable")
    try:
        db.execute(
            """INSERT INTO orders(id,customer_user_id,business_id,branch_id,idempotency_key,currency,
               subtotal_minor,delivery_fee_minor,total_minor,merchant_payment_option,payment_status)
               VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
            ("marketplace-test-order-invalid-payment", "marketplace-test-owner", "marketplace-test-business",
             "marketplace-test-branch", "checkout-invalid-payment", "MXN", 125000, 0, 125000,
             "cash_at_store", "paid"),
        )
    except sqlite3.IntegrityError:
        pass
    else:
        raise AssertionError("Order schema allowed FLYSMARTGLOBAL to claim payment was processed")

    # Step 5.6.6: direct merchant payment confirmation and immutable commission finance.
    db.execute(
        """UPDATE orders SET status='completed',merchant_payment_status='confirmed',
           merchant_payment_method='cash_at_store',merchant_payment_reference='',
           merchant_payment_confirmed_by='marketplace-test-owner',
           merchant_payment_confirmed_at='2027-01-01T12:00:00.000Z'
           WHERE id='marketplace-test-order'"""
    )
    confirmed = db.execute(
        "SELECT merchant_payment_status,payment_status FROM orders WHERE id='marketplace-test-order'"
    ).fetchone()
    if confirmed != ("confirmed", "not_processed_by_fsg"):
        raise AssertionError("Merchant confirmation must remain separate from FLYSMARTGLOBAL payment processing")
    db.execute(
        """INSERT INTO merchant_payment_events(id,order_id,business_id,actor_user_id,event_type,payment_method,reference)
           VALUES(?,?,?,?,?,?,?)""",
        ("merchant-payment-event-1", "marketplace-test-order", "marketplace-test-business",
         "marketplace-test-owner", "confirmed", "cash_at_store", ""),
    )
    try:
        db.execute("UPDATE merchant_payment_events SET reference='tampered' WHERE id='merchant-payment-event-1'")
    except sqlite3.IntegrityError as exc:
        if "append-only" not in str(exc):
            raise
    else:
        raise AssertionError("Merchant payment events were mutable")

    db.execute(
        """INSERT INTO commission_agreements(id,business_id,currency,calculation_model,rate_bps,
           fixed_fee_minor,minimum_fee_minor,maximum_fee_minor,effective_from,status,created_by)
           VALUES(?,?,?,?,?,?,?,?,?,'draft',?)""",
        ("commission-agreement-1", "marketplace-test-business", "MXN", "percentage", 500,
         0, 0, None, "2027-01-01T00:00:00.000Z", "marketplace-test-owner"),
    )
    db.execute(
        """UPDATE commission_agreements SET status='active',approved_by=?,approved_at=?
           WHERE id=?""",
        ("marketplace-test-owner", "2027-01-01T12:00:00.000Z", "commission-agreement-1"),
    )
    try:
        db.execute("UPDATE commission_agreements SET rate_bps=600 WHERE id='commission-agreement-1'")
    except sqlite3.IntegrityError as exc:
        if "immutable" not in str(exc):
            raise
    else:
        raise AssertionError("Approved commission agreement terms were mutable")
    try:
        db.execute(
            """INSERT INTO commission_agreements(id,business_id,currency,calculation_model,rate_bps,
               fixed_fee_minor,minimum_fee_minor,maximum_fee_minor,effective_from,status,created_by,approved_by,approved_at)
               VALUES(?,?,?,?,?,?,?,?,?,'active',?,?,?)""",
            ("commission-agreement-overlap", "marketplace-test-business", "MXN", "percentage", 600,
             0, 0, None, "2027-01-02T00:00:00.000Z", "marketplace-test-owner",
             "marketplace-test-owner", "2027-01-02T00:00:00.000Z"),
        )
    except sqlite3.IntegrityError as exc:
        if "overlap" not in str(exc):
            raise
    else:
        raise AssertionError("Overlapping active merchant commission agreements were accepted")

    db.execute(
        """INSERT INTO commission_calculations(id,order_id,business_id,agreement_id,currency,
           eligible_base_minor,commission_minor,status,calculation_snapshot_json,created_by,calculated_at)
           VALUES(?,?,?,?,?,?,?,'calculated',?,?,?)""",
        ("commission-calculation-1", "marketplace-test-order", "marketplace-test-business",
         "commission-agreement-1", "MXN", 125000, 6250, '{"rateBps":500}',
         "marketplace-test-owner", "2027-01-01T12:01:00.000Z"),
    )
    try:
        db.execute("UPDATE commission_calculations SET commission_minor=1 WHERE id='commission-calculation-1'")
    except sqlite3.IntegrityError as exc:
        if "immutable" not in str(exc):
            raise
    else:
        raise AssertionError("Posted commission calculations were mutable")
    try:
        db.execute("DELETE FROM commission_calculations WHERE id='commission-calculation-1'")
    except sqlite3.IntegrityError as exc:
        if "cannot be deleted" not in str(exc):
            raise
    else:
        raise AssertionError("Commission calculations were deletable")

    db.execute(
        """INSERT INTO commission_adjustments(id,calculation_id,order_id,business_id,adjustment_type,
           direction,amount_minor,currency,reason,status,created_by,approved_by,approved_at)
           VALUES(?,?,?,?,?,?,?,?,?,'approved',?,?,?)""",
        ("commission-adjustment-1", "commission-calculation-1", "marketplace-test-order",
         "marketplace-test-business", "refund", "credit", 1000, "MXN", "Verified partial refund",
         "marketplace-test-owner", "marketplace-test-owner", "2027-01-02T12:00:00.000Z"),
    )
    try:
        db.execute("DELETE FROM commission_adjustments WHERE id='commission-adjustment-1'")
    except sqlite3.IntegrityError as exc:
        if "cannot be deleted" not in str(exc):
            raise
    else:
        raise AssertionError("Approved commission adjustments were deletable")

    try:
        db.execute(
            """INSERT INTO orders(id,customer_user_id,business_id,branch_id,idempotency_key,currency,
               subtotal_minor,delivery_fee_minor,total_minor,merchant_payment_option)
               VALUES(?,?,?,?,?,?,?,?,?,?)""",
            ("marketplace-test-order-invalid-confirmation", "marketplace-test-owner",
             "marketplace-test-business", "marketplace-test-branch", "checkout-invalid-confirmation",
             "MXN", 1000, 0, 1000, "cash_at_store"),
        )
        db.execute(
            "UPDATE orders SET merchant_payment_status='confirmed' WHERE id='marketplace-test-order-invalid-confirmation'"
        )
    except sqlite3.IntegrityError as exc:
        if "requires method, actor and timestamp" not in str(exc):
            raise
    else:
        raise AssertionError("Merchant payment confirmation was accepted without evidence fields")

    print(f"SQLite D1 migration smoke passed: {len(applied)} migrations applied.")
    print(f"Latest migration: {applied[-1]}")
    db.close()

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(str(exc), file=sys.stderr)
        raise
