import { access, cp, mkdir, readFile, readdir, rm } from "node:fs/promises";
import { join, resolve } from "node:path";

const root = process.cwd();
const output = resolve(root, "dist");
const requiredFiles = ["index.html", "_routes.json", "_worker.js"];

for (const file of requiredFiles) {
  await access(resolve(root, file));
}

const routes = JSON.parse(await readFile(resolve(root, "_routes.json"), "utf8"));
if (routes.version !== 1 || !Array.isArray(routes.include) || !Array.isArray(routes.exclude)) {
  throw new Error("_routes.json must define Pages routes version 1 with include/exclude arrays.");
}
const requiredRoutes = ["/api/*", ...["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"].map(locale => "/" + locale + "/*")];
if (routes.include.includes("/*") || !requiredRoutes.every(route => routes.include.includes(route))) {
  throw new Error("Cloudflare Pages routes must include the API and all locale prefixes without an overlapping global /* rule.");
}

// Pages Function sources remain at repository-root /functions/api/[[path]].js and /functions/[locale]/[[path]].js.
// It is compiled by Pages and must not be copied into the static asset bundle.
const excluded = new Set([
  ".git", ".github", "android", "docs", "dist", "functions",
  "node_modules", "scripts", "tests", "worker"
]);

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const entry of await readdir(root, { withFileTypes: true })) {
  if (excluded.has(entry.name)) continue;
  await cp(join(root, entry.name), join(output, entry.name), {
    recursive: true,
    force: true
  });
}

for (const file of requiredFiles) {
  await access(resolve(output, file));
}

console.log("FLYSMARTGLOBAL Pages build passed.");
console.log("Static output directory: dist/");
console.log("Pages routing: Advanced Worker _worker.js is included in dist/ and owns API, Gemini and locale routing.");
