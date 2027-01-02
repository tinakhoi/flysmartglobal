const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
});
const fail = (message, status = 400, headers = {}) => json({ ok: false, error: message }, status, headers);
const id = () => crypto.randomUUID();
const text = (value, max = 160) => typeof value === "string" ? value.trim().slice(0, max) : "";
const uuid = value => /^[0-9a-fA-F-]{36}$/.test(value || "");
const merchantRoles = new Set(["owner", "authorized_representative", "manager", "staff"]);

async function audit(env, user, action, type, targetId, details = {}) {
  await env.DB.prepare(
    "INSERT INTO audit_logs(id,actor_user_id,action,target_type,target_id,details_json) VALUES(?,?,?,?,?,?)"
  ).bind(id(), user.id, action, type, targetId, JSON.stringify(details)).run();
}
async function membership(env, businessId, userId) {
  return env.DB.prepare("SELECT member_role,status FROM business_members WHERE business_id=? AND user_id=?")
    .bind(businessId, userId).first();
}
async function openCart(env, userId) {
  return env.DB.prepare("SELECT id FROM carts WHERE user_id=? AND status='open'").bind(userId).first();
}
async function existingOrder(env, userId, key) {
  return env.DB.prepare(
    "SELECT id,status,currency,subtotal_minor,total_minor,payment_status,merchant_payment_status,created_at FROM orders WHERE customer_user_id=? AND idempotency_key=?"
  ).bind(userId, key).first();
}
const statusTransitions = {
  pending_merchant_acceptance: new Set(["accepted", "rejected"]),
  accepted: new Set(["preparing"]),
  preparing: new Set(["ready_for_pickup"]),
  ready_for_pickup: new Set(["completed"]),
  rejected: new Set(),
  completed: new Set(),
  cancelled: new Set()
};

