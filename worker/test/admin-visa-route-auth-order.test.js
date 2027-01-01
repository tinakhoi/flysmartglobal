import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");

test("admin visa application routes initialize the session before using user", () => {
  const sessionDeclaration = source.indexOf("let user=null;");
  const adminRoute = source.indexOf('if(path==="/api/admin/visa/application-offices"&&method==="GET")');
  const laterAuthGate = source.indexOf("if(!adminVisaPath)user=await currentUser(request,env);");
  assert.ok(sessionDeclaration >= 0, "lazy session variable must exist");
  assert.ok(adminRoute > sessionDeclaration, "session variable must be initialized before admin visa handlers");
  assert.ok(laterAuthGate > adminRoute, "other authenticated routes must still resolve their session");
  assert.ok(!source.includes("const user=await currentUser(request,env);\n  // Explicit opt-in"), "the old shadowing declaration must not return");
});
