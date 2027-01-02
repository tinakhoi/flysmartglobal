import test from "node:test";
import assert from "node:assert/strict";
import { handleMerchantRoutes } from "../src/merchant-marketplace.js";

const BUSINESS="00000000-0000-4000-8000-000000000010";
const BRANCH="00000000-0000-4000-8000-000000000011";
const PRODUCT="00000000-0000-4000-8000-000000000012";
const VARIANT="00000000-0000-4000-8000-000000000013";

function makeEnv({member={member_role:"owner",status:"active"},branch=true,product={id:PRODUCT,item_type:"product",status:"active"},variant=true,inventory=null,products=[]}={}) {
  const statements=[];
  const env={DB:{prepare(sql){
    const stmt={sql,params:[],bind(...params){this.params=params;return this;},
      async first(){
        statements.push({kind:"first",sql,params:this.params});
        if(sql.includes("SELECT member_role,status FROM business_members"))return member;
        if(sql.includes("SELECT id FROM business_branches WHERE id=? AND business_id=?"))return branch?{id:BRANCH}:null;
        if(sql.includes("SELECT id,item_type FROM products WHERE id=? AND business_id=?"))return product;
        if(sql.includes("SELECT id,status FROM products WHERE id=? AND business_id=?"))return product;
        if(sql.includes("SELECT id FROM products WHERE id=? AND business_id=?"))return product?{id:product.id||PRODUCT}:null;
        if(sql.includes("SELECT id,status FROM product_variants WHERE id=? AND product_id=?"))return variant?{id:VARIANT,status:"active"}:null;
        if(sql.includes("SELECT id FROM product_variants WHERE id=? AND product_id=?"))return variant?{id:VARIANT}:null;
        if(sql.includes("SELECT id FROM branch_inventory WHERE branch_id=? AND product_id=? AND variant_id IS ?"))return inventory;
        return null;
      },
      async all(){statements.push({kind:"all",sql,params:this.params});return {results:products};},
      async run(){statements.push({kind:"run",sql,params:this.params});return {success:true,meta:{changes:1}};}
    };
    return stmt;
  },async batch(items){statements.push({kind:"batch",items:items.map(item=>({sql:item.sql,params:item.params}))});return items.map(()=>({success:true,meta:{changes:1}}));}}};
  return {env,statements};
}
const user={id:"merchant-user",email:"merchant@example.test",role:"user"};
const path="/api/merchant/businesses/"+BUSINESS+"/products";
function request(url,method,body){
  return new Request("https://flysmartglobal.pages.dev"+url,{method,headers:{"content-type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
}
const productBody={itemType:"product",sku:"TRAVEL-ADAPTER-1",name:"Universal Travel Adapter",description:"Multi-country plug adapter",categoryKey:"travel-accessories",currency:"MXN",priceMinor:125000};

test("merchant catalog creation is tenant-scoped and always creates a draft",async()=>{
  const {env,statements}=makeEnv();
  const response=await handleMerchantRoutes({request:request(path,"POST",productBody),env,path,method:"POST",user,headers:{}});
  const data=await response.json();
  assert.equal(response.status,201);
  assert.equal(data.product.status,"draft");
  assert.equal(data.product.currency,"MXN");
  assert.equal(data.product.priceMinor,125000);
  const insert=statements.find(item=>item.kind==="run"&&item.sql.includes("INSERT INTO products"));
  assert.ok(insert);
  assert.equal(insert.params[1],BUSINESS);
  assert.equal(insert.params[8],125000);
  assert.ok(statements.some(item=>item.kind==="run"&&item.sql.includes("INSERT INTO audit_logs")));
});

test("non-members cannot read or create a merchant catalog",async()=>{
  const {env,statements}=makeEnv({member:null});
  const read=await handleMerchantRoutes({request:request(path,"GET"),env,path,method:"GET",user,headers:{}});
  assert.equal(read.status,403);
  const create=await handleMerchantRoutes({request:request(path,"POST",productBody),env,path,method:"POST",user,headers:{}});
  assert.equal(create.status,403);
  assert.equal(statements.some(item=>item.kind==="run"),false);
});

test("catalog rejects floating-point prices and malformed currency codes",async()=>{
  for(const body of [{...productBody,priceMinor:1250.5},{...productBody,currency:"US"},{...productBody,priceMinor:-1}]){
    const {env,statements}=makeEnv();
    const response=await handleMerchantRoutes({request:request(path,"POST",body),env,path,method:"POST",user,headers:{}});
    assert.equal(response.status,400);
    assert.equal(statements.some(item=>item.kind==="run"&&item.sql.includes("INSERT INTO products")),false);
  }
});

test("editing an active catalog item returns it to draft for re-review",async()=>{
  const itemPath=path+"/"+PRODUCT;
  const {env,statements}=makeEnv({product:{id:PRODUCT,status:"active"}});
  const response=await handleMerchantRoutes({request:request(itemPath,"PATCH",{...productBody,name:"Updated adapter"}),env,path:itemPath,method:"PATCH",user,headers:{}});
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.product.status,"draft");
  assert.ok(statements.some(item=>item.kind==="run"&&item.sql.includes("status='draft'")));
});

test("branch inventory enforces business, product and variant ownership",async()=>{
  const inventoryPath="/api/merchant/businesses/"+BUSINESS+"/branches/"+BRANCH+"/inventory";
  const {env,statements}=makeEnv();
  const response=await handleMerchantRoutes({request:request(inventoryPath,"PUT",{productId:PRODUCT,variantId:VARIANT,quantityOnHand:10,quantityReserved:2}),env,path:inventoryPath,method:"PUT",user,headers:{}});
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.inventory.availabilityStatus,"available");
  assert.equal(data.inventory.quantityReserved,2);
  assert.ok(statements.some(item=>item.kind==="run"&&item.sql.includes("INSERT INTO branch_inventory")));
  assert.ok(statements.some(item=>item.kind==="run"&&item.sql.includes("INSERT INTO audit_logs")));

  const invalidVariant=makeEnv({variant:false});
  const denied=await handleMerchantRoutes({request:request(inventoryPath,"PUT",{productId:PRODUCT,variantId:VARIANT,quantityOnHand:10}),env:invalidVariant.env,path:inventoryPath,method:"PUT",user,headers:{}});
  assert.equal(denied.status,400);
  assert.equal(invalidVariant.statements.some(item=>item.kind==="run"&&item.sql.includes("INSERT INTO branch_inventory")),false);

  const crossTenant=makeEnv({product:null});
  const cross=await handleMerchantRoutes({request:request(inventoryPath,"PUT",{productId:PRODUCT,quantityOnHand:10}),env:crossTenant.env,path:inventoryPath,method:"PUT",user,headers:{}});
  assert.equal(cross.status,404);
});

test("merchant variants are tenant-scoped, validated and keep active products in draft",async()=>{
  const variantPath=path+"/"+PRODUCT+"/variants";
  const {env,statements}=makeEnv();
  const create=await handleMerchantRoutes({request:request(variantPath,"POST",{sku:"SKU-RED",options:{color:"red"},priceMinor:500}),env,path:variantPath,method:"POST",user,headers:{}});
  const created=await create.json();
  assert.equal(create.status,201);
  assert.equal(created.variant.status,"draft");
  assert.equal(created.variant.options.color,"red");
  const batch=statements.find(item=>item.kind==="batch");
  assert.ok(batch);
  assert.ok(batch.items[0].sql.includes("INSERT INTO product_variants"));
  assert.ok(batch.items[1].sql.includes("UPDATE products SET status='draft'"));

  const itemPath=variantPath+"/"+VARIANT;
  const edit=makeEnv();
  const updated=await handleMerchantRoutes({request:request(itemPath,"PATCH",{sku:"SKU-RED-2",options:{color:"red",size:"M"},priceMinor:600}),env:edit.env,path:itemPath,method:"PATCH",user,headers:{}});
  assert.equal(updated.status,200);
  assert.ok(edit.statements.some(item=>item.kind==="batch"&&item.items[0].sql.includes("status='draft'")));
});

test("merchant variants reject invalid overrides and non-members",async()=>{
  const variantPath=path+"/"+PRODUCT+"/variants";
  const invalid=makeEnv();
  const bad=await handleMerchantRoutes({request:request(variantPath,"POST",{sku:"SKU-BAD",options:{color:"blue"},priceMinor:1.25}),env:invalid.env,path:variantPath,method:"POST",user,headers:{}});
  assert.equal(bad.status,400);
  const outsider=makeEnv({member:null});
  const denied=await handleMerchantRoutes({request:request(variantPath,"POST",{sku:"SKU-OUT",options:{},priceMinor:100}),env:outsider.env,path:variantPath,method:"POST",user,headers:{}});
  assert.equal(denied.status,403);
});
