import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const requiredFiles = ["index.html", "_worker.js", "_routes.json"];

for (const file of requiredFiles) {
  await access(resolve(root, file));
}

const routes = JSON.parse(await readFile(resolve(root, "_routes.json"), "utf8"));
if (routes.version !== 1 || !Array.isArray(routes.include) || !Array.isArray(routes.exclude)) {
  throw new Error("_routes.json must define Pages routes version 1 with include/exclude arrays.");
}

const worker = await readFile(resolve(root, "_worker.js"), "utf8");
if (!worker.includes("export default") || !worker.includes("async fetch(request, env)")) {
  throw new Error("_worker.js does not contain the expected Pages advanced Worker entry point.");
}

console.log("FLYSMARTGLOBAL Pages validation passed.");
console.log("Static output directory: repository root (.)");
console.log("Advanced Worker: _worker.js");
