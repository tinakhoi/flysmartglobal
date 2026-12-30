#!/usr/bin/env node
/**
 * Build Cloudflare Pages static assets for the root Pages Functions middleware.
 * The /functions directory is compiled by Pages separately and is never copied
 * into the public dist directory.
 */
import { access, cp, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const output = resolve(root, "dist");
const excluded = new Set([
  ".git", ".github", "_routes.json", "_worker.js", "android", "docs", "functions", "netlify",
  "node_modules", "dist", "scripts", "tests", "worker"
]);
const requiredFiles = ["index.html"];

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

for (const relativePath of requiredFiles) {
  await access(resolve(output, relativePath), constants.R_OK);
}
await writeFile(resolve(output, "_routes.json"),
  JSON.stringify({ version: 1, include: ["/api", "/api/*"], exclude: [] }, null, 2) + "\\n");

for (const forbidden of ["functions", "_worker.js"]) {
  try {
    await access(resolve(output, forbidden), constants.R_OK);
    throw new Error(`Server-side Pages artifact must not be copied into public dist: ${forbidden}`);
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
}
await access(resolve(root, "functions/_middleware.js"), constants.R_OK);

console.log(`Cloudflare Pages Functions static output built at ${output}.`);
console.log("Root functions/_middleware.js is compiled separately by Cloudflare Pages.");
