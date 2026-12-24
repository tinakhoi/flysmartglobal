import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const world = await readFile(new URL("../my-world.js", import.meta.url), "utf8");
const discovery = await readFile(new URL("../destination-discovery.js", import.meta.url), "utf8");
const css = await readFile(new URL("../mobile-first-home.css", import.meta.url), "utf8");

test("My World is a distinct saved-destination collection, not a duplicate itinerary panel", () => {
  assert.match(html, /id="fsg-my-world"[^>]*role="dialog"[^>]*aria-modal="true"/);
  assert.match(html, /Save destinations you want to visit[\s\S]*Use My Trip for active itineraries/);
  assert.doesNotMatch(html, /id="fsg-world-discover-title"|id="fsg-world-favorites-title"|id="fsg-world-visited-title"/);
  assert.match(world, /fsg_my_world_v1/);
  assert.match(world, /status:"wishlist"/);
  assert.match(world, /status:"favorite"/);
  assert.match(world, /status:"visited"/);
});

test("destination discovery can save a place into My World without copying private trip data", () => {
  assert.match(html, /id="fsg-dd-save-world"/);
  assert.match(world, /fsg:save-destination-to-world/);
  assert.match(world, /fsg:destination-saved-to-world/);
  assert.match(world, /String\(event\.detail\?\.destination\|\|""\)/);
  assert.match(world, /entries\.push\(\{id:[\s\S]*place,country,status:"wishlist"/);
  assert.match(discovery, /fsg:save-destination-to-world/);
  assert.match(discovery, /fsg:destination-saved-to-world/);
  assert.match(discovery, /saveToWorld:/);
  assert.match(discovery, /savedToWorld:/);
  assert.match(discovery, /duplicateInWorld:/);
  assert.match(discovery, /saveFailed:/);
  assert.doesNotMatch(discovery, /bookingReference|passport|payment/);
});

test("My World and destination save messages are localized in English, Spanish and Vietnamese", () => {
  for (const phrase of [
    'openMyWorld:"Open My World collection"',
    'openMyWorld:"Abrir la colección Mi mundo"',
    'openMyWorld:"Mở bộ sưu tập Thế giới của tôi"',
    'savedFromDiscovery:"Destination added to your My World collection."',
    'savedFromDiscovery:"Destino añadido a tu colección de Mi mundo."',
    'savedFromDiscovery:"Đã thêm điểm đến vào Thế giới của tôi."'
  ]) {
    assert.ok(discovery.includes(phrase) || world.includes(phrase), "Missing localized copy: " + phrase);
  }
});

test("My World dialog has explicit close, Escape handling and focus restoration", () => {
  assert.match(html, /aria-hidden="true" aria-labelledby="fsg-world-title"/);
  assert.match(html, /function closeWorld\(\)[\s\S]*target\?\.focus\(\)/);
  assert.match(html, /event\.key === "Escape" && worldPanel\.classList\.contains\("fsg-world-open"\)/);
  assert.match(html, /publicOpenButton\?\.addEventListener/);
});

test("My World shortcuts keep destination discovery and active itineraries separate", () => {
  assert.match(html, /id="fsg-world-explore-destinations" href="#fsg-destination-discovery"/);
  assert.match(html, /id="fsg-world-open-trips"/);
  assert.match(html, /fsg-world-open-trips[\s\S]*myTripsButton/);
  assert.match(css, /\.fsg-world-shortcuts/);
  assert.match(css, /#fsg-open-my-world-discovery/);
});
