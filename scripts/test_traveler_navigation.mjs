import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const js = await readFile(new URL("../traveler-navigation.js", import.meta.url), "utf8");
const css = await readFile(new URL("../traveler-navigation.css", import.meta.url), "utf8");

test("mobile dock retains five primary destinations and safe-area positioning", () => {
  assert.match(js, /dock\.append\(makeMore\(true\),flights\.cloneNode\(true\),trips\.cloneNode\(true\),safety,account\)/);
  assert.match(js, /trigger\.className="fsg-traveler-nav__more-trigger"\+\(mobile\?" fsg-traveler-nav__item":""\)/);
  assert.match(css, /\.fsg-traveler-nav__mobile-dock\s*\{[^}]*position:\s*fixed/s);
  assert.match(css, /bottom:\s*max\(10px,env\(safe-area-inset-bottom\)\)/);
  assert.match(css, /body\s*\{padding-bottom:/);
});

test("desktop and mobile navigation provide grouped categories requested by the product taxonomy", () => {
  for (const group of ["explore","flights","stay","transport","experiences","money","safety","trip","partners"]) {
    assert.ok(js.includes('["'+group+'",'), "missing category group: "+group);
    for (const language of ["en","es","vi"]) {
      assert.match(js, new RegExp(language+":[\\s\\S]*?groups:\\{[\\s\\S]*?"+group+":"));
    }
  }
  for (const item of ["destinations","guides","things","flightSearch","tracker","flexible","alerts","hotels","accommodation","cars","uber","transfers","tours","tickets","currency","atm","transferMoney","crypto","emergency","immigration","insurance","planner","budget","wallet","itinerary","partnerHub","business","sponsored"]) {
    assert.ok(js.includes(item+":"), "missing menu item: "+item);
  }
});

test("unverified services are explicitly non-interactive and flight tracker discloses external source", () => {
  assert.match(js, /\["flexible","disabled","progress"\]/);
  assert.match(js, /\["alerts","disabled","progress"\]/);
  assert.match(js, /\["uber","disabled","soon"\]/);
  assert.match(js, /\["wallet","action","wallet"\]/);
  assert.match(js, /\["business","link","\/partner\/"\]/);
  assert.match(js, /\["partnerHub","link","\/partner\/"\]/);
  assert.match(js, /\["sponsored","disabled","soon"\]/);
  assert.match(js, /\["tracker","link-status","#live-flight-tracker","external"\]/);
  assert.match(js, /aria-disabled/);
});

test("existing My Trips, My World, Safe Trip, Partner, Affiliate, Contact and Trust entry points are preserved", () => {
  for (const id of ["myTripsButton","myWorldButton","fsg-safe-trip-button","fsg-partner-button","fsg-affiliate-center-button"]) assert.ok(js.includes(id));
  assert.ok(js.includes('["contact","link","/contact/"]'));
  assert.ok(js.includes('["trust","link","/trust-safety/"]'));
});

test("global search and destination discovery remain reachable", () => {
  assert.ok(js.includes('["destinations","link","#fsg-destination-discovery"]'));
  assert.ok(js.includes('["search","event"]'));
  assert.ok(js.includes('new CustomEvent("fsg:open-global-search")'));
});

test("menus expose accessible disclosure state, close on Escape, and restore focus", () => {
  assert.match(js, /safety\.dataset\.navSafetyLink="true"/);
  assert.match(js, /a\[data-nav-safety-link\]/);
  assert.match(js, /aria-expanded/);
  assert.match(js, /aria-controls/);
  assert.match(js, /fsg-traveler-nav-more-menu-mobile/);
  assert.match(js, /setAttribute\("role","group"\)/);
  assert.match(js, /event\.key==="Escape"/);
  assert.match(js, /closeMenus\(shell\);open\.querySelector\("\.fsg-traveler-nav__more-trigger"\)\?\.focus\(\)/);
});

test("mobile menus layer above the dock without obscuring the AI panel", () => {
  assert.match(css, /body\.fsg-more-menu-open #fsg-ai-button/);
  assert.match(css, /body\.fsg-more-menu-open #fsg-ai-panel/);
  assert.match(css, /overscroll-behavior:\s*contain/);
  assert.match(css, /grid-template-columns:\s*repeat\(2,minmax\(0,1fr\)\)/);
});

test("navigation keeps localized labels for the five primary mobile destinations", () => {
  for (const key of ["explore","flights","trips","safety","account"]) {
    for (const language of ["en","es","vi"]) assert.match(js, new RegExp(language+":[\\s\\S]*?"+key+":"));
  }
});
