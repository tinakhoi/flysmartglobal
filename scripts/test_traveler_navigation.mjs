import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const js = await readFile(new URL("../traveler-navigation.js", import.meta.url), "utf8");
const css = await readFile(new URL("../traveler-navigation.css", import.meta.url), "utf8");

test("mobile traveler dock is present and uses safe-area-aware fixed positioning", () => {
  assert.match(js, /fsg-traveler-nav__mobile-dock/);
  assert.match(css, /@media\s*\(max-width:\s*760px\)/);
  assert.match(css, /\.fsg-traveler-nav__mobile-dock\s*\{[^}]*position:\s*fixed/s);
  assert.match(css, /bottom:\s*max\(10px,env\(safe-area-inset-bottom\)\)/);
  assert.match(css, /body\s*\{padding-bottom:/);
});

test("desktop Explore opens destination discovery instead of the flight-search section", () => {
  assert.ok(js.includes('bar.append(link("explore","#fsg-destination-discovery"'));
});

test("mobile navigation has exactly five primary destinations in the requested order", () => {
  const start = js.indexOf("dock.append(");
  const end = js.indexOf(");", start);
  assert.ok(start >= 0 && end > start, "mobile dock append must exist");
  const dock = js.slice(start, end);
  const destinations = ["link(\"explore\"", "link(\"flights\"", "button(\"trips\"", "link(\"safety\"", "button(\"account\""];
  let previous = -1;
  for (const destination of destinations) {
    const position = dock.indexOf(destination);
    assert.ok(position > previous, "missing or out-of-order destination: " + destination);
    previous = position;
  }
  assert.equal((dock.match(/(?:link|button)\(/g) || []).length, 5);
  assert.ok(dock.includes('"#fsg-destination-discovery"'));
  assert.ok(dock.includes('"#flights"'));
  assert.ok(dock.includes("safetyHref()"));
  assert.ok(js.includes("function safetyHref(){let selected=lang();"));
  assert.ok(js.includes('return "/travel-safety/?lang="+encodeURIComponent(selected);'));
  assert.ok(js.includes('window.addEventListener("fsg:language-changed",syncSafetyHref)'));
  assert.ok(js.includes('addEventListener("change",syncSafetyHref)'));
  assert.ok(js.includes('account:"fsg-account-button"'));
});

test("More disclosure exposes its controlled menu and expanded state", () => {
  assert.match(js, /aria-expanded/);
  assert.match(js, /aria-controls/);
  assert.match(js, /fsg-traveler-nav-more-menu-mobile/);
  assert.match(js, /setAttribute\("role","group"\)/);
  assert.match(js, /setAttribute\("aria-labelledby",trigger\.id\)/);
  assert.match(js, /fsg-traveler-nav-more-trigger-mobile/);
  assert.doesNotMatch(js, /setAttribute\("aria-haspopup","true"\)/);
  assert.match(js, /setAttribute\("aria-expanded",String\(open\)\)/);
  assert.match(js, /setAttribute\("aria-expanded","false"\)/);
});

test("Escape closes an open menu and restores focus to its trigger", () => {
  assert.match(js, /event\.key==="Escape"/);
  assert.match(js, /closeMenus\(shell\);open\.querySelector\("\.fsg-traveler-nav__more-trigger"\)\?\.focus\(\)/);
});

test("mobile navigation and More menu avoid the floating AI assistant", () => {
  assert.match(css, /body\.fsg-more-menu-open #fsg-ai-button/);
  assert.match(css, /body\.fsg-more-menu-open #fsg-ai-panel/);
  assert.match(css, /overscroll-behavior:\s*contain/);
});

test("Trust & Privacy opens the localized public safety center instead of an unbound button", () => {
  assert.ok(js.includes('key==="trust"?link(key,lang()==="es"?"/es/trust-safety/":lang()==="vi"?"/vi/trust-safety/":"/trust-safety/")'));
  assert.doesNotMatch(js, /trust:\"fsg-trust-button\"/);
});


test("Emergency navigation does not imply FLYSMARTGLOBAL dispatches rescue services", () => {
  assert.match(js, /rescue:"Emergency Resources"/);
  assert.match(js, /rescue:"Recursos de emergencia"/);
  assert.match(js, /rescue:"Nguồn lực khẩn cấp"/);
  assert.doesNotMatch(js, /rescue:"Travel Rescue"|rescue:"Rescate de viaje"|rescue:"Cứu hộ du lịch"/);
});

test("Crypto Travel and Contact Center are reachable from the shared More menu in EN ES VI", () => {
  for (const key of ["crypto", "contact"]) {
    assert.match(js, new RegExp("en:[\\s\\S]*?" + key + ":"));
    assert.match(js, new RegExp("es:[\\s\\S]*?" + key + ":"));
    assert.match(js, new RegExp("vi:[\\s\\S]*?" + key + ":"));
  }
  assert.match(js, /const menuOrder\s*=\s*\[[^;]*"crypto"/);
  assert.match(js, /const menuOrder\s*=\s*\[[^;]*"contact"/);
  assert.ok(js.includes('key==="crypto"?link(key,"/crypto-travel/")'));
  assert.ok(js.includes('key==="contact"?link(key,"/contact/")'));
});

test("Admin Dashboard is never rendered in public traveler navigation", () => {
  assert.doesNotMatch(js, /const menuOrder=\[[^;]*\"admin\"/);
  assert.match(js, /function hideLegacy\(\)[\s\S]*fsg-admin-button/);
});


test("five primary destinations have English, Spanish and Vietnamese labels", () => {
  for (const key of ["explore", "flights", "trips", "safety", "account"]) {
    assert.match(js, new RegExp("en:[\\s\\S]*?"+key+":"));
    assert.match(js, new RegExp("es:[\\s\\S]*?"+key+":"));
    assert.match(js, new RegExp("vi:[\\s\\S]*?"+key+":"));
  }
});
