import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../mobile-first-home.css", import.meta.url), "utf8");
const emergency = await readFile(new URL("../emergency-help.js", import.meta.url), "utf8");
const immigration = await readFile(new URL("../immigration-dmv-center.js", import.meta.url), "utf8");
const destinationPage = await readFile(new URL("../destinations/index.html", import.meta.url), "utf8");
const cryptoPage = await readFile(new URL("../crypto-travel/index.html", import.meta.url), "utf8");
const moneyPage = await readFile(new URL("../money-payments/index.html", import.meta.url), "utf8");
const airportPage = await readFile(new URL("../airport-transfers/index.html", import.meta.url), "utf8");
const airportEsPage = await readFile(new URL("../es/airport-transfers/index.html", import.meta.url), "utf8");
const airportViPage = await readFile(new URL("../vi/airport-transfers/index.html", import.meta.url), "utf8");
const visualCSS = await readFile(new URL("../travel-visual-system.css", import.meta.url), "utf8");

const start = html.indexOf('<section class="fsg-service-discovery"');
const end = html.indexOf("</section>", start);
const section = html.slice(start, end);

test("homepage service discovery contains exactly the twelve requested categories", () => {
  const hrefs = [...section.matchAll(/<a class="fsg-service-tile[^"]*" href="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(hrefs, [
    "#flights","#hotels","#cars","#transfers","#tours","#insurance",
    "#esim","/money-payments/","#fsg-destination-discovery","#fsg-emergency-help",
    "#fsg-foreigner-law-center","/destinations/"
  ]);
  assert.equal(hrefs.length, 12);
});

test("category targets resolve to real homepage sections or existing destination pages", () => {
  for (const id of ["flights","hotels","cars","transfers","tours","insurance","esim","fsg-destination-discovery"]) {
    assert.ok(html.includes('id="' + id + '"'), "Missing homepage anchor: " + id);
  }
  assert.ok(emergency.includes('section.id="fsg-emergency-help"'));
  assert.ok(immigration.includes('root.id="fsg-foreigner-law-center"'));
  assert.match(destinationPage, /Destination Services & Local Travel Guide/);
  assert.match(cryptoPage, /Crypto Travel/);
  assert.match(moneyPage, /Money & Payments for Global Travel/);
  assert.match(moneyPage, /Global ATM Locator/);
  assert.match(moneyPage, /Money Transfer & Cash Services/);
  assert.match(moneyPage, /Travel Payments & Financial Services/);
  assert.match(moneyPage, /Authorized data integration pending/);
  assert.equal((moneyPage.match(/class="card-icon"/g) || []).length, 5);
  assert.match(moneyPage, /aria-hidden="true">💱<\/span>/);
  assert.match(moneyPage, /aria-hidden="true">🏧<\/span>/);
  assert.equal((cryptoPage.match(/class="card-icon"/g) || []).length, 6);
});

test("each category has a truthful availability or information status", () => {
  assert.equal((section.match(/class="fsg-service-state /g) || []).length, 12);
  assert.match(section, /is-available/);
  assert.match(section, /is-progress/);
  assert.match(section, /is-coming/);
  assert.match(section, /is-info/);
  assert.equal((section.match(/class="fsg-service-icon(?: fsg-emergency-icon)?"/g) || []).length, 12, "Every homepage service category needs a recognizable icon");
  assert.match(section, /no FSG payment processing/);
  assert.match(section, /no dispatch service/);
});

test("all twelve category titles and states have English, Spanish and Vietnamese copy", () => {
  const expected = [
    '["Flights","Search flight options worldwide","Available"]',
    '["Vuelos","Busca opciones de vuelos en todo el mundo","Disponible"]',
    '["Chuyến bay","Tìm lựa chọn chuyến bay trên toàn cầu","Đang hoạt động"]',
    '["Money & Payments"',
    '["Dinero y pagos"',
    '["Tiền tệ & Thanh toán"',
    '["Local Services & Marketplace"',
    '["Servicios locales y marketplace"',
    '["Dịch vụ địa phương & Marketplace"'
  ];
  for (const phrase of expected) assert.ok(html.includes(phrase), "Missing category localization: " + phrase);
  assert.ok(html.includes('const ids=["flights","hotel","car","transfer","tours","insurance","esim","money","guides","emergency","law","marketplace"]'));
});

test("service category cards retain compact mobile layouts and readable status text", () => {
  assert.match(css, /\.fsg-service-discovery-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,/s);
  assert.match(css, /\.fsg-service-state/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
});


test("flight route and map widgets disclose third-party indicative pricing in all supported languages", () => {
  for (const id of ["fsg-popular-source-status","fsg-map-source-status"]) {
    assert.match(html, new RegExp('id="' + id + '" class="fsg-service-state is-info" role="status"'));
  }
  for (const phrase of [
    "Third-party partner widget",
    "Widget de un socio externo",
    "Widget từ đối tác bên thứ ba",
    "Third-party partner map",
    "Mapa de un socio externo",
    "Bản đồ từ đối tác bên thứ ba"
  ]) assert.ok(html.includes(phrase), "Missing third-party pricing disclosure: " + phrase);
  assert.match(html, /verify dates, availability, baggage and final price/i);
  assert.match(html, /may not reflect live availability, taxes or final checkout totals/i);
});


test("airport transfer imagery uses a premium licensed editorial photo across EN, ES and VI", () => {
  const image = "photo-1771775751121-3091d79073d4";
  for (const page of [airportPage, airportEsPage, airportViPage]) {
    assert.ok(page.includes(image), "Missing premium airport transfer hero image");
    assert.match(page, /airport-hero-visual/);
    assert.match(page, /Unsplash License/);
    assert.match(page, /airport-topic-icon/);
  }
  assert.match(airportPage, /Erik Mclean \/ Unsplash/);
  assert.ok(html.includes(image), "Homepage airport transfer card must use the same premium image");
  assert.match(html, /Premium black limousine parked outside an elegant building entrance, representing private airport transfers/);
});

test("airport transfer section keeps the correct icon treatment and tracked external partner link", () => {
  assert.ok(visualCSS.includes('#transfers h2::before{content:"🚕";}'));
  assert.ok(visualCSS.includes('#transfers .cards .card:last-child .kind::before{content:"🚘";'));
  for (const page of [airportPage, airportEsPage, airportViPage]) {
    assert.ok(page.includes("https://kiwitaxi.tpo.li/2Fze38Lu"));
    assert.match(page, /nofollow sponsored noopener/);
    assert.match(page, /provider|proveedor|nhà cung cấp/i);
  }
});


test("homepage accommodation and airport transfer cards show accurate visual and service status", () => {
  assert.match(html, /id="stayKind"/);
  assert.match(html, /photo-1611892440504-42a792e24d32/);
  assert.match(html, /Elegant modern hotel suite with a comfortable bed and warm lighting/);
  assert.match(html, /airportStatus[^>]*>EXTERNAL PARTNER SERVICE/);
  assert.match(html, /airportStatus:"EXTERNAL PARTNER SERVICE"/);
  assert.match(html, /airportStatus:"SERVICIO DE SOCIO EXTERNO"/);
  assert.match(html, /airportStatus:"DỊCH VỤ ĐỐI TÁC BÊN NGOÀI"/);
  for (const selector of ["#stayKind::before{content:\"🏡\";}", "#airportKind::before{content:\"🚘\";}"]) assert.ok(visualCSS.includes(selector));
});

test("homepage service discovery uses twelve consistent inline SVG icons", () => {
  const icons = [...section.matchAll(/<span class="fsg-service-icon(?: fsg-emergency-icon)?" aria-hidden="true">([\s\S]*?)<\/span>/g)].map(m => m[1]);
  assert.equal(icons.length, 12);
  for (const icon of icons) assert.match(icon, /^<svg viewBox="0 0 24 24" role="img" aria-hidden="true">/);
  assert.match(visualCSS, /\.fsg-service-icon svg\s*\{/);
  assert.match(visualCSS, /\.fsg-emergency-icon svg/);
});
