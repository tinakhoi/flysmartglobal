import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const SECRET = "a2-account-auth-test-secret-with-more-than-32-characters";

function makeEnv() {
  const users = new Map();
  const sessions = new Map();
  const attempts = [];
  const profiles = new Map();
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
            if (sql.includes("SELECT profile_json,updated_at FROM traveler_profiles WHERE user_id=?")) { const row=profiles.get(this.params[0]); return row ? {...row} : null; }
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
            } else if (sql.includes("INSERT INTO traveler_profiles")) {
              const [user_id,profile_json,updated_at] = this.params;
              profiles.set(user_id,{profile_json,updated_at});
            } else if (sql.includes("DELETE FROM traveler_profiles WHERE user_id=?")) {
              profiles.delete(this.params[0]);
            } else if (sql.includes("DELETE FROM sessions")) {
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
  return {env,users,sessions,attempts,profiles,statements};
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


test("Traveler Profile requires authentication and explicit save consent, is owner-scoped, and can be deleted", async () => {
  const anonymous=makeEnv();
  const denied=await worker.fetch(req("/api/traveler-profile","GET"),anonymous.env);
  assert.equal(denied.status,401);

  const owner=makeEnv();
  const registration=await worker.fetch(req("/api/auth/register","POST",{email:"profile-owner@example.com",password:"correct-horse-123"}),owner.env);
  const cookie=cookieFrom(registration);
  const profile={passportNationality:"VN",passportType:"ordinary",residenceCountry:"MX",destinationCountry:"JP",destinationAirportCode:"NRT",purpose:"tourism",departureDate:"2027-04-10",passportExpiry:"2030-06-30",stayDays:14,documents:[{issuerCountry:"US",documentType:"residence_permit",validUntil:"2028-01-01"}],routeLegs:[{countryCode:"US",airportCode:"JFK",transitMode:"airside"}],airlineCode:"AA",flightNumber:"AA123"};

  const noConsent=await worker.fetch(req("/api/traveler-profile","PUT",{consent:false,profile},cookie),owner.env);
  assert.equal(noConsent.status,400);
  assert.equal(owner.profiles.size,0);

  const saved=await worker.fetch(req("/api/traveler-profile","PUT",{consent:true,profile:{...profile,passportNumber:"MUST_NOT_BE_STORED",documentScan:"base64-secret"}},cookie),owner.env);
  assert.equal(saved.status,200);
  const savedBody=await json(saved);
  assert.equal(savedBody.profile.passportNationality,"VN");
  assert.equal("passportNumber" in savedBody.profile,false);
  assert.equal("documentScan" in savedBody.profile,false);
  assert.equal(owner.profiles.size,1);
  assert.equal(owner.profiles.get(owner.users.get("profile-owner@example.com").id).profile_json.includes("MUST_NOT_BE_STORED"),false);

  const read=await worker.fetch(req("/api/traveler-profile","GET",undefined,cookie),owner.env);
  assert.equal(read.status,200);
  assert.equal((await json(read)).profile.destinationAirportCode,"NRT");

  const deleted=await worker.fetch(req("/api/traveler-profile","DELETE",undefined,cookie),owner.env);
  assert.equal(deleted.status,200);
  assert.equal((await json(deleted)).deleted,true);
  assert.equal(owner.profiles.size,0);
});
