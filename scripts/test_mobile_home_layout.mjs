import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../mobile-first-home.css", import.meta.url), "utf8");
const nav = await readFile(new URL("../traveler-navigation.js", import.meta.url), "utf8");

test("homepage loads the dedicated mobile-first layout stylesheet", () => {
  assert.match(html, /href="\/mobile-first-home\.css\?v=1"/);
  assert.match(css, /@media\s*\(max-width:\s*760px\)/);
  assert.match(css, /@media\s*\(max-width:\s*380px\)/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test("mobile homepage gives global search a prominent, touch-friendly layout", () => {
  assert.match(html, /class="panel fsg-global-search-home"/);
  assert.match(css, /\.fsg-global-search-home\s*\{[^}]*z-index:\s*2/s);
  assert.match(css, /min-height:\s*48px/);
  assert.match(css, /font-size:\s*16px/);
  assert.match(css, /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});

test("homepage search copy and language query parameter follow EN, ES and VI", () => {
  for (const value of [
    'title:"Search across your travel world"',
    'title:"Busca en todo tu mundo de viajes"',
    'title:"Tìm kiếm toàn bộ hành trình du lịch"',
    'hiddenLanguage.value=code'
  ]) assert.ok(html.includes(value), "missing localized search behavior: " + value);
  assert.match(html, /fsg-global-search-home-lang/);
});

test("secondary crypto and contact links remain available outside the five-item dock", () => {
  assert.match(html, /id="fsg-crypto-nav"/);
  assert.match(html, /id="fsg-contact-nav"/);
  assert.ok(css.includes("header #fsg-crypto-nav,") && css.includes("header #fsg-contact-nav {"));
  assert.ok(nav.includes('["money", [["currency","link","#fsg-destination-currency"],["atm","link","/money-payments/"],["transferMoney","link","/money-payments/"],["crypto","link","/crypto-travel/"]]]'));
  assert.ok(nav.includes('["partners", [["partnerHub","action","partnerHub"],["affiliate","action","affiliate"],["business","disabled","soon"],["sponsored","disabled","soon"],["contact","link","/contact/"]]]'));
});

test("single service discovery taxonomy replaces the duplicate seven-tab strip", () => {
  assert.doesNotMatch(html, /<div class="tabs">/);
  assert.doesNotMatch(html, /id="servicesTitle"/);
  assert.match(html, /class="fsg-service-discovery-grid"/);
  assert.match(html, /aria-labelledby="fsg-service-discovery-title"/);
});

test("service discovery stays in a compact two-column layout on phones", () => {
  assert.match(css, /\.fsg-service-discovery-grid\s*\{\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /overflow-x:\s*clip/);
});
