import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const SECRET = "a2-account-auth-test-secret-with-more-than-32-characters";

function makeEnv() {
  const users = new Map();
  const sessions = new Map();
  const attempts = [];
  const statements = [];
  const env = {
    SITE_ORIGIN: "https://flysmartglobal.pages.dev",
    SESSION_SECRET: SECRET,
    DB: {
      prepare(sql) {
        const statement = {
          sql, params: [],
          bind(...params) { this.params = params; return this; },
          async first() {
            statements.push({sql, params:this.params});
            if (sql.includes("COUNT(*) AS n FROM auth_attempts")) return {n:0};
            if (sql.includes("FROM users WHERE email=?")) return users.get(this.params[0]) || null;
            if (sql.includes("FROM users WHERE id=?")) return [...users.values()].find(item=>item.id===this.params[0]) || null;
            if (sql.includes("FROM sessions s JOIN users u")) {
              const [sid, tokenHash, expires] = this.params;
              const session = sessions.get(sid);
              if (!session || session.token_hash !== tokenHash || !(session.expires_at > expires)) return null;
              const user = [...users.values()].find(item => item.id === session.user_id);
              return user ? {...user, session_id:sid} : null;
            }
            return null;
          },
          async all() {
            statements.push({sql, params:this.params});
            return {results:[]};
          },
          async run() {
            statements.push({sql, params:this.params});
            if (sql.includes("INSERT INTO users")) {
              const [id,email,password_hash,password_salt,password_iterations] = this.params;
              if (users.has(email)) throw new Error("unique email");
              users.set(email,{id,email,password_hash,password_salt,password_iterations,role:"user",status:"active"});
            } else if (sql.includes("INSERT INTO sessions")) {
              const [id,user_id,token_hash,expires_at] = this.params;
              sessions.set(id,{id,user_id,token_hash,expires_at});
            } else if (sql.includes("UPDATE users SET status=")) {
              const [status,id]=this.params;
              const target=[...users.values()].find(item=>item.id===id);
              if(target)target.status=status;
            } else if (sql.includes("UPDATE users SET role=")) {
              const [role,id]=this.params;
              const target=[...users.values()].find(item=>item.id===id);
              if(target)target.role=role;
            } else if (sql.includes("DELETE FROM sessions WHERE user_id=?")) {
              for (const [sid,session] of sessions) if(session.user_id===this.params[0]) sessions.delete(sid);
            } else if (sql.includes("DELETE FROM sessions WHERE id=?")) {
              sessions.delete(this.params[0]);
            } else if (sql.includes("INSERT INTO auth_attempts")) {
              attempts.push(this.params);
            }
            return {success:true,meta:{changes:1}};
          }
        };
        return statement;
      }
    }
  };
  return {env,users,sessions,attempts,statements};
}

function req(path, method="GET", body, cookie, origin="https://flysmartglobal.pages.dev") {
  const headers = {Origin:origin};
  if (body !== undefined) headers["Content-Type"]="application/json";
  if (cookie) headers.Cookie=cookie;
  return new Request("https://flysmartglobal.pages.dev"+path,{
    method, headers, body:body===undefined?undefined:JSON.stringify(body)
  });
}

async function json(response) { return response.json(); }
function cookieFrom(response) {
  const value=response.headers.get("Set-Cookie");
  assert.ok(value, "session cookie must be set");
  return value.split(";")[0];
}

