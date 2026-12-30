import { access, cp, mkdir, readFile, readdir, rm } from "node:fs/promises";
import { join, resolve } from "node:path";

const root = process.cwd();
const output = resolve(root, "dist");
const requiredFiles = ["index.html", "_worker.js", "_routes.json"];

for (const file of requiredFiles) {
  await access(resolve(root, file));
}

const routes = JSON.parse(await readFile(resolve(root, "_routes.json"), "utf8"));
if (routes.version !== 1 || !Array.isArray(routes.include) || !Array.isArray(routes.exclude)) {
  throw new Error("_routes.json must define Pages routes version 1 with include/exclude arrays.");
}

const worker = await readFile(resolve(root, "_worker.js"), "utf8");
if (!worker.includes("export default") || !worker.includes("async fetch(request, env)")) {
  throw new Error("_worker.js does not contain the expected Pages advanced Worker entry point.");
}

// Cloudflare Pages is configured to publish "dist". Build that directory from
// the repository's existing static root while keeping Functions source at the
// repository root, where Pages discovers it independently.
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
console.log("Advanced Worker: dist/_worker.js");
console.log("Pages Functions source remains at repository-root /functions.");
