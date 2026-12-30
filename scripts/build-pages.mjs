#!/usr/bin/env node
/**
 * Build the static Pages asset directory expected by the Cloudflare project.
 * The repository is a dependency-free static site with a Pages advanced-mode
 * Worker. Keep web assets and locale directories intact while excluding source,
 * CI, mobile, and legacy Pages Functions metadata from the public asset bundle.
 */
import { access, cp, mkdir, readdir, readFile, rm } from "node:fs/promises";
import { constants } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const output = resolve(root, "dist");
const excluded = new Set([
  ".git", ".github", "android", "docs", "functions", "netlify",
  "node_modules", "dist", "scripts", "tests", "worker"
]);
const requiredFiles = ["index.html", "_worker.js"];

for (const relativePath of requiredFiles) {
  try {
    await access(resolve(root, relativePath), constants.R_OK);
  } catch {
    throw new Error(`Cloudflare Pages build is missing required root asset: ${relativePath}`);
  }
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const entry of await readdir(root, { withFileTypes: true })) {
  if (excluded.has(entry.name)) continue;
  await cp(resolve(root, entry.name), resolve(output, entry.name), {
    recursive: true,
    force: true,
    errorOnExist: false
  });
}

// _routes.json belongs to the legacy Pages Functions router. Advanced Mode
// uses _worker.js as the sole request router, so do not publish Functions route
// metadata alongside it.
await rm(resolve(output, "_routes.json"), { force: true });

for (const relativePath of requiredFiles) {
  await access(resolve(output, relativePath), constants.R_OK);
}
try {
  await access(resolve(output, "functions"), constants.R_OK);
  throw new Error("Legacy Pages Functions directory must not be present in the Advanced Mode output.");
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}

console.log(`Cloudflare Pages Advanced Mode build complete: static assets and _worker.js copied to ${output}.`);
console.log("Legacy _routes.json and Pages Functions routes are excluded; _worker.js owns request routing.");
