import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, access, readFile, rm } from "node:fs/promises";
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
    for (const file of ["index.html","fsg-language-switcher.js","visa-immigration/index.html","locales/manifest.json","sitemap.xml","_routes.json"]) {
      await access(path.join(output,file));
    }
    const routes = JSON.parse(await readFile(path.join(output,"_routes.json"),"utf8"));
    assert.equal(routes.version,1);
    assert.ok(routes.include.includes("/api/*"),"API bridge must be included in Pages Functions invocation routes");
    for (const locale of ["en","es","vi","de","fr","it","pt","ja","ko","zh-cn","zh-tw","th","id","ar","ru"]) {
      assert.ok(routes.include.includes("/"+locale+"/*"),"Locale middleware route must be included: "+locale);
      await access(path.join(root,"functions",locale,"[[path]].js"));
    }
    assert.deepEqual(routes.exclude,[]);
    for (const folder of ["functions","worker","tests","scripts",".github"]) {
      await assert.rejects(access(path.join(output,folder)));
    }
    await access(path.join(root,"functions/api/[[path]].js"));
  } finally {
    await rm(output,{recursive:true,force:true});
  }
});
