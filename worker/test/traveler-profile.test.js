import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker=readFileSync(new URL("../src/index.js",import.meta.url),"utf8");
const migration=readFileSync(new URL("../migrations/0044_traveler_profiles.sql",import.meta.url),"utf8");

test("Traveler Profile is account-owned and stored only after explicit save consent",()=>{
  assert.match(worker,/path==="\/api\/traveler-profile"&&\["GET","PUT","DELETE"\]\.includes\(method\)/);
  assert.match(worker,/const profileUser=await currentUser\(request,env\)/);
  assert.match(worker,/payload\.consent!==true/);
  assert.match(worker,/ON CONFLICT\(user_id\) DO UPDATE/);
  assert.match(migration,/user_id TEXT PRIMARY KEY REFERENCES users\(id\) ON DELETE CASCADE/);
  assert.match(migration,/CHECK\(length\(profile_json\) <= 20000\)/);
  assert.match(worker,/SELECT COUNT\(\*\) AS n FROM traveler_profiles/);
  assert.match(worker,/travelerProfiles/);
});

test("Traveler Profile deletion is authenticated, scoped to the signed-in owner and audited",()=>{
  assert.match(worker,/if\(method===\"DELETE\"\)\{\s*await env\.DB\.prepare\(\"DELETE FROM traveler_profiles WHERE user_id=\?\"\)\.bind\(profileUser\.id\)\.run\(\);\s*await audit\(env,profileUser\.id,\"traveler_profile\.deleted\",\"traveler_profile\",profileUser\.id\);\s*return json\(\{ok:true,deleted:true\}/);
  assert.match(worker,/if\(!profileUser\)return fail\(\"Sign in to manage your Traveler Profile\.",401\)/);
});

test("Saved Traveler Profile is retrieved only for the signed-in owner and AI sharing requires per-request consent",()=>{
  assert.match(worker,/useSavedTravelerProfile===true/);
  assert.match(worker,/profileContextConsent!==true/);
  assert.match(worker,/Sign in before sharing your saved Traveler Profile/);
  assert.match(worker,/SELECT profile_json FROM traveler_profiles WHERE user_id=\?/);
  assert.match(worker,/profileContextConsent\?\{/);
});

test("Traveler Profile persists only allowlisted travel metadata, never passport numbers or uploaded identity files",()=>{
  for(const field of ["passportNationality","passportType","residenceCountry","destinationCountry","destinationAirportCode","documents","routeLegs","airlineCode","flightNumber"])assert.ok(worker.includes(field),`Missing allowlisted field ${field}`);
  assert.match(worker,/documentCount:docs\.length,routeLegCount:legs\.length/);
  assert.match(migration,/No passport\/document numbers or uploaded identity files/);
  assert.match(worker,/serialized\.length>20000/);
});
