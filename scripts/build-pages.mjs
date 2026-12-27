import { cp, mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.resolve(process.env.FSG_PAGES_OUTPUT_DIR || path.join(root, "dist"));
if (output === root || output.startsWith(root + path.sep) && output === path.join(root, "functions")) {
  throw new Error("Refusing to use the repository root or Functions directory as Pages static output.");
}

const excludedDirectories = new Set([
  ".git", ".github", ".wrangler", "node_modules", "dist",
  "functions", "worker", "tests", "scripts", "docs"
]);
const excludedFiles = new Set([
  "wrangler.toml", "wrangler.staging.toml", "package.json",
  "package-lock.json", "README.md", "CONTRIBUTING.md"
]);

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
const entries = await readdir(root, { withFileTypes: true });
for (const entry of entries) {
  if (entry.isDirectory() && excludedDirectories.has(entry.name)) continue;
  if (entry.isFile() && excludedFiles.has(entry.name)) continue;
  if (entry.isFile() && /^wrangler.*\.toml$/i.test(entry.name)) continue;
  await cp(path.join(root, entry.name), path.join(output, entry.name), {
    recursive: true,
    force: true,
    dereference: true
  });
}

for (const required of ["index.html", "fsg-language-switcher.js", "visa-immigration/index.html"]) {
  const target = path.join(output, required);
  try {
    await (await import("node:fs/promises")).access(target);
  } catch {
    throw new Error("Pages static output is missing required asset: " + required);
  }
}
console.log("Built Pages static assets into " + output + "; Functions remain outside the static output.");
