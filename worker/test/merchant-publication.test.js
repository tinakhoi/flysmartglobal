import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { handleMerchantRoutes } from "../src/merchant-marketplace.js";

const BUSINESS="00000000-0000-4000-8000-000000000020";
const PRODUCT="00000000-0000-4000-8000-000000000021";
const user={id:"owner-reviewer",email:"owner@example.test",role:"super_admin"};

function makeEnv({businessStatus="approved",storeStatus="published",productStatus="draft",branch=true,changes=1,publicRows=[{id:PRODUCT,name:"Public item"}]}={}) {
  const statements=[];
  const env={SITE_ORIGIN:"https://flysmartglobal.pages.dev",SESSION_SECRET:"marketplace-publication-test-secret",DB:{
    prepare(sql) {
      const stmt={sql,params:[],bind(...params){this.params=params;return this;},
        async first(){
          statements.push({kind:"first",sql,params:this.params});
          if(sql.includes("SELECT id,lifecycle_status FROM businesses WHERE id=?"))return {id:BUSINESS,lifecycle_status:businessStatus};
          if(sql.includes("SELECT id FROM business_branches WHERE business_id=? AND status='active'"))return branch?{id:"approved-branch"}:null;
          if(sql.includes("SELECT p.id,p.business_id,p.status,b.lifecycle_status,sp.publication_status"))return {id:PRODUCT,business_id:BUSINESS,status:productStatus,lifecycle_status:businessStatus,publication_status:storeStatus};
          return null;
        },
        async all(){statements.push({kind:"all",sql,params:this.params});return {results:publicRows};},
        async run(){statements.push({kind:"run",sql,params:this.params});return {success:true,meta:{changes}};}
      };
      return stmt;
    }
  }};
  return {env,statements};
}
function request(path,body) {
  return new Request("https://flysmartglobal.pages.dev"+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
}

test("only Super Admin can publish an approved business store with an approved active branch",async()=>{
  const path="/api/admin/merchant-businesses/"+BUSINESS+"/publish-store";
  const ordinary=makeEnv();
  const denied=await handleMerchantRoutes({request:request(path,{reason:"Reviewed."}),env:ordinary.env,path,method:"POST",user:{...user,role:"admin"},headers:{}});
  assert.equal(denied.status,403);
  assert.equal(ordinary.statements.length,0);

  const unapproved=makeEnv({businessStatus:"under_review"});
  const blocked=await handleMerchantRoutes({request:request(path,{reason:"Reviewed."}),env:unapproved.env,path,method:"POST",user,headers:{}});
  assert.equal(blocked.status,409);

  const noBranch=makeEnv({branch:false});
  const branchBlocked=await handleMerchantRoutes({request:request(path,{reason:"Reviewed."}),env:noBranch.env,path,method:"POST",user,headers:{}});
  assert.equal(branchBlocked.status,409);

  const success=makeEnv();
  const response=await handleMerchantRoutes({request:request(path,{reason:"Official business evidence and active branch reviewed."}),env:success.env,path,method:"POST",user,headers:{}});
  assert.equal(response.status,200);
  assert.ok(success.statements.some(item=>item.kind==="run"&&item.sql.includes("UPDATE store_profiles SET publication_status='published'")));
  assert.ok(success.statements.some(item=>item.kind==="run"&&item.sql.includes("INSERT INTO audit_logs")));
});

test("only Super Admin can publish draft products after store and business approval",async()=>{
  const path="/api/admin/merchant-products/"+PRODUCT+"/publish";
  const ordinary=makeEnv();
  const denied=await handleMerchantRoutes({request:request(path,{reason:"Reviewed."}),env:ordinary.env,path,method:"POST",user:{...user,role:"admin"},headers:{}});
  assert.equal(denied.status,403);

  const unapproved=makeEnv({businessStatus:"submitted"});
  const blocked=await handleMerchantRoutes({request:request(path,{reason:"Reviewed."}),env:unapproved.env,path,method:"POST",user,headers:{}});
  assert.equal(blocked.status,409);

  const hiddenStore=makeEnv({storeStatus:"hidden"});
  const hidden=await handleMerchantRoutes({request:request(path,{reason:"Reviewed."}),env:hiddenStore.env,path,method:"POST",user,headers:{}});
  assert.equal(hidden.status,409);

  const success=makeEnv();
  const response=await handleMerchantRoutes({request:request(path,{reason:"Approved public store and product details."}),env:success.env,path,method:"POST",user,headers:{}});
  assert.equal(response.status,200);
  assert.ok(success.statements.some(item=>item.kind==="run"&&item.sql.includes("UPDATE products SET status='active'")));
});

test("public marketplace route requires approved store, business, branch and product in its SQL",async()=>{
  const {env,statements}=makeEnv();
  const url="https://flysmartglobal.pages.dev/api/marketplace/products?country=MX&category=travel-accessories&q=adapter";
  const response=await handleMerchantRoutes({request:new Request(url),env,path:"/api/marketplace/products",method:"GET",user:null,headers:{}});
  const data=await response.json();
  assert.equal(response.status,200);
  assert.equal(data.products.length,1);
  const query=statements.find(item=>item.kind==="all").sql;
  for(const fragment of ["p.status='active'","b.lifecycle_status='approved'","sp.publication_status='published'","br.status='active'","br.verification_status='approved'"])
    assert.ok(query.includes(fragment),fragment+" must gate public listings");
  assert.doesNotMatch(query,/primary_email|legal_address_json|owner_user_id/,"public listing must not expose private business registration/contact data");
});

test("Worker allows unauthenticated read-only marketplace discovery but not merchant mutations",async()=>{
  const {env}=makeEnv();
  const publicResponse=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/marketplace/products"),env);
  assert.equal(publicResponse.status,200);
  const privateResponse=await worker.fetch(new Request("https://flysmartglobal.pages.dev/api/merchant/businesses/"+BUSINESS+"/products"),env);
  assert.equal(privateResponse.status,401);
});
