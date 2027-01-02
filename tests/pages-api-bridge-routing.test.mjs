import test from "node:test";
import assert from "node:assert/strict";
import { apiOriginForHost } from "../_worker.js";

const production = "https://flysmartglobal-api.tinakhoi0303.workers.dev";
const staging = "https://flysmartglobal-api-staging.tinakhoi0303.workers.dev";

test("immutable Pages Preview hosts use the isolated staging API", () => {
  for (const host of [
    "fca83aec.flysmartglobal.pages.dev",
    "pr-247.flysmartglobal.pages.dev",
    "feature-branch.flysmartglobal.pages.dev"
  ]) {
    assert.equal(apiOriginForHost(host), staging, host + " must never reach production D1");
  }
});

test("only explicitly allowlisted production hostnames use the production API", () => {
  for (const host of [
    "flysmartglobal.pages.dev",
    "flysmartglobalworld.com",
    "www.flysmartglobalworld.com"
  ]) {
    assert.equal(apiOriginForHost(host), production, host + " must use production API");
  }
});

test("unknown hostnames fail closed to staging rather than production", () => {
  assert.equal(apiOriginForHost("attacker.example"), staging);
});
