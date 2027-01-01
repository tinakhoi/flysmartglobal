import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");

test("Safe Trip contact acceptance commits invitation and reciprocal link in one D1 batch", () => {
  const start = source.indexOf('const contactMatch=path.match(/^\\/api\\/safe-trip');
  const end = source.indexOf('const rejectMatch=path.match', start);
  assert.notEqual(start, -1, "contact acceptance handler must exist");
  assert.notEqual(end, -1, "contact rejection handler must follow acceptance");
  const handler = source.slice(start, end);
  assert.match(handler, /env\.DB\.batch\(\[/, "acceptance writes must share one D1 batch");
  assert.match(handler, /status='pending'/, "only pending invitation can be accepted");
  assert.match(handler, /contact_user_id=\?/, "only the invited recipient can accept");
  assert.match(handler, /INSERT INTO trusted_contacts[\s\S]*SELECT[\s\S]*NOT EXISTS/, "reciprocal edge must be idempotent");
  assert.match(handler, /acceptance\?\.\[0\]\?\.meta\?\.changes/, "failed conditional update must not report success");
  assert.doesNotMatch(handler, /await env\.DB\.prepare\("INSERT INTO trusted_contacts/, "no unguarded reciprocal insert may occur after the batch");
});
