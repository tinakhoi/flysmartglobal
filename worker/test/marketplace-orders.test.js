import test from "node:test";
import assert from "node:assert/strict";
import { handleMarketplaceOrderRoutes } from "../src/marketplace-orders.js";

const USER="customer-1";
const BUSINESS="00000000-0000-4000-8000-000000000060";
const BRANCH="00000000-0000-4000-8000-000000000061";
const PRODUCT="00000000-0000-4000-8000-000000000062";
const ORDER="00000000-0000-4000-8000-000000000063";
const user={id:USER,email:"customer@example.test",role:"user"};

function makeEnv({cart={id:"cart-1"},existingOrder=null,product=null,variant=null,store=null,lines=[],member={member_role:"owner",status:"active"},order={id:ORDER,status:"pending_merchant_acceptance"},orderItems=[{id:"order-line-1",product_name_snapshot:"Travel Adapter",quantity:2}],orderEvents=[{event_type:"order_created",new_status:"pending_merchant_acceptance"}],batchChanges=null}={}) {
  const statements=[];
  const env={DB:{
    prepare(sql){const stmt={sql,params:[],bind(...params){this.params=params;return this;},
      async first(){
        statements.push({kind:"first",sql,params:this.params});
        if(sql.includes("SELECT id FROM carts WHERE user_id=? AND status='open'"))return cart;
        if(sql.includes("SELECT id,status,currency,subtotal_minor,total_minor,payment_status,merchant_payment_status,created_at FROM orders WHERE customer_user_id=?"))return existingOrder;
        if(sql.includes("SELECT b.lifecycle_status,sp.publication_status,sp.payment_options_json"))return store;
        if(sql.includes("WHERE id=? AND customer_user_id=?"))return order;
        if(sql.includes("WHERE id=? AND business_id=?"))return order;
        if(sql.includes("SELECT member_role,status FROM business_members"))return member;
        if(sql.includes("SELECT p.id,p.business_id,p.item_type,p.status,p.name"))return product;
        if(sql.includes("SELECT id,status,price_minor,options_json FROM product_variants"))return variant;
        if(sql.includes("SELECT id,quantity FROM cart_items"))return null;
        return null;
      },
      async all(){statements.push({kind:"all",sql,params:this.params});if(sql.includes("FROM cart_items ci JOIN products"))return {results:lines};if(sql.includes("FROM order_items"))return {results:orderItems};if(sql.includes("FROM order_events"))return {results:orderEvents};return {results:[]};},
      async run(){statements.push({kind:"run",sql,params:this.params});return {success:true,meta:{changes:1}};}
    };return stmt;},
    async batch(items){statements.push({kind:"batch",items:items.map(item=>({sql:item.sql,params:item.params}))});return items.map((_,i)=>({success:true,meta:{changes:batchChanges?.[i]??1}}));}
  }};
  return {env,statements};
}
function req(path,method,body,headers={}){return new Request("https://flysmartglobal.pages.dev"+path,{method,headers:{"content-type":"application/json",...headers},body:body===undefined?undefined:JSON.stringify(body)});}
const product={id:PRODUCT,business_id:BUSINESS,item_type:"product",status:"active",name:"Travel Adapter",sku:"SKU-1",currency:"MXN",price_minor:125000,lifecycle_status:"approved",publication_status:"published",branch_status:"active",verification_status:"approved"};
const store={lifecycle_status:"approved",publication_status:"published",payment_options_json:'["cash_at_store","bank_transfer_to_merchant"]',branch_status:"active",verification_status:"approved"};
const line={cart_item_id:"line-1",product_id:PRODUCT,variant_id:null,quantity:2,item_type:"product",name:"Travel Adapter",sku:"SKU-1",currency:"MXN",price_minor:125000,unit_price_minor:125000,variant_options_json:"{}",quantity_on_hand:-1,quantity_reserved:0,availability_status:"unknown"};

test("customer cart only accepts published products from verified merchant branches",async()=>{
  const {env,statements}=makeEnv({cart:null,product});
  const response=await handleMarketplaceOrderRoutes({request:req("/api/cart/items","POST",{productId:PRODUCT,branchId:BRANCH,quantity:2}),env,path:"/api/cart/items",method:"POST",user,headers:{}});
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.quantity,2);
  assert.ok(statements.some(item=>item.kind==="run"&&item.sql.includes("INSERT INTO carts")));
  assert.ok(statements.some(item=>item.kind==="run"&&item.sql.includes("INSERT INTO cart_items")));

  const unpublished=makeEnv({cart:null,product:{...product,publication_status:"hidden"}});
  const denied=await handleMarketplaceOrderRoutes({request:req("/api/cart/items","POST",{productId:PRODUCT,branchId:BRANCH,quantity:1}),env:unpublished.env,path:"/api/cart/items",method:"POST",user,headers:{}});
  assert.equal(denied.status,404);
});

