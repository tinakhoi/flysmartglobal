import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("official source snapshots run every five minutes without duplicating the fifteen-minute discovery cycle", async () => {
  const config = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.match(config, /crons\s*=\s*\[[^\]]*"\\*\\/5 \\* \\* \\* \\*"[^\]]*\]/);
  assert.match(worker, /controller\.cron===\"\\*\\/5 \\* \\* \\* \\*\"\)\{ctx\.waitUntil\(runLegalMonitor\(env,\{skipAi:true\}\)/);
  const fifteenMinuteBranch = worker.slice(worker.indexOf('controller.cron==="*/15 * * * *"'), worker.indexOf('ctx.waitUntil(Promise.allSettled([runLegalMonitor(env)'));
  assert.ok(fifteenMinuteBranch.length > 0);
  assert.doesNotMatch(fifteenMinuteBranch, /runLegalMonitor\(/);
  assert.match(worker, /controller\.cron===\"0 \\*\\/6 \\* \\* \\*\"/);
});
