import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("official source snapshots run every five minutes without duplicating the fifteen-minute discovery cycle", async () => {
  const config = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
  const stagingConfig = await readFile(new URL("../wrangler.staging.toml", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.ok(config.includes('"*/5 * * * *"'), "Wrangler must register the five-minute source-capture cron");
  assert.ok(worker.includes('const runAiTriage=scheduledAt.getUTCMinutes()===0&&scheduledAt.getUTCHours()%6===0;'), "six-hour AI triage must be preserved inside the five-minute trigger");
  assert.ok(worker.includes('ctx.waitUntil(runLegalMonitor(env,{skipAi:!runAiTriage})'), "five-minute cron must capture source pages and conditionally run AI triage");
  assert.ok(config.includes('"7,22,37,52 * * * *"'), "production global visa sync must have its own isolated cron");
  assert.ok(stagingConfig.includes('"7,22,37,52 * * * *"'), "staging must register the same isolated global visa sync cron against staging D1");
  assert.ok(worker.includes('if(controller.cron==="7,22,37,52 * * * *"){\n    ctx.waitUntil(syncGlobalVisaSources(env)'), "global visa sync must run in its own invocation");
  const fifteenMinuteStart = worker.indexOf('if(controller.cron==="*/15 * * * *"){');
  const sixHourStart = worker.indexOf('ctx.waitUntil(Promise.allSettled([runLegalMonitor(env)');
  assert.ok(fifteenMinuteStart >= 0 && sixHourStart > fifteenMinuteStart);
  const fifteenMinuteBranch = worker.slice(fifteenMinuteStart, sixHourStart);
  assert.doesNotMatch(fifteenMinuteBranch, /runLegalMonitor\(|syncGlobalVisaSources\(/, "fifteen-minute discovery must not share visa-sync or legal-monitor subrequest budgets");
  assert.doesNotMatch(config, /0 \/\*6 \* \* \*/, "remove the separate six-hour trigger to stay within the account Cron quota");
});
