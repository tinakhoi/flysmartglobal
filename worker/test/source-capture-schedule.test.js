import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import Worker from "../src/index.js";

test("production source snapshots and visa sync are scheduled while staging stays cron-free for D1 quota isolation", async () => {
  const config = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
  const stagingConfig = await readFile(new URL("../wrangler.staging.toml", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.ok(config.includes('"30 */6 * * *"'), "production legal-source capture must run every six hours to control D1 read consumption");
  assert.ok(worker.includes("const runAiTriage=true;"), "six-hour capture cron must include its bounded AI triage");
  assert.ok(worker.includes('ctx.waitUntil(runLegalMonitor(env,{skipAi:!runAiTriage})'), "six-hour cron must capture source pages and run bounded AI triage");
  assert.ok(config.includes('"0 */6 * * *"'), "production global visa source sync must run every six hours");
  assert.doesNotMatch(stagingConfig, /^\s*crons\s*=/m, "staging must not run scheduled ingestion jobs against the limited staging D1 quota");
  assert.ok(worker.includes('if(controller.cron==="0 */6 * * *"){\n    ctx.waitUntil(syncGlobalVisaSources(env)'), "global visa sync must run in its own six-hour invocation");
  assert.ok(config.includes('"15 */6 * * *"'), "global source discovery and news collection must run on a six-hour schedule");
  const discoveryStart = worker.indexOf('if(controller.cron==="15 */6 * * *"){');
  const fifteenMinuteStart = worker.indexOf('if(controller.cron==="*/15 * * * *"){');
  const sixHourStart = worker.indexOf('ctx.waitUntil(Promise.allSettled([runLegalMonitor(env)');
  assert.ok(discoveryStart >= 0 && fifteenMinuteStart > discoveryStart && sixHourStart > fifteenMinuteStart);
  const discoveryBranch = worker.slice(discoveryStart, fifteenMinuteStart);
  assert.match(discoveryBranch, /runGlobalSourceDiscovery\(env\)/);
  assert.match(discoveryBranch, /runGlobalNewsCollection\(env\)/);
  const fifteenMinuteBranch = worker.slice(fifteenMinuteStart, sixHourStart);
  assert.match(fifteenMinuteBranch, /retryPendingFlightByteEvents\(env\)/);
  assert.doesNotMatch(fifteenMinuteBranch, /runGlobalSourceDiscovery\(|runGlobalNewsCollection\(|runLegalMonitor\(|syncGlobalVisaSources\(/, "15-minute cron must only retry FlightByte webhooks");
});


test("Cloudflare scheduled visa cron dispatches a bounded sync invocation", async () => {
  const originalFetch = globalThis.fetch;
  const destinations = Array.from({ length: 199 }, (_, index) => ({
    iso2: String.fromCharCode(65 + Math.floor(index / 26)) + String.fromCharCode(65 + index % 26),
    name: "Country " + index,
    url: "https://travelrequirements.info/data/destinations/" + index + ".json"
  }));
  let countryFetches = 0;
  const DB = {
    prepare(sql) {
      const statement = {
        values: [],
        bind(...values) { this.values = values; return this; },
        async all() { return { results: [] }; },
        async first() {
          if (sql.includes("SELECT COUNT(*) AS total FROM visa_reference_sync_failures")) return { total: 0 };
          return { next_index: 0, cycle_failed_count: 0, last_sync_at: null };
        },
        async run() { return { meta: { changes: 1 } }; }
      };
      return statement;
    }
  };
  globalThis.fetch = async url => {
    const value = String(url);
    if (value === "https://travelrequirements.info/data/index.json") {
      return new Response(JSON.stringify({ destinations }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (value === "https://passportprivilege.co/data/official-visa-sites.json") {
      return new Response(JSON.stringify({ destinations: [] }), { status: 200, headers: { "content-type": "application/json" } });
    }
    countryFetches++;
    const index = Number(value.match(/(\\d+)\\.json$/)?.[1] || 0);
    return new Response(JSON.stringify({ iso2: destinations[index].iso2, meta: { primarySources: [] } }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const pending = [];
    await Worker.scheduled({ cron: "0 */6 * * *" }, { DB }, { waitUntil(promise) { pending.push(promise); } });
    assert.equal(pending.length, 1, "the dedicated visa cron must enqueue exactly one isolated sync task");
    const result = await pending[0];
    assert.equal(result.ok, true);
    assert.equal(result.countriesProcessed, 12);
    assert.equal(result.nextIndex, 12);
    assert.equal(countryFetches, 12, "the cron must stay within its bounded fetch budget");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
