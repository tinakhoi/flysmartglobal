import { access, cp, mkdir, readFile, readdir, rm } from "node:fs/promises";
import { join, resolve } from "node:path";

const root = process.cwd();
const output = resolve(root, "dist");
const requiredFiles = ["index.html", "404.html", "_routes.json", "_worker.js"];

for (const file of requiredFiles) {
  await access(resolve(root, file));
}

const routes = JSON.parse(await readFile(resolve(root, "_routes.json"), "utf8"));
if (routes.version !== 1 || !Array.isArray(routes.include) || !Array.isArray(routes.exclude)) {
  throw new Error("_routes.json must define Pages routes version 1 with include/exclude arrays.");
}

// Advanced Mode router must be copied into the Pages build output. Pages ignores
// Functions when _worker.js is present; the Worker owns API, Gemini and locale routing.
const excluded = new Set([
  ".git", ".github", "android", "docs", "dist", "functions",
  "node_modules", "scripts", "tests", "worker", "wrangler.jsonc"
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
