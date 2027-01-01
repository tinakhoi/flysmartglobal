const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
  });
const fail = (message, status = 400, headers = {}) => json({ ok: false, error: message }, status, headers);
const id = () => crypto.randomUUID();
const text = (value, max = 160) => typeof value === "string" ? value.trim().slice(0, max) : "";
const validCountry = value => /^[A-Z]{2}$/.test(value);
const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const validUrl = value => {
  if (!value) return true;
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password; }
  catch { return false; }
};
const roles = new Set(["owner", "authorized_representative", "manager", "staff", "finance"]);
async function membership(env, businessId, userId) {
  return env.DB.prepare(
    "SELECT member_role,status FROM business_members WHERE business_id=? AND user_id=?"
  ).bind(businessId, userId).first();
}
async function audit(env, user, action, type, targetId, details = {}) {
  await env.DB.prepare(
    "INSERT INTO audit_logs(id,actor_user_id,action,target_type,target_id,details_json) VALUES(?,?,?,?,?,?)"
  ).bind(id(), user.id, action, type, targetId, JSON.stringify(details)).run();
}
async function event(env, applicationId, user, eventType, previousStatus, newStatus, reason) {
  await env.DB.prepare(
    "INSERT INTO business_application_events(id,application_id,actor_user_id,event_type,previous_status,new_status,reason) VALUES(?,?,?,?,?,?,?)"
  ).bind(id(), applicationId, user.id, eventType, previousStatus || null, newStatus || null, reason || null).run();
}

