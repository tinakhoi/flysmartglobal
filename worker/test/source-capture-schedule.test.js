import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("official source snapshots run every five minutes without duplicating the fifteen-minute discovery cycle", async () => {
  const config = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.ok(config.includes('"*/5 * * * *"'), "Wrangler must register the five-minute source-capture cron");
  assert.ok(worker.includes('if(controller.cron==="*/5 * * * *"){ctx.waitUntil(runLegalMonitor(env,{skipAi:true})'), "five-minute cron must capture source pages without spending AI quota");
  const fifteenMinuteStart = worker.indexOf('if(controller.cron==="*/15 * * * *"){');
  const sixHourStart = worker.indexOf('ctx.waitUntil(Promise.allSettled([runLegalMonitor(env)');
  assert.ok(fifteenMinuteStart >= 0 && sixHourStart > fifteenMinuteStart);
  const fifteenMinuteBranch = worker.slice(fifteenMinuteStart, sixHourStart);
  assert.doesNotMatch(fifteenMinuteBranch, /runLegalMonitor\(/, "fifteen-minute global discovery must not duplicate the source capture job");
  assert.ok(config.includes('"0 */6 * * *"'), "six-hour legal AI triage cron must remain configured");
});
