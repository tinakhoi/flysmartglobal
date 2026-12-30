#!/usr/bin/env node
/**
 * Build the static Pages asset directory expected by the Cloudflare project.
 * The repository is a dependency-free static site with a Pages advanced-mode
 * Worker. Keep web assets and route directories intact while excluding source,
 * CI, mobile, and Pages Functions directories from the public asset bundle.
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
const requiredFiles = ["index.html", "_worker.js", "_routes.json"];

for (const relativePath of requiredFiles) {
  try {
    await access(resolve(root, relativePath), constants.R_OK);
  } catch {
    throw new Error(`Cloudflare Pages build is missing required root asset: ${relativePath}`);
  }
}

const routes = JSON.parse(await readFile(resolve(root, "_routes.json"), "utf8"));
if (routes.version !== 1 || !Array.isArray(routes.include) || !routes.include.includes("/*")) {
  throw new Error("Cloudflare Pages _routes.json must include all routes for the advanced Worker.");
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

for (const relativePath of requiredFiles) {
  await access(resolve(output, relativePath), constants.R_OK);
}

console.log(`Cloudflare Pages build complete: static assets copied to ${output}.`);
console.log("Advanced Worker and route manifest are included in dist; Pages Functions remain separately uploaded.");