test("registration validates input, stores a salted password hash and starts a secure session", async () => {
  const {env,users,sessions}=makeEnv();
  const response=await worker.fetch(req("/api/auth/register","POST",{email:" Traveler@Example.com ",password:"a-strong-password-123"}),env);
  const data=await json(response);
  assert.equal(response.status,200);
  assert.equal(data.ok,true);
  assert.equal(data.user.email,"traveler@example.com");
  assert.equal(data.user.role,"user");
  const user=users.get("traveler@example.com");
  assert.ok(user);
  assert.notEqual(user.password_hash,"a-strong-password-123");
  assert.ok(user.password_salt.length>=20);
  assert.equal(user.password_iterations,100000);
  assert.equal(sessions.size,1);
  const cookie=response.headers.get("Set-Cookie");
  assert.match(cookie,/HttpOnly/);
  assert.match(cookie,/Secure/);
  assert.match(cookie,/SameSite=Lax/);
  assert.match(cookie,/Path=\//);
  assert.match(cookie,/Max-Age=1209600/);
  assert.match(cookie,/__Host-fsg_session=/);
});

test("registration rejects invalid email and passwords outside 12–128 characters", async () => {
  for (const payload of [
    {email:"not-an-email",password:"a-strong-password-123"},
    {email:"person@example.com",password:"short"},
    {email:"person@example.com",password:"x".repeat(129)}
  ]) {
    const {env,users}=makeEnv();
    const response=await worker.fetch(req("/api/auth/register","POST",payload),env);
    assert.equal(response.status,400);
    assert.equal((await json(response)).ok,false);
    assert.equal(users.size,0);
  }
});

test("login rejects wrong password and issues a session for valid credentials", async () => {
  const {env,users,sessions}=makeEnv();
  const registration=await worker.fetch(req("/api/auth/register","POST",{email:"person@example.com",password:"correct-horse-123"}),env);
  const firstCookie=cookieFrom(registration);
  const before=sessions.size;
  const wrong=await worker.fetch(req("/api/auth/login","POST",{email:"person@example.com",password:"incorrect-password"}),env);
  assert.equal(wrong.status,401);
  assert.equal((await json(wrong)).ok,false);
  assert.equal(sessions.size,before);
  const login=await worker.fetch(req("/api/auth/login","POST",{email:"PERSON@example.com",password:"correct-horse-123"}),env);
  assert.equal(login.status,200);
  assert.equal((await json(login)).user.email,"person@example.com");
  assert.equal(sessions.size,before+1);
  assert.ok(firstCookie);
  assert.ok(users.has("person@example.com"));
});

test("session introspection returns the signed-in user and logout revokes the session", async () => {
  const {env,sessions}=makeEnv();
  const registration=await worker.fetch(req("/api/auth/register","POST",{email:"person@example.com",password:"correct-horse-123"}),env);
  const cookie=cookieFrom(registration);
  const me=await worker.fetch(req("/api/auth/me","GET",undefined,cookie),env);
  assert.equal(me.status,200);
  assert.equal((await json(me)).user.email,"person@example.com");
  assert.equal(sessions.size,1);
  const logout=await worker.fetch(req("/api/auth/logout","POST",{},cookie),env);
  assert.equal(logout.status,200);
  assert.match(logout.headers.get("Set-Cookie"),/Max-Age=0/);
  assert.equal(sessions.size,0);
  const after=await worker.fetch(req("/api/auth/me","GET",undefined,cookie),env);
  assert.equal((await json(after)).user,null);
});

test("authentication rejects unapproved origins and unauthenticated sessions stay anonymous", async () => {
  const {env}=makeEnv();
  const blocked=await worker.fetch(req("/api/auth/register","POST",{email:"person@example.com",password:"correct-horse-123"},undefined,"https://attacker.example"),env);
  assert.equal(blocked.status,403);
  const me=await worker.fetch(req("/api/auth/me"),env);
  assert.equal(me.status,200);
  assert.equal((await json(me)).user,null);
});


async function registeredAs(role) {
  const state=makeEnv();
  const response=await worker.fetch(req("/api/auth/register","POST",{email:"role-test@example.com",password:"correct-horse-123"}),state.env);
  assert.equal(response.status,200);
  const cookie=cookieFrom(response);
  const user=state.users.get("role-test@example.com");
  user.role=role;
  return {...state,cookie,user};
}

test("admin visa-rule API denies anonymous and normal-user access but permits admin roles", async () => {
  const anonymous=makeEnv();
  const anonymousResponse=await worker.fetch(req("/api/admin/visa/rules"),anonymous.env);
  // This route performs its explicit admin-role guard before the generic auth gate.
  assert.equal(anonymousResponse.status,403);

  const regular=await registeredAs("user");
  const denied=await worker.fetch(req("/api/admin/visa/rules","GET",undefined,regular.cookie),regular.env);
  assert.equal(denied.status,403);
  assert.equal(regular.statements.some(x=>x.sql.includes("FROM visa_rules")),false,"denied user must not reach the protected D1 query");

  for (const role of ["admin","super_admin"]) {
    const state=await registeredAs(role);
    const allowed=await worker.fetch(req("/api/admin/visa/rules","GET",undefined,state.cookie),state.env);
    assert.equal(allowed.status,200,role+" must be allowed to read admin visa rules");
    assert.deepEqual((await json(allowed)).rules,[]);
    assert.equal(state.statements.some(x=>x.sql.includes("FROM visa_rules")),true);
  }
});

test("only super_admin can change system settings and successful changes create an audit record", async () => {
  const admin=await registeredAs("admin");
  const denied=await worker.fetch(req("/api/admin/settings","PUT",{key:"theme",value:"dark"},admin.cookie),admin.env);
  assert.equal(denied.status,403);
  assert.equal(admin.statements.some(x=>x.sql.includes("INSERT INTO admin_system_settings")),false);
  assert.equal(admin.statements.some(x=>x.sql.includes("INSERT INTO audit_logs")),false);

  const superAdmin=await registeredAs("super_admin");
  const allowed=await worker.fetch(req("/api/admin/settings","PUT",{key:"theme",value:"dark"},superAdmin.cookie),superAdmin.env);
  assert.equal(allowed.status,200);
  assert.equal((await json(allowed)).ok,true);
  assert.equal(superAdmin.statements.some(x=>x.sql.includes("INSERT INTO admin_system_settings")),true);
  assert.equal(superAdmin.statements.some(x=>x.sql.includes("INSERT INTO audit_logs")&&x.params[2]==="admin.setting.updated"),true);
});


test("admin affiliate finance sync records an auditable outcome without exposing provider credentials", async () => {
  const admin=await registeredAs("admin");
  const response=await worker.fetch(req("/api/admin/affiliate/sync","POST",{},admin.cookie),admin.env);
  assert.equal(response.status,200);
  const data=await json(response);
  assert.deepEqual(data.result,{skipped:"travelpayouts_token_not_configured"});
  const auditStatement=admin.statements.find(x=>x.sql.includes("INSERT INTO audit_logs")&&x.params[2]==="affiliate.finance.sync");
  assert.ok(auditStatement,"affiliate finance sync must create an audit event");
  const details=JSON.parse(auditStatement.params[5]);
  assert.equal(details.status,"skipped");
  assert.equal(details.skipped,"travelpayouts_token_not_configured");
  assert.equal(Object.keys(details).some(key=>/token|secret|password|key/i.test(key)&&key!=="skipped"),false);
});


test("creating a consular office draft writes an audit record with source and jurisdiction metadata", async () => {
  const anonymous=makeEnv();
  const anonymousResponse=await worker.fetch(req("/api/admin/visa/application-offices"),anonymous.env);
  assert.equal(anonymousResponse.status,403,"anonymous office-admin access must be denied, not crash");

  const admin=await registeredAs("admin");
  const offices=await worker.fetch(req("/api/admin/visa/application-offices","GET",undefined,admin.cookie),admin.env);
  assert.equal(offices.status,200,"admin office list must load after session resolution");
  const routes=await worker.fetch(req("/api/admin/visa/application-routes","GET",undefined,admin.cookie),admin.env);
  assert.equal(routes.status,200,"admin route list must load after session resolution");
  const response=await worker.fetch(req("/api/admin/visa/application-offices","POST",{
    destinationCountry:"JP",
    officeName:"Embassy of Japan",
    officeType:"embassy",
    jurisdictionDescription:"Handles applications from residents in the defined consular district.",
    acceptedResidenceCountries:["MX"],
    submissionModes:["in_person"],
    hostCountry:"MX",
    sourceUrl:"https://www.mofa.go.jp/",
    effectiveFrom:"2026-01-01"
  },admin.cookie),admin.env);
  assert.equal(response.status,201);
  const data=await json(response);
  const auditStatement=admin.statements.find(x=>x.sql.includes("INSERT INTO audit_logs")&&x.params[2]==="visa.application_office.created");
  assert.ok(auditStatement,"consular office draft creation must create an audit event");
  const details=JSON.parse(auditStatement.params[5]);
  assert.equal(details.destinationCountry,"JP");
  assert.equal(details.officeType,"embassy");
  assert.equal(details.hostCountry,"MX");
  assert.equal(details.sourceUrl,"https://www.mofa.go.jp/");
  assert.equal(typeof data.id,"string");
});


test("only super_admin can change user roles and sensitive role changes are audited", async () => {
  const admin=await registeredAs("admin");
  const targetRegistration=await worker.fetch(req("/api/auth/register","POST",{email:"role-target@example.com",password:"correct-horse-123"}),admin.env);
  assert.equal(targetRegistration.status,200);
  const target=admin.users.get("role-target@example.com");
  const denied=await worker.fetch(req("/api/admin/users/role","POST",{userId:target.id,role:"admin"},admin.cookie),admin.env);
  assert.equal(denied.status,403);
  assert.equal(target.role,"user");
  assert.equal(admin.statements.some(x=>x.sql.includes("UPDATE users SET role=")),false);

  const superAdmin=await registeredAs("super_admin");
  const targetRegistration2=await worker.fetch(req("/api/auth/register","POST",{email:"role-target-2@example.com",password:"correct-horse-123"}),superAdmin.env);
  assert.equal(targetRegistration2.status,200);
  const target2=superAdmin.users.get("role-target-2@example.com");
  const allowed=await worker.fetch(req("/api/admin/users/role","POST",{userId:target2.id,role:"admin"},superAdmin.cookie),superAdmin.env);
  assert.equal(allowed.status,200);
  assert.equal(target2.role,"admin");
  assert.equal(superAdmin.statements.some(x=>x.sql.includes("INSERT INTO audit_logs")&&x.params[2]==="user.role.change"),true);
});

test("only super_admin can suspend another user and suspension revokes that user's active session", async () => {
  const admin=await registeredAs("admin");
  const adminTargetResponse=await worker.fetch(req("/api/auth/register","POST",{email:"status-target@example.com",password:"correct-horse-123"}),admin.env);
  assert.equal(adminTargetResponse.status,200);
  const adminTarget=admin.users.get("status-target@example.com");
  const denied=await worker.fetch(req("/api/admin/users/status","POST",{userId:adminTarget.id,status:"suspended"},admin.cookie),admin.env);
  assert.equal(denied.status,403);
  assert.equal(adminTarget.status,"active");
  assert.equal(admin.sessions.size,2);

  const superAdmin=await registeredAs("super_admin");
  const targetResponse=await worker.fetch(req("/api/auth/register","POST",{email:"suspend-target@example.com",password:"correct-horse-123"}),superAdmin.env);
  assert.equal(targetResponse.status,200);
  const targetCookie=cookieFrom(targetResponse);
  const target=superAdmin.users.get("suspend-target@example.com");
  assert.equal(superAdmin.sessions.size,2);
  const suspended=await worker.fetch(req("/api/admin/users/status","POST",{userId:target.id,status:"suspended"},superAdmin.cookie),superAdmin.env);
  assert.equal(suspended.status,200);
  assert.equal(target.status,"suspended");
  assert.equal(superAdmin.sessions.size,1,"all target sessions must be revoked");
  const me=await worker.fetch(req("/api/auth/me","GET",undefined,targetCookie),superAdmin.env);
  assert.equal((await json(me)).user,null);
  assert.equal(superAdmin.statements.some(x=>x.sql.includes("INSERT INTO audit_logs")&&x.params[2]==="user.status.change"),true);
});


test("normal users are denied across the complete protected admin route inventory before protected D1 access", async () => {
  const routes = [
    ["GET", "/api/admin/visa/application-offices"],
    ["GET", "/api/admin/visa/application-routes"],
    ["POST", "/api/admin/visa/application-offices"],
    ["POST", "/api/admin/visa/application-routes"],
    ["POST", "/api/admin/visa/application-routes/00000000-0000-4000-8000-000000000001/review"],
    ["POST", "/api/admin/visa/application-offices/00000000-0000-4000-8000-000000000002/review"],
    ["GET", "/api/admin/visa/rules"],
    ["POST", "/api/admin/visa/rules"],
    ["GET", "/api/admin/legal/sources"],
    ["GET", "/api/admin/legal/source-sync-failures"],
    ["POST", "/api/admin/legal/source-sync/run"],
    ["GET", "/api/admin/legal/source-candidates"],
    ["POST", "/api/admin/legal/source-candidates/review"],
    ["POST", "/api/admin/legal/discover"],
    ["GET", "/api/admin/legal/changes"],
    ["POST", "/api/admin/legal/changes/review"],
    ["POST", "/api/admin/legal/check"],
    ["GET", "/api/admin/partner-applications"],
    ["POST", "/api/admin/affiliate/sync"],
    ["GET", "/api/admin/audit-logs"],
    ["GET", "/api/admin/notifications"],
    ["GET", "/api/admin/settings"],
    ["PUT", "/api/admin/settings"],
    ["POST", "/api/admin/users/status"],
    ["GET", "/api/admin/metric-details"],
    ["GET", "/api/admin/reports"],
    ["GET", "/api/admin/overview"],
    ["GET", "/api/admin/users"],
    ["POST", "/api/admin/users/role"]
  ];

  for (const [method, path] of routes) {
    const state = await registeredAs("user");
    state.statements.length = 0;
    const response = await worker.fetch(
      req(path, method, method === "GET" ? undefined : {}, state.cookie),
      state.env
    );
    assert.equal(response.status, 403, method + " " + path + " must reject a normal user");
    const protectedAccess = state.statements.filter(statement =>
      /(?:FROM|INTO|UPDATE|DELETE FROM)\s+(?:visa_|legal_|partner_|affiliate_|audit_logs|admin_system_settings)/i.test(statement.sql)
    );
    assert.deepEqual(
      protectedAccess,
      [],
      method + " " + path + " must reject before reading or mutating protected admin data"
    );
  }
});

test("anonymous callers are denied across the complete protected admin route inventory before protected D1 access", async () => {
  const routes = [
    ["GET", "/api/admin/visa/application-offices"],
    ["GET", "/api/admin/visa/application-routes"],
    ["POST", "/api/admin/visa/application-offices"],
    ["POST", "/api/admin/visa/application-routes"],
    ["POST", "/api/admin/visa/application-routes/00000000-0000-4000-8000-000000000001/review"],
    ["POST", "/api/admin/visa/application-offices/00000000-0000-4000-8000-000000000002/review"],
    ["GET", "/api/admin/visa/rules"],
    ["POST", "/api/admin/visa/rules"],
    ["GET", "/api/admin/legal/sources"],
    ["GET", "/api/admin/legal/source-sync-failures"],
    ["POST", "/api/admin/legal/source-sync/run"],
    ["GET", "/api/admin/legal/source-candidates"],
    ["POST", "/api/admin/legal/source-candidates/review"],
    ["POST", "/api/admin/legal/discover"],
    ["GET", "/api/admin/legal/changes"],
    ["POST", "/api/admin/legal/changes/review"],
    ["POST", "/api/admin/legal/check"],
    ["GET", "/api/admin/partner-applications"],
    ["POST", "/api/admin/affiliate/sync"],
    ["GET", "/api/admin/audit-logs"],
    ["GET", "/api/admin/notifications"],
    ["GET", "/api/admin/settings"],
    ["PUT", "/api/admin/settings"],
    ["POST", "/api/admin/users/status"],
    ["GET", "/api/admin/metric-details"],
    ["GET", "/api/admin/reports"],
    ["GET", "/api/admin/overview"],
    ["GET", "/api/admin/users"],
    ["POST", "/api/admin/users/role"]
  ];

  for (const [method, path] of routes) {
    const state = makeEnv();
    const response = await worker.fetch(
      req(path, method, method === "GET" ? undefined : {}),
      state.env
    );
    assert.ok(
      [401, 403].includes(response.status),
      "anonymous " + method + " " + path + " must be denied"
    );
    const protectedAccess = state.statements.filter(statement =>
      /(?:FROM|INTO|UPDATE|DELETE FROM)\\s+(?:visa_|legal_|partner_|affiliate_|audit_logs|admin_system_settings)/i.test(statement.sql)
    );
    assert.deepEqual(
      protectedAccess,
      [],
      "anonymous " + method + " " + path + " must be denied before protected D1 access"
    );
  }
});

