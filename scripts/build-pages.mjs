import { access, cp, mkdir, readFile, readdir, rm } from "node:fs/promises";
import { join, resolve } from "node:path";

const root = process.cwd();
const output = resolve(root, "dist");
const requiredFiles = ["index.html", "404.html", "_routes.json"];

for (const file of requiredFiles) {
  await access(resolve(root, file));
}

const routes = JSON.parse(await readFile(resolve(root, "_routes.json"), "utf8"));
if (routes.version !== 1 || !Array.isArray(routes.include) || !Array.isArray(routes.exclude)) {
  throw new Error("_routes.json must define Pages routes version 1 with include/exclude arrays.");
}
if (routes.include.length !== 1 || routes.include[0] !== "/*") {
  throw new Error("Cloudflare Pages route manifest must use only /*; overlapping include rules prevent deployment.");
}

// Pages Function sources remain at repository-root /functions/_middleware.js and /functions/api/[[path]].js.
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
console.log("Pages routing: one locale middleware and one unified API catch-all route.");
