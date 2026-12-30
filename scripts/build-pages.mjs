#!/usr/bin/env node
/**
 * Cloudflare Pages build entrypoint.
 *
 * The site is intentionally deployed from the repository root: it is a
 * dependency-free static site with a Pages advanced-mode Worker. Cloudflare's
 * project build settings invoke this file, so keep the command deterministic
 * and do not introduce a second generated output tree or package install.
 */
import { access, readFile } from "node:fs/promises";
import { constants } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const requiredFiles = ["index.html", "_worker.js", "_routes.json"];

for (const relativePath of requiredFiles) {
  const filePath = resolve(root, relativePath);
  try {
    await access(filePath, constants.R_OK);
  } catch {
    console.error(`Cloudflare Pages build is missing required root asset: ${relativePath}`);
    process.exitCode = 1;
  }
}

if (process.exitCode) process.exit(process.exitCode);

const routes = JSON.parse(await readFile(resolve(root, "_routes.json"), "utf8"));
if (routes.version !== 1 || !Array.isArray(routes.include) || !routes.include.includes("/*")) {
  throw new Error("Cloudflare Pages _routes.json must include all routes for the advanced Worker.");
}

console.log("Cloudflare Pages root build verified: static assets and advanced Worker are ready.");
console.log("No compilation step is required; deploy the repository root as the Pages output directory.");
