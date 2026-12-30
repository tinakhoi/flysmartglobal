#!/usr/bin/env node
/**
 * Build the static Pages asset directory expected by the Cloudflare project.
 * The repository is a dependency-free static site using standard Cloudflare
 * Pages Functions. Keep the Functions directory at the repository root (not
 * inside dist); dist contains only public static assets.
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

// The standard Pages Functions router is discovered from the repository root.
// Never copy server-side handlers into the public static asset directory.
await rm(resolve(output, "_worker.js"), { force: true });
const locales = ["en","vi","de","fr","es","zh-cn","zh-tw","ja","ko","it","pt","ru","ar","th","id"];
const include = ["/api", "/api/*", ...locales.flatMap(locale => ["/" + locale, "/" + locale + "/*"])];
await writeFile(resolve(output, "_routes.json"), JSON.stringify({ version: 1, include, exclude: [] }, null, 2) + "\n");

for (const relativePath of requiredFiles) {
  await access(resolve(output, relativePath), constants.R_OK);
}
try {
  await access(resolve(output, "functions"), constants.R_OK);
  throw new Error("Server-side Pages Functions must not be copied into the public static asset directory.");
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}

await access(resolve(root, "functions/api/[[path]].js"), constants.R_OK);
await access(resolve(root, "functions/api/chat.js"), constants.R_OK);
await access(resolve(root, "functions/_middleware.js"), constants.R_OK);
console.log(`Cloudflare Pages static assets copied to ${output}; standard Functions remain at repository root.`);
console.log("API routing is owned by functions/api/[[path]].js; locale routing is handled by root middleware.");
