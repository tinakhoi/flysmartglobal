#!/usr/bin/env node
/**
 * Dependency-free Cloudflare Pages build gate.
 *
 * FLYSMARTGLOBAL is served as a static root site with Pages advanced-mode
 * routing in _worker.js. There is no bundler or package-install step; this
 * script validates the deployable entry points and leaves the repository
 * root as the Pages output directory.
 */
import { existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const requiredFiles = [
  "index.html",
  "_worker.js",
  "_routes.json",
  "fsg-i18n.js",
  "fsg-language-switcher.js",
  "universal-website-language-bridge.js",
];

const missing = requiredFiles.filter((relativePath) => {
  const absolutePath = join(root, relativePath);
  return !existsSync(absolutePath) || !statSync(absolutePath).isFile();
});

if (missing.length) {
  console.error("Cloudflare Pages build failed; required deploy files are missing:");
  for (const file of missing) console.error(` - ${file}`);
  process.exit(1);
}

console.log("FLYSMARTGLOBAL static Pages build validation passed.");
console.log(`Validated ${requiredFiles.length} required entry files; output directory remains the repository root.`);
