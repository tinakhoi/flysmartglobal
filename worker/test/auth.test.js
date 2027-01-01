import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const SECRET = "a2-account-auth-test-secret-with-more-than-32-characters";

function makeEnv() {
  const users = new Map();
  const sessions = new Map();
  const attempts = [];
  const statements = [];
  const profiles = new Map();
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
            if (sql.includes("SELECT profile_json,updated_at FROM traveler_profiles WHERE user_id=?")) return profiles.get(this.params[0]) || null;
            if (sql.includes("SELECT profile_json FROM traveler_profiles WHERE user_id=?")) return profiles.get(this.params[0]) || null;
            if (sql.includes("FROM sessions s JOIN users u")) {
              const [sid, tokenHash, expires] = this.params;
              const session = sessions.get(sid);
              if (!session || session.token_hash !== tokenHash || !(session.expires_at > expires)) return null;
              const user = [...users.values()].find(item => item.id === session.user_id);
              return user ? {...user, session_id:sid} : null;
            }
            return null;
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
            } else if (sql.includes("DELETE FROM sessions")) {
              sessions.delete(this.params[0]);
            } else if (sql.includes("INSERT INTO traveler_profiles")) {
              const [user_id,profile_json,updated_at]=this.params;
              const previous=profiles.get(user_id);
              profiles.set(user_id,{user_id,profile_json,updated_at,created_at:previous?.created_at||updated_at});
            } else if (sql.includes("DELETE FROM traveler_profiles WHERE user_id=?")) {
              profiles.delete(this.params[0]);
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
  return {env,users,sessions,attempts,statements,profiles};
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


test("administrator APIs return 401 without a session and 403 for an ordinary user", async () => {
  const {env}=makeEnv();
  const adminPaths=[
    "/api/admin/overview",
    "/api/admin/reports",
    "/api/admin/users",
    "/api/admin/audit-logs",
    "/api/admin/notifications",
    "/api/admin/settings",
    "/api/admin/metric-details?metric=users"
  ];
  for (const path of adminPaths) {
    const response=await worker.fetch(req(path),env);
    assert.equal(response.status,401,path+" must reject missing sessions with HTTP 401");
    const data=await json(response);
    assert.equal(data.ok,false,path+" must return a JSON error");
    assert.match(data.error,/authentication required/i);
  }

  const registration=await worker.fetch(req("/api/auth/register","POST",{
    email:"ordinary-user@example.com",
    password:"correct-horse-123"
  }),env);
  const cookie=cookieFrom(registration);
  for (const path of adminPaths) {
    const forbidden=await worker.fetch(req(path,"GET",undefined,cookie),env);
    assert.equal(forbidden.status,403,path+" must reject an ordinary signed-in traveler with HTTP 403");
    const data=await json(forbidden);
    assert.equal(data.ok,false,path+" must return a JSON authorization error");
    assert.match(data.error,/administrator access required/i);
  }
});


test("OAG evaluation schedules are Admin-only, not edge-cached, and every provider lookup is audited", async () => {
  const originalFetch=globalThis.fetch;
  let fetchCalls=0;
  globalThis.fetch=async url=>{
    fetchCalls++;
    assert.ok(String(url).startsWith("https://api.oag.com/flight-instances"));
    return new Response(JSON.stringify({data:[],paging:{totalCount:0}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try {
    const anonymous=makeEnv();
    anonymous.env.OAG_SUBSCRIPTION_KEY="test-oag-subscription-key";
    const deniedAnonymous=await worker.fetch(req("/api/aviation/oag-flights?date=2027-01-01&origin=MEX"),anonymous.env);
    assert.equal(deniedAnonymous.status,403);
    assert.equal(fetchCalls,0,"anonymous callers must never reach the OAG provider");

    const ordinary=makeEnv();
    const ordinaryRegistration=await worker.fetch(req("/api/auth/register","POST",{email:"oag-traveler@example.com",password:"correct-horse-123"}),ordinary.env);
    const ordinaryCookie=cookieFrom(ordinaryRegistration);
    ordinary.users.get("oag-traveler@example.com").role="user";
    ordinary.env.OAG_SUBSCRIPTION_KEY="test-oag-subscription-key";
    const deniedUser=await worker.fetch(req("/api/aviation/oag-flights?date=2027-01-01&origin=MEX","GET",undefined,ordinaryCookie),ordinary.env);
    assert.equal(deniedUser.status,403);
    assert.equal(fetchCalls,0,"ordinary travelers must not receive restricted OAG evaluation data");

    const admin=makeEnv();
    const adminRegistration=await worker.fetch(req("/api/auth/register","POST",{email:"oag-admin@example.com",password:"correct-horse-123"}),admin.env);
    const adminCookie=cookieFrom(adminRegistration);
    admin.users.get("oag-admin@example.com").role="admin";
    admin.env.OAG_SUBSCRIPTION_KEY="test-oag-subscription-key";
    const invalidFlightNumber=await worker.fetch(req("/api/aviation/oag-flights?date=2027-01-01&origin=MEX&carrier=AA&flightNumber=AB12","GET",undefined,adminCookie),admin.env);
    assert.equal(invalidFlightNumber.status,400,"invalid flight numbers must be rejected before the OAG call");
    assert.equal(fetchCalls,0);
    const allowed=await worker.fetch(req("/api/aviation/oag-flights?date=2027-01-01&origin=MEX","GET",undefined,adminCookie),admin.env);
    assert.equal(allowed.status,200);
    assert.equal((await json(allowed)).status,"OAG_NO_MATCHING_FLIGHTS");
    assert.equal(fetchCalls,1);
    assert.match(allowed.headers.get("cache-control"),/private, no-store/i);
    assert.equal(admin.statements.some(x=>x.sql.includes("INSERT INTO audit_logs")&&x.params[2]==="aviation.oag_schedule.lookup"),true);
  } finally {
    globalThis.fetch=originalFetch;
  }
});


test("Traveler Profile requires authentication and explicit consent, stores only allowlisted fields, and is owner-scoped", async () => {
  const state=makeEnv();
  const anonymous=await worker.fetch(req("/api/traveler-profile"),state.env);
  assert.equal(anonymous.status,401);

  const registration=await worker.fetch(req("/api/auth/register","POST",{
    email:"profile-owner@example.com",
    password:"correct-horse-123"
  }),state.env);
  const cookie=cookieFrom(registration);
  const profile={
    passportNationality:"VN",
    additionalNationality:"US",
    passportType:"ordinary",
    residenceCountry:"MX",
    destinationCountry:"JP",
    destinationAirportCode:"HND",
    purpose:"tourism",
    departureDate:"2027-02-01",
    passportExpiry:"2030-01-01",
    stayDays:14,
    airlineCode:"AA",
    flightNumber:"123",
    passportNumber:"MUST_NOT_BE_STORED",
    passportImage:"MUST_NOT_BE_STORED",
    documents:[{
      issuerCountry:"US",
      documentType:"permanent_residence",
      visaCategory:"residence_permit",
      validUntil:"2030-01-01",
      passportNumber:"MUST_NOT_BE_STORED"
    }],
    routeLegs:[{
      countryCode:"CA",
      airportCode:"YYZ",
      transitMode:"airside",
      separateTicket:false,
      baggageRecheck:false,
      airportChange:false,
      overnight:false
    }]
  };

  const withoutConsent=await worker.fetch(req("/api/traveler-profile","PUT",{profile,consent:false},cookie),state.env);
  assert.equal(withoutConsent.status,400);
  assert.equal(state.profiles.size,0);

  const saved=await worker.fetch(req("/api/traveler-profile","PUT",{profile,consent:true},cookie),state.env);
  assert.equal(saved.status,200);
  const savedBody=await json(saved);
  assert.equal(savedBody.profile.passportNationality,"VN");
  assert.equal(savedBody.profile.destinationAirportCode,"HND");
  assert.equal(savedBody.profile.routeLegs[0].airportCode,"YYZ");
  assert.equal(Object.hasOwn(savedBody.profile,"passportNumber"),false);
  assert.equal(Object.hasOwn(savedBody.profile,"passportImage"),false);
  assert.equal(Object.hasOwn(savedBody.profile.documents[0],"passportNumber"),false);
  assert.equal(state.profiles.size,1);
  assert.equal([...state.profiles.values()][0].profile_json.includes("MUST_NOT_BE_STORED"),false);

  const readBack=await worker.fetch(req("/api/traveler-profile","GET",undefined,cookie),state.env);
  assert.equal(readBack.status,200);
  assert.equal((await json(readBack)).profile.passportNationality,"VN");

  const audit=state.statements.find(x=>x.sql.includes("INSERT INTO audit_logs")&&x.params[2]==="traveler_profile.saved");
  assert.ok(audit,"saving a Traveler Profile must create an audit event");

  const deleted=await worker.fetch(req("/api/traveler-profile","DELETE",{},cookie),state.env);
  assert.equal(deleted.status,200);
  assert.equal(state.profiles.size,0);
  assert.ok(state.statements.some(x=>x.sql.includes("INSERT INTO audit_logs")&&x.params[2]==="traveler_profile.deleted"));
});

test("Traveler Profile rejects non-object profiles and discards unrecognized oversized fields", async () => {
  const state=makeEnv();
  const registration=await worker.fetch(req("/api/auth/register","POST",{
    email:"profile-size@example.com",
    password:"correct-horse-123"
  }),state.env);
  const cookie=cookieFrom(registration);

  const invalid=await worker.fetch(req("/api/traveler-profile","PUT",{consent:true,profile:[]},cookie),state.env);
  assert.equal(invalid.status,400);
  assert.equal(state.profiles.size,0);

  const oversized=await worker.fetch(req("/api/traveler-profile","PUT",{
    consent:true,
    profile:{
      passportNationality:"VN",
      passportType:"ordinary",
      destinationCountry:"JP",
      extra:"x".repeat(21000)
    }
  },cookie),state.env);
  assert.equal(oversized.status,200);
  const result=await json(oversized);
  assert.equal(Object.hasOwn(result.profile,"extra"),false);
  assert.equal(state.profiles.size,1);
  assert.equal([...state.profiles.values()][0].profile_json.includes("xxxx"),false);
});


test("visa assistant requires explicit consent for saved, nested and legacy direct Traveler Profile payloads", async () => {
  const payloads = [
    { question: "Can I visit Japan?", useSavedTravelerProfile: true },
    { question: "Can I visit Japan?", profile: { passportNationality: "VN", destinationCountry: "JP" } },
    { question: "Can I visit Japan?", travelerProfile: { passportNationality: "VN", destinationCountry: "JP" } },
    { question: "Can I visit Japan?", passportNationality: "VN", destinationCountry: "JP", passportType: "ordinary" }
  ];
  for (const payload of payloads) {
    const state = makeEnv();
    let aiCalls = 0;
    state.env.AI = { async run() { aiCalls++; return { response: "must not run" }; } };
    const response = await worker.fetch(req("/api/visa/assistant", "POST", payload), state.env);
    assert.equal(response.status, 403, "profile context must be rejected without explicit consent");
    assert.match((await json(response)).error, /explicit consent/i);
    assert.equal(aiCalls, 0, "AI must not receive profile context before consent");
  }
});
