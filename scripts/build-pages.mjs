#!/usr/bin/env node
/**
 * Build the FLYSMARTGLOBAL static asset bundle for Cloudflare Pages.
 *
 * Optional explicit build for a Cloudflare Pages output directory of ./dist.
 * The repository uses Advanced Mode: _worker.js is the single request router,
 * and this build copies it with _routes.json into the published asset root.
 * Pages Functions are intentionally not part of this runtime.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const output = join(root, "dist");
const excluded = new Set([
  ".git",
  ".github",
  ".wrangler",
  "android",
  "dist",
  "docs",
  "functions",
  "netlify",
  "node_modules",
  "scripts",
  "tests",
]);

const requiredFiles = [
  "index.html",
  "_worker.js",
  "_routes.json",
  "fsg-i18n.js",
  "fsg-language-switcher.js",
  "fsg-global-dom-localizer.js",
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

rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });

for (const entry of readdirSync(root, { withFileTypes: true })) {
  if (excluded.has(entry.name)) continue;
  cpSync(join(root, entry.name), join(output, entry.name), { recursive: true });
}

const missingFromOutput = requiredFiles.filter((relativePath) => {
  const absolutePath = join(output, relativePath);
  return !existsSync(absolutePath) || !statSync(absolutePath).isFile();
});

if (missingFromOutput.length) {
  console.error("Cloudflare Pages build failed; required output files are missing:");
  for (const file of missingFromOutput) console.error(` - dist/${file}`);
  process.exit(1);
}

console.log("FLYSMARTGLOBAL Cloudflare Pages asset build passed.");
console.log(`Copied deployable site assets into dist; validated ${requiredFiles.length} required entry files.`);
