import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");

test("wallet endpoints remain informational fiat-only and do not expose money movement", () => {
  const start = source.indexOf('if(path==="/api/wallet"&&method==="GET")');
  const end = source.indexOf('const publicVisaReferenceRead', start);
  assert.notEqual(start, -1, "wallet handlers must exist");
  assert.notEqual(end, -1, "wallet handler boundary must exist");
  const handler = source.slice(start, end);
  assert.match(handler, /asset_kind='fiat'/, "wallet assets must be fiat only");
  assert.match(handler, /USD\|MXN\|EUR\|VND/, "wallet currency allowlist must remain bounded");
  assert.match(handler, /moneyMovementEnabled:false/g, "wallet responses must explicitly disable money movement");
  assert.match(handler, /cryptoEnabled:false/, "crypto must remain disabled");
  assert.match(handler, /env\.DB\.batch\(\[/, "wallet account and ledger accounts must be created atomically");
  for (const operation of ["deposit","withdraw","transfer","payout","charge","paymentIntent"]) assert.equal(handler.includes(`path==="/api/wallet/${operation}"`), false, `${operation} endpoint must not be exposed`);
});
