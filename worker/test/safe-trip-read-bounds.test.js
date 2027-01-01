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