test("checkout creates one merchant pickup intent with idempotency and no FSG payment processing",async()=>{
  const {env,statements}=makeEnv({store,lines:[line]});
  const response=await handleMarketplaceOrderRoutes({request:req("/api/orders","POST",{businessId:BUSINESS,branchId:BRANCH,paymentOption:"cash_at_store",idempotencyKey:"checkout-key-0001"}),env,path:"/api/orders",method:"POST",user,headers:{}});
  const data=await response.json();
  assert.equal(response.status,201);
  assert.equal(data.order.status,"pending_merchant_acceptance");
  assert.equal(data.order.totalMinor,250000);
  assert.equal(data.order.paymentStatus,"not_processed_by_fsg");
  assert.match(data.paymentNotice,/No payment is collected, held, split or processed/i);
  const batch=statements.find(item=>item.kind==="batch");
  assert.ok(batch.items[0].sql.includes("INSERT INTO orders"));
  assert.ok(batch.items.some(item=>item.sql.includes("INSERT INTO order_items")));
  assert.ok(batch.items.some(item=>item.sql.includes("INSERT INTO order_events")));
  assert.ok(batch.items.some(item=>item.sql.includes("DELETE FROM cart_items")));
});

test("checkout returns an existing order for a repeated idempotency key",async()=>{
  const previous={id:ORDER,status:"pending_merchant_acceptance",currency:"MXN",subtotal_minor:250000,total_minor:250000,payment_status:"not_processed_by_fsg",merchant_payment_status:"unconfirmed"};
  const {env,statements}=makeEnv({existingOrder:previous});
  const response=await handleMarketplaceOrderRoutes({request:req("/api/orders","POST",{businessId:BUSINESS,branchId:BRANCH,paymentOption:"cash_at_store",idempotencyKey:"checkout-key-0001"}),env,path:"/api/orders",method:"POST",user,headers:{}});
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.created,false);
  assert.equal(data.order.id,ORDER);
  assert.equal(data.order.merchant_payment_status,"unconfirmed");
  assert.equal(statements.some(item=>item.kind==="batch"),false);
});

test("merchant fulfillment uses compare-and-set and rejects invalid transitions",async()=>{
  const path="/api/merchant/businesses/"+BUSINESS+"/orders/"+ORDER+"/status";
  const {env,statements}=makeEnv({member:{member_role:"manager",status:"active"},order:{id:ORDER,status:"pending_merchant_acceptance"}});
  const response=await handleMarketplaceOrderRoutes({request:req(path,"POST",{status:"accepted",reason:"Merchant accepted."}),env,path,method:"POST",user:{...user,id:"merchant-1"},headers:{}});
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.status,"accepted");
  const batch=statements.find(item=>item.kind==="batch");
  assert.match(batch.items[0].sql,/WHERE id=\? AND business_id=\? AND status=\?/);
  assert.match(batch.items[1].sql,/WHERE changes\(\)=1/);

  const invalid=makeEnv({member:{member_role:"manager",status:"active"},order:{id:ORDER,status:"pending_merchant_acceptance"}});
  const bad=await handleMarketplaceOrderRoutes({request:req(path,"POST",{status:"completed"}),env:invalid.env,path,method:"POST",user:{...user,id:"merchant-1"},headers:{}});
  assert.equal(bad.status,409);
  assert.equal(invalid.statements.some(item=>item.kind==="batch"),false);
});

test("customer can cancel only their own pending order",async()=>{
  const path="/api/orders/"+ORDER+"/cancel";
  const pending=makeEnv({order:{id:ORDER,status:"pending_merchant_acceptance"}});
  const response=await handleMarketplaceOrderRoutes({request:req(path,"POST",{}),env:pending.env,path,method:"POST",user,headers:{}});
  assert.equal(response.status,200);
  const batch=pending.statements.find(item=>item.kind==="batch");
  assert.ok(batch.items[1].sql.includes("WHERE changes()=1"));

  const accepted=makeEnv({order:{id:ORDER,status:"accepted"}});
  const denied=await handleMarketplaceOrderRoutes({request:req(path,"POST",{}),env:accepted.env,path,method:"POST",user,headers:{}});
  assert.equal(denied.status,409);
});

test("customer and merchant order detail views enforce ownership and omit private account identifiers",async()=>{
  const customerPath="/api/orders/"+ORDER;
  const customer=makeEnv({order:{id:ORDER,status:"accepted"}});
  const own=await handleMarketplaceOrderRoutes({request:req(customerPath,"GET"),env:customer.env,path:customerPath,method:"GET",user,headers:{}});
  const ownData=await own.json();
  assert.equal(own.status,200);
  assert.equal(ownData.items[0].product_name_snapshot,"Travel Adapter");
  assert.equal("customer_user_id" in ownData.order,false);

  const other=makeEnv({order:null});
  const denied=await handleMarketplaceOrderRoutes({request:req(customerPath,"GET"),env:other.env,path:customerPath,method:"GET",user,headers:{}});
  assert.equal(denied.status,404);

  const merchantPath="/api/merchant/businesses/"+BUSINESS+"/orders/"+ORDER;
  const merchant=makeEnv({member:{member_role:"staff",status:"active"},order:{id:ORDER,status:"accepted"}});
  const merchantResponse=await handleMarketplaceOrderRoutes({request:req(merchantPath,"GET"),env:merchant.env,path:merchantPath,method:"GET",user:{...user,id:"merchant-1"},headers:{}});
  const merchantData=await merchantResponse.json();
  assert.equal(merchantResponse.status,200);
  assert.equal(merchantData.items.length,1);
  assert.equal("customer_user_id" in merchantData.order,false);

  const outsider=makeEnv({member:null});
  const noAccess=await handleMarketplaceOrderRoutes({request:req(merchantPath,"GET"),env:outsider.env,path:merchantPath,method:"GET",user:{...user,id:"outsider"},headers:{}});
  assert.equal(noAccess.status,403);
});
