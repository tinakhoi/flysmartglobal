import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const root = new URL("../", import.meta.url);
const rootPath = new URL("../", import.meta.url).pathname;

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === ".git" || entry.name === "node_modules" || entry.name === "dist") continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else files.push(path);
  }
  return files;
}

const allFiles = await walk(rootPath);
const htmlPages = allFiles.filter((path) => path.endsWith(".html"));
const knownFiles = new Set(allFiles.map((path) => relative(rootPath, path).replaceAll("\\", "/")));

function localAssetPath(raw, pagePath) {
  if (!raw || /^(?:https?:)?\/\//i.test(raw) || /^(?:data:|mailto:|tel:|#|javascript:)/i.test(raw)) return null;
  const clean = raw.split(/[?#]/, 1)[0];
  if (!clean) return null;
  if (clean.startsWith("/")) return clean.slice(1);
  return join(relative(rootPath, pagePath).split("/").slice(0, -1).join("/"), clean).replace(/^\.\//, "").replaceAll("\\", "/");
}

test("every HTML page local script and stylesheet reference resolves to a repository asset", async () => {
  const failures = [];
  for (const pagePath of htmlPages) {
    const html = await readFile(pagePath, "utf8");
    const refs = [
      ...[...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)].map((match) => ({ kind: "script", value: match[1] })),
      ...[...html.matchAll(/<link\b[^>]*\bhref=["']([^"']+)["']/gi)].map((match) => ({ kind: "link", value: match[1] }))
    ];
    for (const ref of refs) {
      const asset = localAssetPath(ref.value, pagePath);
      if (asset && !knownFiles.has(asset)) failures.push(relative(rootPath, pagePath) + " -> " + ref.kind + " " + ref.value + " (missing " + asset + ")");
    }
  }
  assert.deepEqual(failures, [], "broken local HTML assets:\\n" + failures.join("\\n"));
});

test("the platform registry covers all primary product domains and declares shared Worker routing", async () => {
  const registry = JSON.parse(await readFile(new URL("../config/platform-module-registry.json", import.meta.url), "utf8"));
  assert.ok(registry.modules.length >= 12);
  const allFrontend = new Set(registry.modules.flatMap((module) => module.frontend));
  for (const required of ["index.html", "flight-search.js", "destination-discovery.js", "my-trips.js", "safe-trip.js", "visa-immigration.js", "fsg-language-switcher.js", "universal-website-language-bridge.js", "admin/dashboard.js", "wallet-budget.js"]) {
    assert.ok(allFrontend.has(required), "missing frontend frame registration: " + required);
  }
  assert.ok(registry.sharedFoundation.api.includes("worker/src/index.js"));
  assert.match(registry.sharedFoundation.database, /D1/i);
});

test("the primary frontend shell and all module pages exist", async () => {
  const requiredPages = ["index.html", "admin/index.html", "ai-translator/index.html", "visa-immigration/index.html", "travel-safety/index.html", "website-translation/index.html"];
  for (const page of requiredPages) assert.ok(knownFiles.has(page), "missing page: " + page);
  for (const page of htmlPages) {
    const html = await readFile(page, "utf8");
    assert.match(html, /<html\b/i, "HTML document root missing: " + relative(rootPath, page));
    assert.match(html, /<body\b/i, "body element missing: " + relative(rootPath, page));
  }
});


test("the frontend page inventory lists every HTML document in every locale", async () => {
  const inventory = await readFile(new URL("../docs/FRONTEND_PAGE_ASSET_INVENTORY.md", import.meta.url), "utf8");
  assert.ok(inventory.includes("**" + htmlPages.length + " HTML documents**"), "page inventory count is stale");
  for (const pagePath of htmlPages) {
    const page = relative(rootPath, pagePath).replaceAll("\\", "/");
    assert.ok(inventory.includes("- `" + page + "`"), "page inventory is missing " + page);
  }
});
