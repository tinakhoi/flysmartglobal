import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, access, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("Pages build copies static site into a separate output and excludes Functions/backend", async () => {
  const output = await mkdtemp(path.join(tmpdir(), "fsg-pages-output-"));
  try {
    const run = spawnSync(process.execPath, ["scripts/build-pages.mjs"], {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, FSG_PAGES_OUTPUT_DIR: output }
    });
    assert.equal(run.status, 0, run.stderr || run.stdout);
    for (const file of ["index.html","fsg-language-switcher.js","visa-immigration/index.html","locales/manifest.json","sitemap.xml"]) {
      await access(path.join(output,file));
    }
    for (const folder of ["functions","worker","tests","scripts",".github"]) {
      await assert.rejects(access(path.join(output,folder)));
    }
    await access(path.join(root,"functions/api/[[path]].js"));
  } finally {
    await rm(output,{recursive:true,force:true});
  }
});
