import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../travel-readiness.js", import.meta.url), "utf8");
const guard = source.indexOf("if (window.__FSG_TRAVEL_READINESS__ && typeof window.__FSG_OPEN_READINESS__ === \"function\") return;");
const reset = source.indexOf('window.__FSG_TRAVEL_READINESS__ = false;', guard);
const expose = source.indexOf("window.__FSG_OPEN_READINESS__ = trigger => open(trigger || document.activeElement);", reset);
const ready = source.indexOf("window.__FSG_TRAVEL_READINESS__ = true;", expose);

test("readiness recovers a stale guard and removes partial UI before rebuilding", () => {
  assert.ok(guard >= 0, "only a fully initialized feature may short-circuit");
  assert.ok(reset > guard, "partial state must be reset");
  assert.ok(source.indexOf('document.getElementById("fsg-readiness-launch")?.remove();', reset) > reset);
  assert.ok(source.indexOf('document.getElementById("fsg-readiness-panel")?.remove();', reset) > reset);
});

test("readiness public open action is registered before the initialized flag is set", () => {
  assert.ok(expose > reset, "public action must be registered after recovery setup");
  assert.ok(ready > expose, "initialized marker must follow the public action");
});

test("readiness returns keyboard focus to the invoking control when closed", () => {
  assert.match(source, /readinessReturnFocus = eventOrTrigger\?\.detail\?\.trigger/);
  assert.match(source, /if \(target\?\.isConnected\) target\.focus\(\); else launch\.focus\(\);/);
});
