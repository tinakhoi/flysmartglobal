#!/usr/bin/env node
/**
 * Build Cloudflare Pages Advanced Mode output.
 * Route every request through the single _worker.js router; it delegates
 * ordinary static assets to env.ASSETS and owns API/locale handling itself.
 */
import { access, cp, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const output = resolve(root, "dist");
const excluded = new Set([
  ".git", ".github", "android", "docs", "functions", "netlify",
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

await cp(resolve(root, "_worker.js"), resolve(output, "_worker.js"));
await writeFile(resolve(output, "_routes.json"),
  JSON.stringify({ version: 1, include: ["/*"], exclude: [] }, null, 2) + "\n");

for (const relativePath of [...requiredFiles, "_worker.js", "_routes.json"]) {
  await access(resolve(output, relativePath), constants.R_OK);
}
try {
  await access(resolve(output, "functions"), constants.R_OK);
  throw new Error("Server-side Pages Functions must not be copied into the public static asset directory.");
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}

console.log(`Cloudflare Pages Advanced Mode output built at ${output}.`);
console.log("All request paths invoke the single _worker.js; static files use env.ASSETS.");
