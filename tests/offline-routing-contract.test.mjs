"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const routing=require("../travel-safe/offline-routing.js");
function manifest(overrides={}){return{schema_version:1,id:"mx-cdmx-core",version:"2027.01",country_code:"MX",bounds:[-99.4,19.1,-98.9,19.7],graph_url:"https://flysmartglobal.pages.dev/travel-safe/routing/mx-cdmx.json",graph_bytes:2048,graph_sha256:"b".repeat(64),nodes_count:3,edges_count:2,profiles:["walk","drive","bike"],attributions:["© OpenStreetMap contributors"],updated_at:"2027-01-01T00:00:00Z",source_registry_version:"1",license_registry_version:"1",...overrides};}
test("accepts a bounded signed route graph manifest",()=>assert.equal(routing.validManifest(manifest()),true));
test("rejects invalid region bounds",()=>assert.equal(routing.validManifest(manifest({bounds:[10,20,-10,30]})),false));
test("rejects unsupported routing profiles",()=>assert.equal(routing.validManifest(manifest({profiles:["walk","teleport"]})),false));
test("rejects duplicate routing profiles",()=>assert.equal(routing.validManifest(manifest({profiles:["walk","walk"]})),false));
test("rejects non-same-origin graph downloads",()=>assert.equal(routing.validManifest(manifest({graph_url:"https://external.example/graph.json"})),false));
test("rejects graph archives above the safety limit",()=>assert.equal(routing.validManifest(manifest({graph_bytes:routing.maxGraphBytes+1})),false));
