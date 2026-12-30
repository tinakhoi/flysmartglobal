import { cp, mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "dist");

// Keep Cloudflare Pages Functions at the repository root. Only static site
// content is copied into the configured Pages output directory.
const excluded = new Set([
  ".git",
  ".github",
  "android",
  "coverage",
  "dist",
  "docs",
  "functions",
  "node_modules",
  "netlify",
  "scripts",
  "tests",
  "worker",
]);

const entries = await readdir(root, { withFileTypes: true });
const indexPath = path.join(root, "index.html");

if (!(await stat(indexPath).catch(() => null))?.isFile()) {
  throw new Error("Build aborted: root index.html is missing.");
}


const requiredFunctions = [
  path.join(root, "functions", "[[path]].js"),
  path.join(root, "functions", "api", "[[path]].js"),
];
for (const file of requiredFunctions) {
  if (!(await stat(file).catch(() => null))?.isFile()) {
    throw new Error(`Build aborted: required Pages Function is missing: ${path.relative(root, file)}`);
  }
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const entry of entries) {
  if (excluded.has(entry.name)) continue;

  const source = path.join(root, entry.name);
  const destination = path.join(output, entry.name);

  await cp(source, destination, {
    recursive: true,
    force: true,
    errorOnExist: false,
  });
}

const builtIndex = path.join(output, "index.html");
if (!(await stat(builtIndex).catch(() => null))?.isFile()) {
  throw new Error("Build failed: dist/index.html was not generated.");
}

console.log(`Cloudflare Pages static output ready: ${output}`);
console.log("Pages Functions remain in the repository-root functions/ directory.");
