import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const trips = await readFile(new URL("../my-trips.js", import.meta.url), "utf8");
const css = await readFile(new URL("../mobile-first-home.css", import.meta.url), "utf8");

test("My Trip stores a booking reference locally and labels it clearly", () => {
  assert.match(html, /id="fsg-trip-booking-reference"/);
  assert.match(html, /id="fsg-trip-booking-label"/);
  assert.match(html, /id="fsg-my-trips"[^>]*role="dialog"[^>]*aria-modal="true"/);
  assert.match(trips, /bookingReference = el\("fsg-trip-booking-reference"\)/);
  assert.match(trips, /bookingReference, notes/);
  assert.match(trips, /words\.bookingReference\+": "\+trip\.bookingReference/);
});

test("booking references are preserved locally but excluded from account-sync payloads", () => {
  assert.match(trips, /Booking references stay only on this device/);
  assert.match(trips, /Booking references remain on this device and are not uploaded/);
  assert.match(trips, /Las referencias de reserva permanecen solo en este dispositivo/);
  assert.match(trips, /Mã đặt chỗ chỉ lưu trên thiết bị này/);
  const start = trips.indexOf("async function syncTrips()");
  const end = trips.indexOf("\n  el(\"fsg-trip-cancel\")", start);
  assert.ok(start >= 0 && end > start, "syncTrips implementation must exist");
  const syncCode = trips.slice(start, end);
  assert.doesNotMatch(syncCode, /bookingReference/);
});

test("My Trip can open the existing local travel readiness checklist", () => {
  assert.match(trips, /fsg-trip-open-readiness/);
  assert.match(trips, /readinessButton\.addEventListener\("click"/);
  assert.match(trips, /document\.getElementById\("fsg-readiness-launch"\)\?\.click\(\)/);
  assert.match(css, /#fsg-readiness-launch\{display:none!important\}/);
});

test("My Trip booking reference labels and checklist action are localized in EN, ES and VI", () => {
  for (const phrase of [
    'bookingLabel:"Booking reference (optional; saved on this device only)"',
    'bookingLabel:"Referencia de reserva (opcional; solo en este dispositivo)"',
    'bookingLabel:"Mã đặt chỗ (không bắt buộc; chỉ lưu trên thiết bị này)"',
    'checklist:"Open travel checklist"',
    'checklist:"Abrir lista de preparación"',
    'checklist:"Mở danh sách chuẩn bị du lịch"'
  ]) assert.ok(trips.includes(phrase), "Missing localized My Trip copy: " + phrase);
});