export async function handleMerchantRoutes({ request, env, path, method, user, headers }) {
  if (path === "/api/marketplace/products" && method === "GET") {
    const params = new URL(request.url).searchParams;
    const countryCode = text(params.get("country"), 2).toUpperCase();
    const categoryKey = text(params.get("category"), 80);
    const query = text(params.get("q"), 80);
    if (countryCode && !validCountry(countryCode)) return fail("Country filter must be an ISO 3166-1 alpha-2 code.", 400, headers);
    const filters = ["p.status='active'", "b.lifecycle_status='approved'", "sp.publication_status='published'",
      "br.status='active'", "br.verification_status='approved'"];
    const values = [];
    if (countryCode) { filters.push("b.country_code=?"); values.push(countryCode); }
    if (categoryKey) { filters.push("p.category_key=?"); values.push(categoryKey); }
    if (query) { filters.push("(p.name LIKE ? OR p.description LIKE ? OR b.display_name LIKE ?)"); values.push("%"+query+"%", "%"+query+"%", "%"+query+"%"); }
    const rows = await env.DB.prepare(
      "SELECT p.id,p.item_type,p.name,p.description,p.category_key,p.currency,p.price_minor," +
      "b.id AS business_id,b.display_name AS store_name,b.country_code," +
      "br.id AS branch_id,br.branch_name,br.latitude,br.longitude," +
      "CASE WHEN p.item_type='service' THEN NULL ELSE inv.availability_status END AS inventory_status " +
      "FROM products p JOIN businesses b ON b.id=p.business_id " +
      "JOIN store_profiles sp ON sp.business_id=b.id " +
      "JOIN business_branches br ON br.business_id=b.id " +
      "LEFT JOIN branch_inventory inv ON inv.branch_id=br.id AND inv.product_id=p.id AND inv.variant_id IS NULL " +
      "WHERE " + filters.join(" AND ") + " ORDER BY p.updated_at DESC LIMIT 100"
    ).bind(...values).all();
    return json({ ok: true, products: rows.results || [], limit: 100,
      notice: "Only human-approved businesses, published stores, approved active branches and explicitly published catalog items are shown. Availability is not a booking or stock reservation." }, 200,
      { ...headers, "Cache-Control": "public, max-age=60, s-maxage=300" });
  }
  if (path === "/api/merchant/categories" && method === "GET") {
    try {
      const rows = await env.DB.prepare(
        "SELECT id,category_key,display_name FROM business_categories WHERE is_active=1 ORDER BY sort_order,display_name"
      ).all();
      return json({ ok: true, categories: rows.results || [] }, 200, headers);
    } catch { return fail("Merchant registration is not initialized.", 503, headers); }
  }

  if (path === "/api/merchant/businesses" && method === "GET") {
    const rows = await env.DB.prepare(
      "SELECT b.id,b.legal_name,b.display_name,b.country_code,b.business_type,b.lifecycle_status,b.verification_status,b.created_at,b.updated_at,m.member_role " +
      "FROM business_members m JOIN businesses b ON b.id=m.business_id WHERE m.user_id=? AND m.status='active' ORDER BY b.updated_at DESC LIMIT 100"
    ).bind(user.id).all();
    return json({ ok: true, businesses: rows.results || [] }, 200, headers);
  }

  if (path === "/api/merchant/businesses" && method === "POST") {
    const b = await request.json().catch(() => null);
    if (!b || typeof b !== "object" || Array.isArray(b)) return fail("Invalid merchant registration.", 400, headers);
    const legalName = text(b.legalName, 180), displayName = text(b.displayName, 120);
    const registrationNumber = text(b.registrationNumber, 100);
    const countryCode = text(b.countryCode, 2).toUpperCase();
    const businessType = text(b.businessType, 40);
    const categoryId = text(b.categoryId, 80);
    const email = text(b.email, 254).toLowerCase(), phone = text(b.phone, 40);
    const ownerFullName = text(b.ownerFullName, 160);
    const branchName = text(b.branchName || displayName, 120);
    const website = text(b.website, 300);
    const allowedTypes = ["company", "sole_proprietor", "partnership", "nonprofit", "independent_provider"];
    if (!legalName || !displayName || !validCountry(countryCode) || !allowedTypes.includes(businessType) ||
        !categoryId || !validEmail(email) || phone.length < 5 || !ownerFullName || !branchName || !validUrl(website)) {
      return fail("Complete the required legal name, display name, country, business type, category, contact, owner and branch fields.", 400, headers);
    }
    const category = await env.DB.prepare("SELECT id FROM business_categories WHERE id=? AND is_active=1").bind(categoryId).first();
    if (!category) return fail("Select an active business category.", 400, headers);
    const address = b.address && typeof b.address === "object" && !Array.isArray(b.address) ? b.address : {};
    const addressJson = JSON.stringify({
      line1: text(address.line1, 160), line2: text(address.line2, 160),
      city: text(address.city, 100), region: text(address.region, 100),
      postalCode: text(address.postalCode, 24), countryCode
    });
    const latitude = b.latitude == null || b.latitude === "" ? null : Number(b.latitude);
    const longitude = b.longitude == null || b.longitude === "" ? null : Number(b.longitude);
    if ((latitude == null) !== (longitude == null) ||
        (latitude != null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) ||
        (longitude != null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
      return fail("Provide both valid latitude and longitude, or leave both blank.", 400, headers);
    }
    const businessId = id(), applicationId = id(), branchId = id();
    try {
      await env.DB.batch([
        env.DB.prepare("INSERT INTO businesses(id,legal_name,display_name,registration_number,country_code,business_type,category_id,primary_email,primary_phone,website_url,legal_address_json,owner_user_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
          .bind(businessId, legalName, displayName, registrationNumber || null, countryCode, businessType, categoryId, email, phone, website || null, addressJson, user.id),
        env.DB.prepare("INSERT INTO business_members(id,business_id,user_id,member_role,status) VALUES(?,?,?,'owner','active')")
          .bind(id(), businessId, user.id),
        env.DB.prepare("INSERT INTO business_applications(id,business_id,submitted_by,status,owner_full_name,branch_count) VALUES(?,?,?,'draft',?,1)")
          .bind(applicationId, businessId, user.id, ownerFullName),
        env.DB.prepare("INSERT INTO business_branches(id,business_id,branch_name,address_json,latitude,longitude,phone,email) VALUES(?,?,?,?,?,?,?,?)")
          .bind(branchId, businessId, branchName, addressJson, latitude, longitude, phone, email),
        env.DB.prepare("INSERT INTO store_profiles(business_id,publication_status) VALUES(?,'hidden')")
          .bind(businessId)
      ]);
    } catch (error) {
      const message = String(error?.message || error);
      if (/UNIQUE|constraint/i.test(message)) return fail("A matching registration or branch record already exists. Review your existing business applications.", 409, headers);
      console.error("Merchant draft creation failed:", message.slice(0, 240));
      return fail("The merchant draft could not be saved.", 500, headers);
    }
    await audit(env, user, "merchant.business.draft_created", "business", businessId, { countryCode, categoryId });
    return json({ ok: true, business: { id: businessId, lifecycleStatus: "draft", verificationStatus: "not_submitted" },
      application: { id: applicationId, status: "draft" }, branch: { id: branchId, name: branchName } }, 201, headers);
  }

  const businessMatch = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})$/);
  if (businessMatch && method === "GET") {
    const row = await env.DB.prepare(
      "SELECT b.*,m.member_role FROM businesses b JOIN business_members m ON m.business_id=b.id " +
      "WHERE b.id=? AND m.user_id=? AND m.status='active'"
    ).bind(businessMatch[1], user.id).first();
    if (!row) return fail("Business not found.", 404, headers);
    const [branches, applications] = await Promise.all([
      env.DB.prepare("SELECT id,branch_name,branch_code,address_json,latitude,longitude,phone,email,operating_hours_json,delivery_area_json,status,verification_status FROM business_branches WHERE business_id=? ORDER BY created_at")
        .bind(row.id).all(),
      env.DB.prepare("SELECT id,status,owner_full_name,branch_count,submitted_at,reviewed_at,decision_reason,created_at,updated_at FROM business_applications WHERE business_id=? ORDER BY created_at DESC LIMIT 10")
        .bind(row.id).all()
    ]);
    return json({ ok: true, business: row, branches: branches.results || [], applications: applications.results || [] }, 200, headers);
  }

  const branchesMatch = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/branches$/);
  if (branchesMatch && method === "GET") {
    const member = await membership(env, branchesMatch[1], user.id);
    if (!member || member.status !== "active") return fail("Business access denied.", 403, headers);
    const rows = await env.DB.prepare(
      "SELECT id,branch_name,branch_code,address_json,latitude,longitude,phone,email,operating_hours_json,delivery_area_json,status,verification_status FROM business_branches WHERE business_id=? ORDER BY created_at"
    ).bind(branchesMatch[1]).all();
    return json({ ok: true, branches: rows.results || [] }, 200, headers);
  }

  if (branchesMatch && method === "POST") {
    const member = await membership(env, branchesMatch[1], user.id);
    if (!member || member.status !== "active" || !["owner", "authorized_representative", "manager"].includes(member.member_role))
      return fail("You do not have permission to add branches.", 403, headers);
    const b = await request.json().catch(() => null);
    const name = text(b?.branchName, 120), phone = text(b?.phone, 40), email = text(b?.email, 254).toLowerCase();
    if (!name) return fail("Branch name is required.", 400, headers);
    const lat = b?.latitude == null || b.latitude === "" ? null : Number(b.latitude);
    const lon = b?.longitude == null || b.longitude === "" ? null : Number(b.longitude);
    if ((lat == null) !== (lon == null) || (lat != null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) ||
        (lon != null && (!Number.isFinite(lon) || lon < -180 || lon > 180))) return fail("Invalid branch coordinates.", 400, headers);
    const address = b?.address && typeof b.address === "object" && !Array.isArray(b.address) ? b.address : {};
    const addressJson = JSON.stringify({ line1: text(address.line1,160), line2: text(address.line2,160),
      city: text(address.city,100), region: text(address.region,100), postalCode: text(address.postalCode,24),
      countryCode: text(address.countryCode,2).toUpperCase() });
    const branchId = id();
    try {
      await env.DB.prepare("INSERT INTO business_branches(id,business_id,branch_name,branch_code,address_json,latitude,longitude,phone,email) VALUES(?,?,?,?,?,?,?,?,?)")
        .bind(branchId, branchesMatch[1], name, text(b?.branchCode,40) || null, addressJson, lat, lon, phone, validEmail(email) ? email : null).run();
    } catch { return fail("Branch could not be created. Check the branch code is unique.", 409, headers); }
    await audit(env, user, "merchant.branch.created", "business_branch", branchId, { businessId: branchesMatch[1] });
    return json({ ok: true, branch: { id: branchId, branchName: name, status: "pending_verification" } }, 201, headers);
  }

  const storeProfileMatch = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/store-profile$/);
  if (storeProfileMatch && (method === "GET" || method === "PUT")) {
    const businessId = storeProfileMatch[1];
    const member = await membership(env, businessId, user.id);
    if (!member || member.status !== "active") return fail("Business access denied.", 403, headers);
    if (method === "GET") {
      const profile = await env.DB.prepare(
        "SELECT business_id,description,public_contact_json,payment_options_json,delivery_options_json,publication_status,published_at,updated_at FROM store_profiles WHERE business_id=?"
      ).bind(businessId).first();
      return json({ ok: true, storeProfile: profile || null,
        declarationsNotice: "Payment and delivery options are merchant-declared information. They do not indicate FLYSMARTGLOBAL checkout, payment processing or guaranteed service availability." }, 200, headers);
    }
    if (!["owner", "authorized_representative", "manager"].includes(member.member_role))
      return fail("You do not have permission to edit the store profile.", 403, headers);
    const b = await request.json().catch(() => null);
    if (!b || typeof b !== "object" || Array.isArray(b)) return fail("Invalid store profile.", 400, headers);
    const description = text(b.description, 3000);
    const contact = b.publicContact && typeof b.publicContact === "object" && !Array.isArray(b.publicContact) ? b.publicContact : {};
    const website = text(contact.website, 300);
    const phone = text(contact.phone, 40);
    const email = text(contact.email, 254).toLowerCase();
    if (!validUrl(website) || (email && !validEmail(email))) return fail("Public store contact requires a valid HTTPS website and/or valid email address.", 400, headers);
    const publicContact = { website: website || null, phone: phone || null, email: email || null };
    const allowedPayments = new Set(["cash_at_store", "bank_transfer_to_merchant", "card_at_merchant", "wallet_at_merchant", "other"]);
    const allowedDelivery = new Set(["pickup", "merchant_delivery", "third_party_delivery", "no_delivery"]);
    const payments = Array.isArray(b.paymentOptions) ? [...new Set(b.paymentOptions.filter(value => allowedPayments.has(value)))] : [];
    const delivery = Array.isArray(b.deliveryOptions) ? [...new Set(b.deliveryOptions.filter(value => allowedDelivery.has(value)))] : [];
    if ((Array.isArray(b.paymentOptions) && payments.length !== b.paymentOptions.length) ||
        (Array.isArray(b.deliveryOptions) && delivery.length !== b.deliveryOptions.length) ||
        payments.length > 5 || delivery.length > 4)
      return fail("Choose only supported merchant-declared payment and delivery options.", 400, headers);
    await env.DB.prepare(
      "INSERT INTO store_profiles(business_id,description,public_contact_json,payment_options_json,delivery_options_json,publication_status) VALUES(?,?,?,?,?,'hidden') " +
      "ON CONFLICT(business_id) DO UPDATE SET description=excluded.description,public_contact_json=excluded.public_contact_json,payment_options_json=excluded.payment_options_json,delivery_options_json=excluded.delivery_options_json,publication_status='hidden',published_at=NULL,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')"
    ).bind(businessId, description, JSON.stringify(publicContact), JSON.stringify(payments), JSON.stringify(delivery)).run();
    await audit(env, user, "merchant.store_profile.updated", "business", businessId, { paymentOptions: payments.length, deliveryOptions: delivery.length });
    return json({ ok: true, storeProfile: { businessId, description, publicContact, paymentOptions: payments, deliveryOptions: delivery, publicationStatus: "hidden" },
      declarationsNotice: "Payment and delivery options are merchant-declared information. They do not indicate FLYSMARTGLOBAL checkout, payment processing or guaranteed service availability." }, 200, headers);
  }

  const productsMatch = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/products$/);
  const productItemMatch = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/products\/([0-9a-fA-F-]{36})$/);
  if (productsMatch && (method === "GET" || method === "POST")) {
    const businessId = productsMatch[1];
    const member = await membership(env, businessId, user.id);
    if (!member || member.status !== "active") return fail("Business access denied.", 403, headers);
    if (method === "GET") {
      const rows = await env.DB.prepare(
        "SELECT id,item_type,sku,name,description,category_key,currency,price_minor,status,created_at,updated_at FROM products WHERE business_id=? ORDER BY updated_at DESC LIMIT 200"
      ).bind(businessId).all();
      return json({ ok: true, products: rows.results || [] }, 200, headers);
    }
    if (!["owner", "authorized_representative", "manager", "staff"].includes(member.member_role))
      return fail("You do not have permission to manage the catalog.", 403, headers);
    const b = await request.json().catch(() => null);
    if (!b || typeof b !== "object" || Array.isArray(b)) return fail("Invalid catalog item.", 400, headers);
    const itemType = text(b.itemType, 16), sku = text(b.sku, 80) || null;
    const name = text(b.name, 180), description = text(b.description, 5000);
    const categoryKey = text(b.categoryKey, 80) || null;
    const currency = text(b.currency, 3).toUpperCase();
    const priceMinor = Number(b.priceMinor);
    if (!["product", "service"].includes(itemType) || !name ||
        !/^[A-Z]{3}$/.test(currency) || !Number.isSafeInteger(priceMinor) || priceMinor < 0) {
      return fail("Provide a valid product/service type, name, ISO currency and non-negative integer minor-unit price.", 400, headers);
    }
    const productId = id();
    try {
      await env.DB.prepare(
        "INSERT INTO products(id,business_id,item_type,sku,name,description,category_key,currency,price_minor,status,created_by) VALUES(?,?,?,?,?,?,?,?,?,'draft',?)"
      ).bind(productId, businessId, itemType, sku, name, description, categoryKey, currency, priceMinor, user.id).run();
    } catch (error) {
      if (/UNIQUE|constraint/i.test(String(error?.message || error))) return fail("This SKU is already used by this business.", 409, headers);
      return fail("Catalog item could not be saved.", 500, headers);
    }
    await audit(env, user, "merchant.catalog_item.created", "product", productId, { businessId, itemType, status: "draft" });
    return json({ ok: true, product: { id: productId, itemType, sku, name, currency, priceMinor, status: "draft" } }, 201, headers);
  }

  if (productItemMatch && method === "PATCH") {
    const businessId = productItemMatch[1], productId = productItemMatch[2];
    const member = await membership(env, businessId, user.id);
    if (!member || member.status !== "active" || !["owner", "authorized_representative", "manager", "staff"].includes(member.member_role))
      return fail("You do not have permission to manage this catalog item.", 403, headers);
    const existing = await env.DB.prepare("SELECT id,status FROM products WHERE id=? AND business_id=?")
      .bind(productId, businessId).first();
    if (!existing) return fail("Catalog item not found.", 404, headers);
    if (existing.status === "archived") return fail("Archived catalog items cannot be edited.", 409, headers);
    const b = await request.json().catch(() => null);
    if (!b || typeof b !== "object" || Array.isArray(b)) return fail("Invalid catalog item.", 400, headers);
    const itemType = text(b.itemType, 16), sku = text(b.sku, 80) || null;
    const name = text(b.name, 180), description = text(b.description, 5000);
    const categoryKey = text(b.categoryKey, 80) || null;
    const currency = text(b.currency, 3).toUpperCase(), priceMinor = Number(b.priceMinor);
    if (!["product", "service"].includes(itemType) || !name ||
        !/^[A-Z]{3}$/.test(currency) || !Number.isSafeInteger(priceMinor) || priceMinor < 0)
      return fail("Provide a valid product/service type, name, ISO currency and non-negative integer minor-unit price.", 400, headers);
    try {
      const result = await env.DB.prepare(
        "UPDATE products SET item_type=?,sku=?,name=?,description=?,category_key=?,currency=?,price_minor=?,status='draft',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND business_id=? AND status!='archived'"
      ).bind(itemType, sku, name, description, categoryKey, currency, priceMinor, productId, businessId).run();
      if (Number(result?.meta?.changes || 0) !== 1) return fail("Catalog item changed while being edited. Reload and try again.", 409, headers);
    } catch (error) {
      if (/UNIQUE|constraint/i.test(String(error?.message || error))) return fail("This SKU is already used by this business.", 409, headers);
      return fail("Catalog item could not be updated.", 500, headers);
    }
    await audit(env, user, "merchant.catalog_item.updated", "product", productId, { businessId, status: "draft" });
    return json({ ok: true, product: { id: productId, itemType, sku, name, currency, priceMinor, status: "draft" } }, 200, headers);
  }

  const variantsMatch = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/products\/([0-9a-fA-F-]{36})\/variants$/);
  const variantItemMatch = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/products\/([0-9a-fA-F-]{36})\/variants\/([0-9a-fA-F-]{36})$/);
  if (variantsMatch && (method === "GET" || method === "POST")) {
    const businessId = variantsMatch[1], productId = variantsMatch[2];
    const member = await membership(env, businessId, user.id);
    if (!member || member.status !== "active") return fail("Business access denied.", 403, headers);
    const product = await env.DB.prepare("SELECT id FROM products WHERE id=? AND business_id=?")
      .bind(productId, businessId).first();
    if (!product) return fail("Catalog item not found.", 404, headers);
    if (method === "GET") {
      const rows = await env.DB.prepare(
        "SELECT id,sku,options_json,price_minor,status,created_at,updated_at FROM product_variants WHERE product_id=? ORDER BY created_at LIMIT 200"
      ).bind(productId).all();
      return json({ ok: true, variants: rows.results || [] }, 200, headers);
    }
    if (!["owner", "authorized_representative", "manager", "staff"].includes(member.member_role))
      return fail("You do not have permission to manage product variants.", 403, headers);
    const b = await request.json().catch(() => null);
    const sku = text(b?.sku, 80) || null;
    const options = b?.options && typeof b.options === "object" && !Array.isArray(b.options) ? b.options : {};
    const optionsJson = JSON.stringify(options);
    const priceMinor = b?.priceMinor == null || b.priceMinor === "" ? null : Number(b.priceMinor);
    if (optionsJson.length > 2000 || (priceMinor !== null && (!Number.isSafeInteger(priceMinor) || priceMinor < 0)))
      return fail("Variant options must be a small JSON object and any override price must be a non-negative integer.", 400, headers);
    const variantId = id();
    try {
      await env.DB.batch([
        env.DB.prepare("INSERT INTO product_variants(id,product_id,sku,options_json,price_minor,status) VALUES(?,?,?,?,?,'draft')")
          .bind(variantId, productId, sku, optionsJson, priceMinor),
        env.DB.prepare("UPDATE products SET status='draft',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status='active'")
          .bind(productId)
      ]);
    } catch (error) {
      if (/UNIQUE|constraint/i.test(String(error?.message || error))) return fail("This variant SKU is already used by the product.", 409, headers);
      return fail("Product variant could not be saved.", 500, headers);
    }
    await audit(env, user, "merchant.product_variant.created", "product_variant", variantId, { businessId, productId });
    return json({ ok: true, variant: { id: variantId, sku, options, priceMinor, status: "draft" } }, 201, headers);
  }

  if (variantItemMatch && method === "PATCH") {
    const businessId = variantItemMatch[1], productId = variantItemMatch[2], variantId = variantItemMatch[3];
    const member = await membership(env, businessId, user.id);
    if (!member || member.status !== "active" || !["owner", "authorized_representative", "manager", "staff"].includes(member.member_role))
      return fail("You do not have permission to manage product variants.", 403, headers);
    const product = await env.DB.prepare("SELECT id FROM products WHERE id=? AND business_id=?")
      .bind(productId, businessId).first();
    if (!product) return fail("Catalog item not found.", 404, headers);
    const existing = await env.DB.prepare("SELECT id,status FROM product_variants WHERE id=? AND product_id=?")
      .bind(variantId, productId).first();
    if (!existing) return fail("Product variant not found.", 404, headers);
    if (existing.status === "archived") return fail("Archived variants cannot be edited.", 409, headers);
    const b = await request.json().catch(() => null);
    const sku = text(b?.sku, 80) || null;
    const options = b?.options && typeof b.options === "object" && !Array.isArray(b.options) ? b.options : {};
    const optionsJson = JSON.stringify(options);
    const priceMinor = b?.priceMinor == null || b.priceMinor === "" ? null : Number(b.priceMinor);
    if (optionsJson.length > 2000 || (priceMinor !== null && (!Number.isSafeInteger(priceMinor) || priceMinor < 0)))
      return fail("Variant options must be a small JSON object and any override price must be a non-negative integer.", 400, headers);
    try {
      const results = await env.DB.batch([
        env.DB.prepare("UPDATE product_variants SET sku=?,options_json=?,price_minor=?,status='draft',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND product_id=? AND status!='archived'")
          .bind(sku, optionsJson, priceMinor, variantId, productId),
        env.DB.prepare("UPDATE products SET status='draft',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status='active'")
          .bind(productId)
      ]);
      if (Number(results?.[0]?.meta?.changes || 0) !== 1) return fail("Variant changed while being edited. Reload and try again.", 409, headers);
    } catch (error) {
      if (/UNIQUE|constraint/i.test(String(error?.message || error))) return fail("This variant SKU is already used by the product.", 409, headers);
      return fail("Product variant could not be updated.", 500, headers);
    }
    await audit(env, user, "merchant.product_variant.updated", "product_variant", variantId, { businessId, productId });
    return json({ ok: true, variant: { id: variantId, sku, options, priceMinor, status: "draft" } }, 200, headers);
  }

  const inventoryMatch = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/branches\/([0-9a-fA-F-]{36})\/inventory$/);
  if (inventoryMatch && (method === "GET" || method === "PUT")) {
    const businessId = inventoryMatch[1], branchId = inventoryMatch[2];
    const member = await membership(env, businessId, user.id);
    if (!member || member.status !== "active") return fail("Business access denied.", 403, headers);
    const branch = await env.DB.prepare("SELECT id FROM business_branches WHERE id=? AND business_id=?")
      .bind(branchId, businessId).first();
    if (!branch) return fail("Branch not found.", 404, headers);
    if (method === "GET") {
      const rows = await env.DB.prepare(
        "SELECT i.id,i.product_id,i.variant_id,i.quantity_on_hand,i.quantity_reserved,i.availability_status,i.updated_at,p.name,p.sku,p.currency,p.price_minor FROM branch_inventory i JOIN products p ON p.id=i.product_id WHERE i.branch_id=? AND p.business_id=? ORDER BY p.name LIMIT 500"
      ).bind(branchId, businessId).all();
      return json({ ok: true, inventory: rows.results || [] }, 200, headers);
    }
    if (!["owner", "authorized_representative", "manager", "staff"].includes(member.member_role))
      return fail("You do not have permission to update branch inventory.", 403, headers);
    const b = await request.json().catch(() => null);
    const productId = text(b?.productId, 36), variantId = text(b?.variantId, 36) || null;
    const quantityOnHand = Number(b?.quantityOnHand), quantityReserved = Number(b?.quantityReserved ?? 0);
    if (!/^[0-9a-fA-F-]{36}$/.test(productId) ||
        !Number.isSafeInteger(quantityOnHand) || quantityOnHand < 0 ||
        !Number.isSafeInteger(quantityReserved) || quantityReserved < 0 || quantityReserved > quantityOnHand ||
        (variantId && !/^[0-9a-fA-F-]{36}$/.test(variantId)))
      return fail("Provide a product and valid non-negative integer inventory quantities.", 400, headers);
    const product = await env.DB.prepare("SELECT id,item_type FROM products WHERE id=? AND business_id=?")
      .bind(productId, businessId).first();
    if (!product) return fail("Product not found in this business.", 404, headers);
    if (product.item_type !== "product") return fail("Service catalog items do not use stock inventory.", 400, headers);
    if (variantId) {
      const variant = await env.DB.prepare("SELECT id FROM product_variants WHERE id=? AND product_id=?")
        .bind(variantId, productId).first();
      if (!variant) return fail("Variant does not belong to this product.", 400, headers);
    }
    const existing = await env.DB.prepare("SELECT id FROM branch_inventory WHERE branch_id=? AND product_id=? AND variant_id IS ?")
      .bind(branchId, productId, variantId).first();
    const availability = quantityOnHand === 0 ? "out_of_stock" : "available";
    if (existing) {
      const result = await env.DB.prepare(
        "UPDATE branch_inventory SET quantity_on_hand=?,quantity_reserved=?,availability_status=?,updated_by=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?"
      ).bind(quantityOnHand, quantityReserved, availability, user.id, existing.id).run();
      if (Number(result?.meta?.changes || 0) !== 1) return fail("Inventory changed while being updated. Reload and try again.", 409, headers);
    } else {
      try {
        await env.DB.prepare(
          "INSERT INTO branch_inventory(id,branch_id,product_id,variant_id,quantity_on_hand,quantity_reserved,availability_status,updated_by) VALUES(?,?,?,?,?,?,?,?)"
        ).bind(id(), branchId, productId, variantId, quantityOnHand, quantityReserved, availability, user.id).run();
      } catch (error) {
        if (/UNIQUE|constraint/i.test(String(error?.message || error))) return fail("Inventory was updated concurrently. Reload and try again.", 409, headers);
        return fail("Branch inventory could not be saved.", 500, headers);
      }
    }
    await audit(env, user, "merchant.branch_inventory.updated", "branch_inventory", branchId, { businessId, productId, variantId, quantityOnHand, quantityReserved });
    return json({ ok: true, inventory: { branchId, productId, variantId, quantityOnHand, quantityReserved, availabilityStatus: availability } }, 200, headers);
  }

  const hoursMatch = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/branches\/([0-9a-fA-F-]{36})\/hours$/);
  if (hoursMatch && (method === "GET" || method === "PUT")) {
    const businessId = hoursMatch[1], branchId = hoursMatch[2];
    const member = await membership(env, businessId, user.id);
    if (!member || member.status !== "active") return fail("Business access denied.", 403, headers);
    const branch = await env.DB.prepare("SELECT id FROM business_branches WHERE id=? AND business_id=?")
      .bind(branchId, businessId).first();
    if (!branch) return fail("Branch not found.", 404, headers);
    if (method === "GET") {
      const rows = await env.DB.prepare(
        "SELECT id,day_of_week,opens_at,closes_at,is_closed,timezone,updated_at FROM store_hours WHERE branch_id=? ORDER BY day_of_week"
      ).bind(branchId).all();
      return json({ ok: true, hours: rows.results || [], dayConvention: "0=Sunday through 6=Saturday" }, 200, headers);
    }
    if (!["owner", "authorized_representative", "manager"].includes(member.member_role))
      return fail("You do not have permission to manage store hours.", 403, headers);
    const body = await request.json().catch(() => null);
    const hours = body?.hours;
    if (!Array.isArray(hours) || hours.length !== 7) return fail("Provide exactly seven weekly opening-hour entries.", 400, headers);
    const seen = new Set(), normalized = [];
    let branchTimezone = null;
    for (const item of hours) {
      const day = Number(item?.dayOfWeek), isClosed = item?.isClosed === true;
      const timezone = text(item?.timezone, 80);
      if (!Number.isInteger(day) || day < 0 || day > 6 || seen.has(day) || !timezone)
        return fail("Each weekday must appear once with a valid IANA timezone.", 400, headers);
      if (branchTimezone && branchTimezone !== timezone)
        return fail("All seven days for one branch must use the same timezone.", 400, headers);
      branchTimezone = timezone;
      try { new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format(new Date()); }
      catch { return fail("Store hours contain an invalid IANA timezone.", 400, headers); }
      const opensAt = isClosed ? null : text(item?.opensAt, 5);
      const closesAt = isClosed ? null : text(item?.closesAt, 5);
      const timePattern = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;
      if (!isClosed && (!timePattern.test(opensAt || "") || !timePattern.test(closesAt || "") || closesAt <= opensAt))
        return fail("Open days require valid 24-hour HH:MM times with closing later than opening; split overnight hours across days.", 400, headers);
      seen.add(day);
      normalized.push({ day, isClosed, opensAt, closesAt, timezone });
    }
    const statements = normalized.map(item => env.DB.prepare(
      "INSERT INTO store_hours(id,branch_id,day_of_week,opens_at,closes_at,is_closed,timezone) VALUES(?,?,?,?,?,?,?) " +
      "ON CONFLICT(branch_id,day_of_week) DO UPDATE SET opens_at=excluded.opens_at,closes_at=excluded.closes_at,is_closed=excluded.is_closed,timezone=excluded.timezone,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')"
    ).bind(id(), branchId, item.day, item.opensAt, item.closesAt, item.isClosed ? 1 : 0, item.timezone));
    await env.DB.batch(statements);
    await audit(env, user, "merchant.store_hours.updated", "business_branch", branchId, { businessId, daysUpdated: 7 });
    return json({ ok: true, hours: normalized.map(item => ({ dayOfWeek: item.day, opensAt: item.opensAt, closesAt: item.closesAt, isClosed: item.isClosed, timezone: item.timezone })) }, 200, headers);
  }

  const serviceAreasMatch = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/service-areas$/);
  if (serviceAreasMatch && (method === "GET" || method === "POST")) {
    const businessId = serviceAreasMatch[1];
    const member = await membership(env, businessId, user.id);
    if (!member || member.status !== "active") return fail("Business access denied.", 403, headers);
    if (method === "GET") {
      const rows = await env.DB.prepare(
        "SELECT id,branch_id,area_type,country_code,area_data_json,is_active,created_at,updated_at FROM service_areas WHERE business_id=? ORDER BY created_at DESC LIMIT 200"
      ).bind(businessId).all();
      return json({ ok: true, serviceAreas: rows.results || [] }, 200, headers);
    }
    if (!["owner", "authorized_representative", "manager"].includes(member.member_role))
      return fail("You do not have permission to manage service areas.", 403, headers);
    const b = await request.json().catch(() => null);
    const areaType = text(b?.areaType, 24), countryCode = text(b?.countryCode, 2).toUpperCase();
    const branchId = text(b?.branchId, 36) || null;
    if (!["radius", "postal_codes", "polygon", "country"].includes(areaType) || !validCountry(countryCode))
      return fail("Choose a supported service-area type and ISO country code.", 400, headers);
    if (branchId) {
      if (!/^[0-9a-fA-F-]{36}$/.test(branchId)) return fail("Invalid branch identifier.", 400, headers);
      const branch = await env.DB.prepare("SELECT id FROM business_branches WHERE id=? AND business_id=?")
        .bind(branchId, businessId).first();
      if (!branch) return fail("Branch not found in this business.", 404, headers);
    }
    const raw = b?.areaData && typeof b.areaData === "object" && !Array.isArray(b.areaData) ? b.areaData : {};
    let areaData = {};
    if (areaType === "radius") {
      const latitude = Number(raw.center?.latitude), longitude = Number(raw.center?.longitude), radiusKm = Number(raw.radiusKm);
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
          !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
          !Number.isFinite(radiusKm) || radiusKm < 0.1 || radiusKm > 100)
        return fail("Radius areas require valid center coordinates and a radius from 0.1 to 100 km.", 400, headers);
      areaData = { center: { latitude, longitude }, radiusKm };
    } else if (areaType === "postal_codes") {
      const codes = Array.isArray(raw.postalCodes) ? [...new Set(raw.postalCodes.map(value => text(value, 24)).filter(value => value.length >= 2))] : [];
      if (!codes.length || codes.length > 100) return fail("Postal-code areas require 1 to 100 valid postal codes.", 400, headers);
      areaData = { postalCodes: codes };
    } else if (areaType === "polygon") {
      const coordinates = Array.isArray(raw.coordinates) ? raw.coordinates : [];
      if (coordinates.length < 3 || coordinates.length > 100 ||
          coordinates.some(pair => !Array.isArray(pair) || pair.length !== 2 ||
            !Number.isFinite(Number(pair[0])) || Number(pair[0]) < -180 || Number(pair[0]) > 180 ||
            !Number.isFinite(Number(pair[1])) || Number(pair[1]) < -90 || Number(pair[1]) > 90))
        return fail("Polygon areas require 3 to 100 valid [longitude, latitude] points.", 400, headers);
      areaData = { coordinates: coordinates.map(pair => [Number(pair[0]), Number(pair[1])]) };
      const first = areaData.coordinates[0], last = areaData.coordinates[areaData.coordinates.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) areaData.coordinates.push([...first]);
    }
    const areaJson = JSON.stringify(areaData);
    if (areaJson.length > 10000) return fail("Service-area geometry is too large.", 400, headers);
    const areaId = id();
    await env.DB.prepare(
      "INSERT INTO service_areas(id,business_id,branch_id,area_type,country_code,area_data_json) VALUES(?,?,?,?,?,?)"
    ).bind(areaId, businessId, branchId, areaType, countryCode, areaJson).run();
    await audit(env, user, "merchant.service_area.created", "service_area", areaId, { businessId, branchId, areaType, countryCode });
    return json({ ok: true, serviceArea: { id: areaId, branchId, areaType, countryCode, areaData } }, 201, headers);
  }

  const submitMatch = path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/submit$/);
  if (submitMatch && method === "POST") {
    const member = await membership(env, submitMatch[1], user.id);
    if (!member || member.status !== "active" || !["owner", "authorized_representative"].includes(member.member_role))
      return fail("Only the business owner or authorized representative can submit an application.", 403, headers);
    const app = await env.DB.prepare(
      "SELECT id,status FROM business_applications WHERE business_id=? AND status IN ('draft','documents_required','additional_information_required') ORDER BY created_at DESC LIMIT 1"
    ).bind(submitMatch[1]).first();
    if (!app) return fail("No editable business application was found.", 404, headers);
    const docs = await env.DB.prepare(
      "SELECT COUNT(DISTINCT CASE WHEN document_type='business_registration' THEN document_type END) AS registration_count,COUNT(DISTINCT CASE WHEN document_type IN ('owner_identity','representative_authorization') THEN document_type END) AS identity_count FROM business_documents WHERE business_id=? AND document_status='clean'"
    ).bind(submitMatch[1]).first();
    const ready = Number(docs?.registration_count || 0) === 1 && Number(docs?.identity_count || 0) >= 1;
    const nextStatus = ready ? "submitted" : "documents_required";
    const verificationStatus = ready ? "human_review_pending" : "additional_information_required";
    const submitResults = await env.DB.batch([
      env.DB.prepare("UPDATE business_applications SET status=?,submitted_by=?,submitted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status=?")
        .bind(nextStatus, user.id, app.id, app.status),
      env.DB.prepare("UPDATE businesses SET lifecycle_status=?,verification_status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND EXISTS (SELECT 1 FROM business_applications WHERE id=? AND status=?)")
        .bind(ready ? "submitted" : "documents_required", verificationStatus, submitMatch[1], app.id, nextStatus)
    ]);
    if (Number(submitResults?.[0]?.meta?.changes || 0) !== 1)
      return fail("This application changed while it was being submitted. Reload and try again.", 409, headers);
    if (Number(submitResults?.[1]?.meta?.changes || 0) !== 1)
      return fail("The business record could not be synchronized with its application.", 409, headers);
    await event(env, app.id, user, "application_submitted", app.status, nextStatus,
      ready ? "Required clean documents were present; queued for human review." : "Required clean registration and owner/representative documents are not yet present.");
    await audit(env, user, "merchant.application.submitted", "business_application", app.id, { status: nextStatus, requiredDocumentsPresent: ready });
    return json({ ok: true, application: { id: app.id, status: nextStatus }, verificationStatus,
      message: ready ? "Application submitted for human review." : "Application saved; upload clean business registration and owner/representative documents before review." }, 200, headers);
  }

  const adminQueue = path === "/api/admin/merchant-applications" && method === "GET";
  if (adminQueue) {
    if (!["admin", "super_admin"].includes(user.role)) return fail("Administrator access required.", 403, headers);
    const status = text(new URL(request.url).searchParams.get("status"), 40);
    const allowed = ["submitted", "documents_required", "under_review", "additional_information_required", "approved", "rejected", "suspended"];
    const query = status && allowed.includes(status)
      ? "WHERE a.status=?" : "";
    const stmt = env.DB.prepare(
      "SELECT a.id,a.business_id,a.status,a.owner_full_name,a.branch_count,a.submitted_at,a.created_at,a.updated_at," +
      "b.legal_name,b.display_name,b.country_code,b.business_type,b.registration_number,b.primary_email,b.primary_phone,b.verification_status " +
      "FROM business_applications a JOIN businesses b ON b.id=a.business_id " + query + " ORDER BY a.updated_at DESC LIMIT 100"
    );
    const rows = status && allowed.includes(status) ? await stmt.bind(status).all() : await stmt.all();
    return json({ ok: true, applications: rows.results || [] }, 200, headers);
  }

  const reviewMatch = path.match(/^\/api\/admin\/merchant-applications\/([0-9a-fA-F-]{36})\/review$/);
  if (reviewMatch && method === "POST") {
    if (!["admin", "super_admin"].includes(user.role)) return fail("Administrator access required.", 403, headers);
    const b = await request.json().catch(() => null);
    const next = text(b?.status, 40), reason = text(b?.reason, 1200);
    const allowed = ["under_review", "documents_required", "additional_information_required", "approved", "rejected", "suspended"];
    if (!allowed.includes(next) || !reason) return fail("Choose a valid review status and provide a decision reason.", 400, headers);
    if (user.role !== "super_admin" && ["approved", "rejected", "suspended"].includes(next))
      return fail("Only the platform Owner/Super Admin can make a final verification decision.", 403, headers);
    const app = await env.DB.prepare("SELECT id,business_id,status FROM business_applications WHERE id=?")
      .bind(reviewMatch[1]).first();
    if (!app) return fail("Merchant application not found.", 404, headers);
    const transitions = {
      submitted: ["under_review", "documents_required", "additional_information_required", "approved", "rejected", "suspended"],
      documents_required: ["under_review", "additional_information_required", "rejected", "suspended"],
      under_review: ["documents_required", "additional_information_required", "approved", "rejected", "suspended"],
      additional_information_required: ["under_review", "documents_required", "approved", "rejected", "suspended"],
      approved: ["suspended"],
      suspended: ["under_review"],
      rejected: []
    };
    if (!(transitions[app.status] || []).includes(next))
      return fail("This application status transition is not allowed. Reopen through a new application where required.", 409, headers);
    if (next === "approved") {
      const docs = await env.DB.prepare(
        "SELECT COUNT(DISTINCT CASE WHEN document_type='business_registration' THEN document_type END) AS registration_count,COUNT(DISTINCT CASE WHEN document_type IN ('owner_identity','representative_authorization') THEN document_type END) AS identity_count FROM business_documents WHERE business_id=? AND document_status='clean'"
      ).bind(app.business_id).first();
      if (Number(docs?.registration_count || 0) !== 1 || Number(docs?.identity_count || 0) < 1) return fail("Approval blocked: clean business registration and owner/representative evidence are required.", 409, headers);
    }
    const businessStatus = next === "approved" ? "approved" : next;
    const verificationStatus = next === "approved" ? "approved" :
      next === "rejected" ? "rejected" : next === "suspended" ? "suspended" :
      next === "documents_required" ? "additional_information_required" :
      next === "additional_information_required" ? "additional_information_required" : "human_review_pending";
    const reviewResults = await env.DB.batch([
      env.DB.prepare("UPDATE business_applications SET status=?,reviewed_at=CASE WHEN ? IN ('approved','rejected','suspended') THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE NULL END,reviewed_by=?,decision_reason=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status=?")
        .bind(next, next, user.id, reason, app.id, app.status),
      env.DB.prepare("UPDATE businesses SET lifecycle_status=?,verification_status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND EXISTS (SELECT 1 FROM business_applications WHERE id=? AND status=?)")
        .bind(businessStatus, verificationStatus, app.business_id, app.id, next)
    ]);
    if (Number(reviewResults?.[0]?.meta?.changes || 0) !== 1)
      return fail("This application changed during review. Reload the queue before making another decision.", 409, headers);
    if (Number(reviewResults?.[1]?.meta?.changes || 0) !== 1)
      return fail("The business record could not be synchronized with its application.", 409, headers);
    await event(env, app.id, user, "application_reviewed", app.status, next, reason);
    await audit(env, user, "merchant.application.reviewed", "business_application", app.id, { status: next, businessId: app.business_id });
    return json({ ok: true, application: { id: app.id, status: next }, verificationStatus,
      publicationStatus: "hidden" }, 200, headers);
  }

  const publishStoreMatch = path.match(/^\/api\/admin\/merchant-businesses\/([0-9a-fA-F-]{36})\/publish-store$/);
  if (publishStoreMatch && method === "POST") {
    if (user?.role !== "super_admin") return fail("Only the platform Owner/Super Admin can publish a merchant store.", 403, headers);
    const reason = text((await request.json().catch(() => null))?.reason, 1200);
    if (!reason) return fail("A publication decision reason is required.", 400, headers);
    const business = await env.DB.prepare("SELECT id,lifecycle_status FROM businesses WHERE id=?")
      .bind(publishStoreMatch[1]).first();
    if (!business) return fail("Business not found.", 404, headers);
    if (business.lifecycle_status !== "approved") return fail("Only a human-approved business can publish a store.", 409, headers);
    const branch = await env.DB.prepare("SELECT id FROM business_branches WHERE business_id=? AND status='active' AND verification_status='approved' LIMIT 1")
      .bind(business.id).first();
    if (!branch) return fail("At least one approved, active branch is required before publication.", 409, headers);
    const result = await env.DB.prepare(
      "UPDATE store_profiles SET publication_status='published',published_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE business_id=? AND publication_status IN ('hidden','unpublished')"
    ).bind(business.id).run();
    if (Number(result?.meta?.changes || 0) !== 1) return fail("Store profile is missing or already published. Reload before retrying.", 409, headers);
    await audit(env, user, "merchant.store.published", "business", business.id, { reason });
    return json({ ok: true, businessId: business.id, publicationStatus: "published" }, 200, headers);
  }

  const publishProductMatch = path.match(/^\/api\/admin\/merchant-products\/([0-9a-fA-F-]{36})\/publish$/);
  if (publishProductMatch && method === "POST") {
    if (user?.role !== "super_admin") return fail("Only the platform Owner/Super Admin can publish merchant catalog items.", 403, headers);
    const reason = text((await request.json().catch(() => null))?.reason, 1200);
    if (!reason) return fail("A publication decision reason is required.", 400, headers);
    const product = await env.DB.prepare(
      "SELECT p.id,p.business_id,p.status,b.lifecycle_status,sp.publication_status " +
      "FROM products p JOIN businesses b ON b.id=p.business_id " +
      "JOIN store_profiles sp ON sp.business_id=b.id WHERE p.id=?"
    ).bind(publishProductMatch[1]).first();
    if (!product) return fail("Catalog item not found.", 404, headers);
    if (product.lifecycle_status !== "approved" || product.publication_status !== "published")
      return fail("The business and store must be human-approved and published before a catalog item can be published.", 409, headers);
    const branch = await env.DB.prepare("SELECT id FROM business_branches WHERE business_id=? AND status='active' AND verification_status='approved' LIMIT 1")
      .bind(product.business_id).first();
    if (!branch) return fail("At least one approved, active branch is required before catalog publication.", 409, headers);
    const result = await env.DB.prepare(
      "UPDATE products SET status='active',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND business_id=? AND status='draft'"
    ).bind(product.id, product.business_id).run();
    if (Number(result?.meta?.changes || 0) !== 1) return fail("Only a draft catalog item can be published. Reload before retrying.", 409, headers);
    await audit(env, user, "merchant.catalog_item.published", "product", product.id, { businessId: product.business_id, reason });
    return json({ ok: true, productId: product.id, status: "active" }, 200, headers);
  }

  return null;
}
