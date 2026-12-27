import assert from "node:assert/strict";

const branch = process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME || "main";
const slug = branch.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 28).replace(/-$/g, "");
const base = String(process.env.PREVIEW_URL || (branch === "main" ? "https://flysmartglobal.pages.dev" : "https://" + slug + ".flysmartglobal.pages.dev")).replace(/\/$/, "");
async function get(path) {
  const response = await fetch(base + path, { headers: { "cache-control": "no-cache" } });
  const body = await response.text();
  assert.ok(response.ok, path + " returned HTTP " + response.status);
  return { response, body };
}

const manifest = await get("/locales/manifest.json");
const localeData = JSON.parse(manifest.body);
assert.equal(localeData.languages.length, 15, "The deployed locale manifest must expose 15 languages.");
assert.ok(localeData.languages.some(item => item.code === "ar" && item.dir === "rtl"));
assert.ok(localeData.languages.some(item => item.code === "zh-cn"));
assert.ok(localeData.languages.some(item => item.code === "zh-tw"));

const german = await get("/de/visa-immigration/");
assert.equal(german.response.headers.get("x-fsg-route-locale"), "de");
assert.equal(german.response.headers.get("x-fsg-locale-fallback"), "true");
assert.match(german.body, /FSG_ROUTE_LOCALE="de"/);
assert.match(german.body, /FSG_CONTENT_LANGUAGE="en"/);
assert.match(german.body, /fsg-language-switcher\.js/);

const arabic = await get("/ar/travel-tools/");
assert.equal(arabic.response.headers.get("x-fsg-route-locale"), "ar");
assert.equal(arabic.response.headers.get("x-fsg-locale-fallback"), "true");
assert.match(arabic.body, /FSG_ROUTE_LOCALE="ar"/);

for (const [path, code] of [["/es/travel-tools/", "es"], ["/vi/travel-tools/", "vi"]]) {
  const page = await get(path);
  assert.equal(page.response.headers.get("x-fsg-locale-fallback"), "false", path + " should use its existing localized asset.");
  assert.match(page.body, new RegExp('<html[^>]+lang="' + code + '"', "i"));
}

const homepage = await get("/");
for (const code of localeData.languages.map(item => item.code)) {
  assert.ok(homepage.body.includes('value="' + code + '"'), "Homepage language selector is missing " + code);
}
console.log("Step 5.4 preview smoke passed: 15 locales, explicit English fallbacks, existing ES/VI pages and shared language selector.");
