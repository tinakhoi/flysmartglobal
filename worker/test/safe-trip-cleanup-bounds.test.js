import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");

test("Safe Trip trusted-contact directory is bounded to 100 relationships", () => {
  const start = source.indexOf('if(path==="/api/safe-trip/contacts"&&method==="GET")');
  const end = source.indexOf('if(path==="/api/safe-trip/invite"&&method==="POST")', start);
  assert.notEqual(start, -1, "trusted-contact list route must exist");
  assert.notEqual(end, -1, "invite route must follow trusted-contact list");
  const handler = source.slice(start, end);
  assert.match(handler, /GROUP BY u\.id ORDER BY MAX\(c\.created_at\) DESC LIMIT 100/, "contact list must have a hard SQL result cap");
  assert.match(handler, /c\.owner_id=\? OR c\.contact_user_id=\?/, "contact list must remain scoped to the signed-in user");
});

test("Safe Trip live-share viewer list is bounded and freshness-filtered", () => {
  const start = source.indexOf('if(path==="/api/safe-trip/shares"&&method==="GET")');
  const end = source.indexOf("\n  }", start);
  assert.notEqual(start, -1, "live-share viewer route must exist");
  const handler = source.slice(start, Math.min(source.length, start + 3000));
  assert.match(handler, /l\.updated_at>datetime\('now','-2 minutes'\)/, "only fresh location records may be shown");
  assert.match(handler, /ORDER BY l\.updated_at DESC LIMIT 100/, "live-share results must have a hard SQL cap");
  assert.match(handler, /c\.contact_user_id=\? AND c\.status='accepted'/, "only accepted contacts may view shares");
});

test("Safe Trip location accuracy metadata is optional but bounded when supplied", () => {
  const start = source.indexOf('if(path==="/api/safe-trip/share/location"&&method==="POST")');
  assert.notEqual(start, -1, "location update route must exist");
  const handler = source.slice(start, start + 2200);
  assert.match(handler, /b\.accuracy!==undefined&&b\.accuracy!==null/);
  assert.match(handler, /!Number\.isFinite\(b\.accuracy\)\|\|b\.accuracy<0\|\|b\.accuracy>100000/);
  assert.match(handler, /Number\.isFinite\(b\.accuracy\)\?b\.accuracy:null/);
});


test("Safe Trip invitations enforce an atomic ten-per-day per-owner limit", () => {
  const start = source.indexOf('if(path==="/api/safe-trip/invite"&&method==="POST")');
  const end = source.indexOf("const contactMatch=", start);
  assert.notEqual(start, -1, "trusted-contact invite route must exist");
  const handler = source.slice(start, end);
  assert.match(handler, /sign\("safe-trip-invite:"\+user\.id,env\.SESSION_SECRET\)/, "rate key must be private and scoped to the signed-in owner");
  assert.match(handler, /INSERT INTO auth_attempts\(id,attempt_key\) SELECT \?,\? WHERE \(SELECT COUNT\(\*\) FROM auth_attempts WHERE attempt_key=\? AND attempted_at>datetime\('now','-1 day'\)\)<10/, "daily invitation allowance must be claimed atomically");
  assert.match(handler, /inviteRate\?\.meta\?\.changes\|\|0\)!==1/);
  assert.match(handler, /Try again later\.",429/);
});

test("Safe Trip GPS updates are owner-scoped and atomically throttled without extra rate rows", () => {
  const start = source.indexOf('if(path==="/api/safe-trip/share/location"&&method==="POST")');
  const end = source.indexOf('if(path==="/api/safe-trip/share/stop"&&method==="POST")', start);
  assert.notEqual(start, -1, "location update route must exist");
  const handler = source.slice(start, end);
  assert.match(handler, /WHERE id=\? AND owner_id=\? AND active=1 AND expires_at>/, "location writes must require an active owner-owned share");
  assert.match(handler, /ON CONFLICT\(share_id\) DO UPDATE[\s\S]*?WHERE julianday\(live_locations\.updated_at\)<=julianday\('now','-3 seconds'\)/, "GPS writes must be rate limited atomically to one per three seconds");
  assert.match(handler, /locationWrite\?\.meta\?\.changes\|\|0\)!==1/);
  assert.doesNotMatch(handler, /INSERT INTO auth_attempts/, "GPS updates must not create unbounded rate-limit rows");
});


test("Safe Trip share-view cleanup bounds global expiry and location deletion work", () => {
  const start = source.indexOf('if(path==="\/api\/safe-trip\/shares"&&method==="GET")');
  assert.notEqual(start, -1, "live-share viewer route must exist");
  const handler = source.slice(start, start + 1800);
  assert.match(handler, /WHERE id IN \(SELECT id FROM live_shares WHERE active=1 AND expires_at<=[^)]*ORDER BY expires_at LIMIT 100\)/, "expiry cleanup must process at most 100 expired shares per request");
  assert.match(handler, /DELETE FROM live_locations WHERE share_id IN \(SELECT id FROM live_shares WHERE active=0 ORDER BY stopped_at LIMIT 100\)/, "location cleanup must process at most 100 inactive shares per request");
});
