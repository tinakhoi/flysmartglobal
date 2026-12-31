import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import Worker from "../src/index.js";

test("production source snapshots and visa sync are scheduled while staging stays cron-free for D1 quota isolation", async () => {
  const config = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
  const stagingConfig = await readFile(new URL("../wrangler.staging.toml", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.ok(config.includes('"*/5 * * * *"'), "Wrangler must register the five-minute source-capture cron");
  assert.ok(worker.includes('const runAiTriage=scheduledAt.getUTCMinutes()===0&&scheduledAt.getUTCHours()%6===0;'), "six-hour AI triage must be preserved inside the five-minute trigger");
  assert.ok(worker.includes('ctx.waitUntil(runLegalMonitor(env,{skipAi:!runAiTriage})'), "five-minute cron must capture source pages and conditionally run AI triage");
  assert.ok(config.includes('"7,22,37,52 * * * *"'), "production global visa sync must have its own isolated cron");
  assert.doesNotMatch(stagingConfig, /^\s*crons\s*=/m, "staging must not run scheduled ingestion jobs against the limited staging D1 quota");
  assert.ok(worker.includes('if(controller.cron==="7,22,37,52 * * * *"){\n    ctx.waitUntil(syncGlobalVisaSources(env)'), "global visa sync must run in its own invocation");
  const fifteenMinuteStart = worker.indexOf('if(controller.cron==="*/15 * * * *"){');
  const sixHourStart = worker.indexOf('ctx.waitUntil(Promise.allSettled([runLegalMonitor(env)');
  assert.ok(fifteenMinuteStart >= 0 && sixHourStart > fifteenMinuteStart);
  const fifteenMinuteBranch = worker.slice(fifteenMinuteStart, sixHourStart);
  assert.doesNotMatch(fifteenMinuteBranch, /runLegalMonitor\(|syncGlobalVisaSources\(/, "fifteen-minute discovery must not share visa-sync or legal-monitor subrequest budgets");
  assert.doesNotMatch(config, /0 \/\*6 \* \* \*/, "remove the separate six-hour trigger to stay within the account Cron quota");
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
    await Worker.scheduled({ cron: "7,22,37,52 * * * *" }, { DB }, { waitUntil(promise) { pending.push(promise); } });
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
