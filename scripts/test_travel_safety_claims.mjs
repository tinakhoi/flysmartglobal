import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const nav = await readFile(new URL("../traveler-navigation.js", import.meta.url), "utf8");

test("aircraft map is identified as third-party data, not airline-confirmed flight status", () => {
  assert.match(html, /Third-Party Live Aircraft Map/);
  assert.match(html, /Mapa de aeronaves en vivo \(proveedor externo\)/);
  assert.match(html, /Bản đồ máy bay trực tiếp từ nhà cung cấp bên thứ ba/);
  assert.match(html, /not an airline-confirmed status feed/);
  assert.match(html, /check your airline or airport's official flight status/);
});

test("aircraft map instructions follow the selected EN ES VI language", () => {
  assert.match(html, /const lang = language && translations\[language\.value\] \? language\.value : "en"/);
  assert.match(html, /language\.addEventListener\("change", updateGuide\)/);
  assert.match(html, /Cómo usar el mapa de aeronaves de terceros/);
  assert.match(html, /Cách sử dụng bản đồ máy bay của bên thứ ba/);
  assert.doesNotMatch(html, /currentTitle === "Seguimiento de Vuelos en Vivo"/);
  assert.doesNotMatch(html, /currentTitle === "Theo Dõi Chuyến Bay Trực Tiếp"/);
});

test("Personal Safety Planner traps keyboard focus while open", () => {
  assert.match(html, /fsg-rescue-panel" role="dialog" aria-modal="true" aria-hidden="true"/);
  assert.match(html, /panel\.addEventListener\("keydown",function\(event\)\{[\s\S]*event\.key!=="Tab"[\s\S]*focusable\[0\][\s\S]*focusable\[focusable\.length-1\]/);
  assert.match(html, /function closeSafetyPlanner\([\s\S]*lastRescueTrigger[\s\S]*target\?\.focus\(\)/);
});

test("personal Safety Planner clearly states it is not a rescue or live-alert service", () => {
  assert.match(html, /does not contact emergency services, send live alerts or dispatch rescue/);
  assert.match(html, /Live flight alerts are not connected/);
  assert.match(html, /Cảnh báo chuyến bay trực tiếp chưa được kết nối/);
  assert.match(html, /Khi gặp nguy hiểm tức thì, hãy liên hệ trực tiếp cơ quan khẩn cấp tại địa phương/);
  assert.match(nav, /rescue:"Emergency Resources"/);
  assert.match(nav, /rescue:"Recursos de emergencia"/);
  assert.match(nav, /rescue:"Nguồn lực khẩn cấp"/);
  assert.doesNotMatch(html + nav, /Travel Rescue & Alerts|Rescate y alertas|Cứu hộ & Cảnh báo/);
});