export async function handleMarketplaceOrderRoutes({ request, env, path, method, user, headers }) {
  if (path === "/api/cart" && method === "GET") {
    const cart = await openCart(env, user.id);
    if (!cart) return json({ ok: true, cart: null, items: [] }, 200, headers);
    const rows = await env.DB.prepare(
      "SELECT ci.id,ci.business_id,ci.branch_id,ci.product_id,ci.variant_id,ci.quantity," +
      "p.name,p.item_type,p.currency,p.price_minor,COALESCE(v.price_minor,p.price_minor) AS unit_price_minor," +
      "v.options_json,b.display_name AS store_name,br.branch_name " +
      "FROM cart_items ci JOIN products p ON p.id=ci.product_id " +
      "JOIN businesses b ON b.id=ci.business_id JOIN business_branches br ON br.id=ci.branch_id " +
      "LEFT JOIN product_variants v ON v.id=ci.variant_id WHERE ci.cart_id=? ORDER BY ci.created_at"
    ).bind(cart.id).all();
    return json({ ok: true, cart, items: rows.results || [] }, 200, headers);
  }

  if (path === "/api/cart/items" && method === "POST") {
    const body = await request.json().catch(() => null);
    const productId = text(body?.productId, 36), branchId = text(body?.branchId, 36);
    const variantId = text(body?.variantId, 36) || null, quantity = Number(body?.quantity ?? 1);
    if (!uuid(productId) || !uuid(branchId) || (variantId && !uuid(variantId)) ||
        !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99)
      return fail("Provide a valid product, branch, optional variant and quantity from 1 to 99.", 400, headers);
    const product = await env.DB.prepare(
      "SELECT p.id,p.business_id,p.item_type,p.status,p.name,p.sku,p.currency,p.price_minor," +
      "b.lifecycle_status,sp.publication_status,br.status AS branch_status,br.verification_status " +
      "FROM products p JOIN businesses b ON b.id=p.business_id " +
      "JOIN store_profiles sp ON sp.business_id=b.id " +
      "JOIN business_branches br ON br.business_id=b.id WHERE p.id=? AND br.id=?"
    ).bind(productId, branchId).first();
    if (!product || product.status !== "active" || product.lifecycle_status !== "approved" ||
        product.publication_status !== "published" || product.branch_status !== "active" ||
        product.verification_status !== "approved")
      return fail("This product is not available from an approved public branch.", 404, headers);
    let variant = null;
    if (variantId) {
      variant = await env.DB.prepare("SELECT id,status,price_minor,options_json FROM product_variants WHERE id=? AND product_id=?")
        .bind(variantId, productId).first();
      if (!variant || variant.status !== "active") return fail("Selected product variant is not available.", 404, headers);
    }
    if (product.item_type === "product") {
      const stock = await env.DB.prepare(
        "SELECT quantity_on_hand,quantity_reserved,availability_status FROM branch_inventory WHERE branch_id=? AND product_id=? AND variant_id IS ?"
      ).bind(branchId, productId, variantId).first();
      if (stock && (stock.availability_status !== "available" || stock.quantity_on_hand - stock.quantity_reserved < quantity))
        return fail("The requested quantity is not currently available at this branch.", 409, headers);
    }
    let cart = await openCart(env, user.id);
    if (!cart) {
      const cartId = id();
      try {
        await env.DB.prepare("INSERT INTO carts(id,user_id,status) VALUES(?,?,'open')").bind(cartId, user.id).run();
        cart = { id: cartId };
      } catch {
        cart = await openCart(env, user.id);
        if (!cart) return fail("Could not open a cart. Retry the request.", 409, headers);
      }
    }
    const existing = await env.DB.prepare(
      "SELECT id,quantity FROM cart_items WHERE cart_id=? AND branch_id=? AND product_id=? AND variant_id IS ?"
    ).bind(cart.id, branchId, productId, variantId).first();
    const nextQuantity = Number(existing?.quantity || 0) + quantity;
    if (nextQuantity > 99) return fail("Cart quantity cannot exceed 99 for one item.", 400, headers);
    if (existing) {
      const result = await env.DB.prepare(
        "UPDATE cart_items SET quantity=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND cart_id=?"
      ).bind(nextQuantity, existing.id, cart.id).run();
      if (Number(result?.meta?.changes || 0) !== 1) return fail("Cart item changed. Reload and retry.", 409, headers);
    } else {
      try {
        await env.DB.prepare(
          "INSERT INTO cart_items(id,cart_id,business_id,branch_id,product_id,variant_id,quantity) VALUES(?,?,?,?,?,?,?)"
        ).bind(id(), cart.id, product.business_id, branchId, productId, variantId, quantity).run();
      } catch {
        return fail("Cart item could not be added. Refresh the cart and retry.", 409, headers);
      }
    }
    return json({ ok: true, cartId: cart.id, quantity: nextQuantity,
      paymentNotice: "No payment is collected or processed by FLYSMARTGLOBAL. Payment is arranged directly with the merchant." }, 200, headers);
  }

  const cartItemMatch = path.match(/^\/api\/cart\/items\/([0-9a-fA-F-]{36})$/);
  if (cartItemMatch && method === "DELETE") {
    const result = await env.DB.prepare(
      "DELETE FROM cart_items WHERE id=? AND cart_id IN (SELECT id FROM carts WHERE user_id=? AND status='open')"
    ).bind(cartItemMatch[1], user.id).run();
    if (Number(result?.meta?.changes || 0) !== 1) return fail("Cart item not found.", 404, headers);
    return json({ ok: true }, 200, headers);
  }

  if (path === "/api/orders" && method === "POST") {
    const body = await request.json().catch(() => null);
    const businessId = text(body?.businessId, 36), branchId = text(body?.branchId, 36);
    const key = text(request.headers.get("Idempotency-Key") || body?.idempotencyKey, 128);
    const paymentOption = text(body?.paymentOption, 40);
    const customerNote = text(body?.customerNote, 1000);
    if (!uuid(businessId) || !uuid(branchId) || !/^[A-Za-z0-9._:-]{8,128}$/.test(key) || !paymentOption)
      return fail("Checkout requires a business, branch, idempotency key and merchant-declared payment option.", 400, headers);
    const previous = await existingOrder(env, user.id, key);
    if (previous) return json({ ok: true, order: previous, created: false,
      paymentNotice: "Payment is not processed by FLYSMARTGLOBAL; arrange payment directly with the merchant." }, 200, headers);
    const cart = await openCart(env, user.id);
    if (!cart) return fail("Your cart is empty.", 400, headers);
    const store = await env.DB.prepare(
      "SELECT b.lifecycle_status,sp.publication_status,sp.payment_options_json,br.status AS branch_status,br.verification_status " +
      "FROM businesses b JOIN store_profiles sp ON sp.business_id=b.id " +
      "JOIN business_branches br ON br.business_id=b.id WHERE b.id=? AND br.id=?"
    ).bind(businessId, branchId).first();
    if (!store || store.lifecycle_status !== "approved" || store.publication_status !== "published" ||
        store.branch_status !== "active" || store.verification_status !== "approved")
      return fail("This merchant branch is not available for checkout.", 409, headers);
    let declaredPayments=[];
    try { declaredPayments=JSON.parse(store.payment_options_json || "[]"); } catch {}
    if (!Array.isArray(declaredPayments) || !declaredPayments.includes(paymentOption))
      return fail("Select a payment option declared by this merchant.", 400, headers);
    const lines = await env.DB.prepare(
      "SELECT ci.id AS cart_item_id,ci.product_id,ci.variant_id,ci.quantity," +
      "p.item_type,p.name,p.sku,p.currency,p.price_minor," +
      "COALESCE(v.price_minor,p.price_minor) AS unit_price_minor,COALESCE(v.options_json,'{}') AS variant_options_json," +
      "COALESCE(inv.quantity_on_hand, -1) AS quantity_on_hand,COALESCE(inv.quantity_reserved,0) AS quantity_reserved," +
      "COALESCE(inv.availability_status,'unknown') AS availability_status " +
      "FROM cart_items ci JOIN products p ON p.id=ci.product_id " +
      "LEFT JOIN product_variants v ON v.id=ci.variant_id " +
      "LEFT JOIN branch_inventory inv ON inv.branch_id=ci.branch_id AND inv.product_id=ci.product_id AND inv.variant_id IS ci.variant_id " +
      "WHERE ci.cart_id=? AND ci.business_id=? AND ci.branch_id=? AND p.business_id=? AND p.status='active' AND (ci.variant_id IS NULL OR v.status='active')"
    ).bind(cart.id,businessId,branchId,businessId).all();
    const items=lines.results || [];
    if (!items.length) return fail("No eligible items from this merchant branch are in your cart.", 400, headers);
    const currencies = [...new Set(items.map(item=>item.currency))];
    if (currencies.length !== 1) return fail("A single order must use one currency.", 409, headers);
    let subtotal=0;
    for (const item of items) {
      if (item.item_type === "product" && item.quantity_on_hand >= 0 &&
          (item.availability_status !== "available" || item.quantity_on_hand-item.quantity_reserved < item.quantity))
        return fail("Stock changed before checkout. Update your cart and retry.", 409, headers);
      const lineTotal=Number(item.unit_price_minor)*Number(item.quantity);
      if (!Number.isSafeInteger(lineTotal) || lineTotal < 0 || !Number.isSafeInteger(subtotal+lineTotal))
        return fail("Order total exceeds supported safe integer limits.", 400, headers);
      subtotal+=lineTotal;
    }
    const orderId=id(), currency=currencies[0];
    const statements=[
      env.DB.prepare(
        "INSERT INTO orders(id,customer_user_id,business_id,branch_id,idempotency_key,currency,subtotal_minor,delivery_fee_minor,total_minor,merchant_payment_option,customer_note) VALUES(?,?,?,?,?,?,?,0,?,?,?)"
      ).bind(orderId,user.id,businessId,branchId,key,currency,subtotal,subtotal,paymentOption,customerNote),
      ...items.map(item=>env.DB.prepare(
        "INSERT INTO order_items(id,order_id,product_id,variant_id,item_type,product_name_snapshot,sku_snapshot,variant_options_json,quantity,unit_price_minor,line_total_minor,currency) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)"
      ).bind(id(),orderId,item.product_id,item.variant_id,item.item_type,item.name,item.sku,item.variant_options_json,item.quantity,item.unit_price_minor,item.unit_price_minor*item.quantity,item.currency)),
      env.DB.prepare(
        "INSERT INTO order_events(id,order_id,actor_user_id,event_type,new_status,details_json) VALUES(?,?,?,'order_created','pending_merchant_acceptance',?)"
      ).bind(id(),orderId,user.id,JSON.stringify({businessId,branchId,itemCount:items.length})),
      env.DB.prepare("DELETE FROM cart_items WHERE cart_id=? AND business_id=? AND branch_id=?").bind(cart.id,businessId,branchId),
      env.DB.prepare("UPDATE carts SET status='converted',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND NOT EXISTS(SELECT 1 FROM cart_items WHERE cart_id=?)").bind(cart.id,cart.id)
    ];
    try {
      const results=await env.DB.batch(statements);
      if(Number(results?.[0]?.meta?.changes || 0)!==1) return fail("Checkout could not create the order. Reload and retry.",409,headers);
    } catch {
      const raced=await existingOrder(env,user.id,key);
      if(raced)return json({ok:true,order:raced,created:false,paymentNotice:"Payment is not processed by FLYSMARTGLOBAL; arrange payment directly with the merchant."},200,headers);
      return fail("Checkout could not create the order. Refresh your cart and retry.",409,headers);
    }
    await audit(env,user,"marketplace.order.created","order",orderId,{businessId,branchId,subtotalMinor:subtotal,currency,itemCount:items.length,paymentProcessedByFsg:false});
    return json({ok:true,order:{id:orderId,status:"pending_merchant_acceptance",currency,subtotalMinor:subtotal,totalMinor:subtotal,paymentStatus:"not_processed_by_fsg",merchantPaymentStatus:"unconfirmed"},created:true,
      paymentNotice:"No payment is collected, held, split or processed by FLYSMARTGLOBAL. Payment is arranged directly with the merchant."},201,headers);
  }

  const customerOrderMatch=path.match(/^\/api\/orders\/([0-9a-fA-F-]{36})$/);
  if(customerOrderMatch&&method==="GET"){
    const order=await env.DB.prepare(
      "SELECT id,business_id,branch_id,currency,subtotal_minor,total_minor,delivery_method,merchant_payment_option,payment_status,merchant_payment_status,merchant_payment_method,merchant_payment_confirmed_at,status,customer_note,created_at,updated_at FROM orders WHERE id=? AND customer_user_id=?"
    ).bind(customerOrderMatch[1],user.id).first();
    if(!order)return fail("Order not found.",404,headers);
    const [items,events]=await Promise.all([
      env.DB.prepare("SELECT id,item_type,product_name_snapshot,sku_snapshot,variant_options_json,quantity,unit_price_minor,line_total_minor,currency FROM order_items WHERE order_id=? ORDER BY created_at")
        .bind(order.id).all(),
      env.DB.prepare("SELECT event_type,previous_status,new_status,reason,created_at FROM order_events WHERE order_id=? ORDER BY created_at")
        .bind(order.id).all()
    ]);
    return json({ok:true,order,items:items.results||[],events:events.results||[],
      paymentNotice:"FLYSMARTGLOBAL does not process payment. Payment is arranged directly with the merchant."},200,headers);
  }

  const merchantOrderDetailMatch=path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/orders\/([0-9a-fA-F-]{36})$/);
  if(merchantOrderDetailMatch&&method==="GET"){
    const businessId=merchantOrderDetailMatch[1],orderId=merchantOrderDetailMatch[2];
    const member=await membership(env,businessId,user.id);
    if(!member||member.status!=="active")return fail("Business access denied.",403,headers);
    const order=await env.DB.prepare(
      "SELECT id,branch_id,currency,subtotal_minor,total_minor,delivery_method,merchant_payment_option,payment_status,merchant_payment_status,merchant_payment_method,merchant_payment_reference,merchant_payment_confirmed_at,status,customer_note,created_at,updated_at FROM orders WHERE id=? AND business_id=?"
    ).bind(orderId,businessId).first();
    if(!order)return fail("Order not found.",404,headers);
    const [items,events]=await Promise.all([
      env.DB.prepare("SELECT id,item_type,product_name_snapshot,sku_snapshot,variant_options_json,quantity,unit_price_minor,line_total_minor,currency FROM order_items WHERE order_id=? ORDER BY created_at")
        .bind(order.id).all(),
      env.DB.prepare("SELECT event_type,previous_status,new_status,reason,created_at FROM order_events WHERE order_id=? ORDER BY created_at")
        .bind(order.id).all()
    ]);
    return json({ok:true,order,items:items.results||[],events:events.results||[]},200,headers);
  }

  if (path === "/api/orders" && method === "GET") {
    const rows=await env.DB.prepare(
      "SELECT id,business_id,branch_id,currency,subtotal_minor,total_minor,status,payment_status,merchant_payment_status,merchant_payment_confirmed_at,created_at,updated_at FROM orders WHERE customer_user_id=? ORDER BY created_at DESC LIMIT 100"
    ).bind(user.id).all();
    return json({ok:true,orders:rows.results || []},200,headers);
  }

  const customerCancelMatch=path.match(/^\/api\/orders\/([0-9a-fA-F-]{36})\/cancel$/);
  if(customerCancelMatch&&method==="POST"){
    const order=await env.DB.prepare("SELECT id,status FROM orders WHERE id=? AND customer_user_id=?")
      .bind(customerCancelMatch[1],user.id).first();
    if(!order)return fail("Order not found.",404,headers);
    if(order.status!=="pending_merchant_acceptance")return fail("Only orders awaiting merchant acceptance can be cancelled by the customer.",409,headers);
    const results=await env.DB.batch([
      env.DB.prepare("UPDATE orders SET status='cancelled',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND customer_user_id=? AND status='pending_merchant_acceptance'")
        .bind(order.id,user.id),
      env.DB.prepare("INSERT INTO order_events(id,order_id,actor_user_id,event_type,previous_status,new_status) SELECT ?,?,?, 'customer_cancelled',?,'cancelled' WHERE changes()=1")
        .bind(id(),order.id,user.id,order.status)
    ]);
    if(Number(results?.[0]?.meta?.changes || 0)!==1)return fail("Order changed while cancellation was requested. Reload and retry.",409,headers);
    await audit(env,user,"marketplace.order.cancelled","order",order.id,{previousStatus:order.status});
    return json({ok:true,orderId:order.id,status:"cancelled"},200,headers);
  }

  const merchantOrdersMatch=path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/orders$/);
  if(merchantOrdersMatch&&method==="GET"){
    const businessId=merchantOrdersMatch[1],member=await membership(env,businessId,user.id);
    if(!member||member.status!=="active")return fail("Business access denied.",403,headers);
    const rows=await env.DB.prepare(
      "SELECT o.id,o.branch_id,o.currency,o.subtotal_minor,o.total_minor,o.status,o.payment_status,o.created_at,o.updated_at " +
      "FROM orders o WHERE o.business_id=? ORDER BY o.created_at DESC LIMIT 200"
    ).bind(businessId).all();
    return json({ok:true,orders:rows.results || []},200,headers);
  }

  const merchantStatusMatch=path.match(/^\/api\/merchant\/businesses\/([0-9a-fA-F-]{36})\/orders\/([0-9a-fA-F-]{36})\/status$/);
  if(merchantStatusMatch&&method==="POST"){
    const businessId=merchantStatusMatch[1],orderId=merchantStatusMatch[2];
    const member=await membership(env,businessId,user.id);
    if(!member||member.status!=="active"||!merchantRoles.has(member.member_role))return fail("Business access denied.",403,headers);
    const body=await request.json().catch(()=>null),next=text(body?.status,40),reason=text(body?.reason,1200);
    const order=await env.DB.prepare("SELECT id,status FROM orders WHERE id=? AND business_id=?").bind(orderId,businessId).first();
    if(!order)return fail("Order not found.",404,headers);
    if(!statusTransitions[order.status]?.has(next))return fail("This order status transition is not allowed.",409,headers);
    const results=await env.DB.batch([
      env.DB.prepare("UPDATE orders SET status=?,accepted_at=CASE WHEN ?='accepted' THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE accepted_at END,completed_at=CASE WHEN ?='completed' THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE completed_at END,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND business_id=? AND status=?")
        .bind(next,next,next,orderId,businessId,order.status),
      env.DB.prepare("INSERT INTO order_events(id,order_id,actor_user_id,event_type,previous_status,new_status,reason) SELECT ?,?,?, 'merchant_status_changed',?,?,? WHERE changes()=1")
        .bind(id(),orderId,user.id,order.status,next,reason)
    ]);
    if(Number(results?.[0]?.meta?.changes || 0)!==1)return fail("Order changed during fulfillment. Reload before retrying.",409,headers);
    await audit(env,user,"marketplace.order.status_changed","order",orderId,{businessId,previousStatus:order.status,newStatus:next,reason});
    return json({ok:true,orderId,status:next},200,headers);
  }

  return null;
}
