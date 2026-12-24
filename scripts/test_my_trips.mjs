import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../my-trips.js", import.meta.url), "utf8");
const start = source.indexOf("  function deleteTrip(id) {");
const end = source.indexOf("\n\n  form.addEventListener", start);
assert.ok(start >= 0 && end > start, "deleteTrip implementation must exist");
const deleteTrip = source.slice(start, end);

test("deleting a trip on this device never deletes the account copy", () => {
  assert.doesNotMatch(deleteTrip, /fetch\s*\(/);
  assert.doesNotMatch(deleteTrip, /method\s*:\s*["']DELETE["']/);
  assert.match(deleteTrip, /trips\s*=\s*trips\.filter/);
  assert.match(deleteTrip, /if\s*\(!persist\(\)\)\s*\{\s*trips\s*=\s*previous/);
});

test("EN, ES and VI sync consent explain local-only deletion and cloud retention", () => {
  assert.match(source, /deleting here removes only this device copy\. The account copy remains/);
  assert.match(source, /eliminar aquí solo borra la copia de este dispositivo\. La copia de la cuenta permanece/);
  assert.match(source, /xóa tại đây chỉ xóa bản trên thiết bị này\. Bản trong tài khoản vẫn còn/);
});
