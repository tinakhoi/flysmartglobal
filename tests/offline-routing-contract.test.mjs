"use strict";
import test from "node:test";
import assert from "node:assert/strict";
import routing from "../travel-safe/offline-routing.js";
import { readFileSync } from "node:fs";
function manifest(overrides={}){return{schema_version:1,id:"mx-cdmx-core",version:"2027.01",country_code:"MX",bounds:[-99.4,19.1,-98.9,19.7],graph_url:"https://flysmartglobal.pages.dev/travel-safe/routing/mx-cdmx.json",graph_bytes:2048,graph_sha256:"b".repeat(64),nodes_count:3,edges_count:2,profiles:["walk","drive","bike"],attributions:["© OpenStreetMap contributors"],updated_at:"2027-01-01T00:00:00Z",source_registry_version:"1",license_registry_version:"1",...overrides};}
test("accepts a bounded signed route graph manifest",()=>assert.equal(routing.validManifest(manifest()),true));
test("rejects invalid region bounds",()=>assert.equal(routing.validManifest(manifest({bounds:[10,20,-10,30]})),false));
test("rejects unsupported routing profiles",()=>assert.equal(routing.validManifest(manifest({profiles:["walk","teleport"]})),false));
test("rejects duplicate routing profiles",()=>assert.equal(routing.validManifest(manifest({profiles:["walk","walk"]})),false));
test("rejects non-same-origin graph downloads",()=>assert.equal(routing.validManifest(manifest({graph_url:"https://external.example/graph.json"})),false));
test("rejects same-origin route URLs containing embedded credentials",()=>assert.equal(routing.validManifest(manifest({graph_url:"https://user:pass@flysmartglobal.pages.dev/travel-safe/routing/mx-cdmx.json"})),false));
test("rejects graph archives above the safety limit",()=>assert.equal(routing.validManifest(manifest({graph_bytes:routing.maxGraphBytes+1})),false));

function indexedGraph(oneway = false, profiles = ["walk", "drive", "bike"]) {
  const a={id:"a",lat:19.4,lon:-99.2},b={id:"b",lat:19.4,lon:-99.19},d={id:"c",lat:19.41,lon:-99.19};
  const nodes=new Map([[a.id,a],[b.id,b],[d.id,d]]);
  const adj=new Map([[a.id,[{to:"b",distance_m:1000,profiles,geometry:null}]],[b.id,oneway?[]:[{to:"a",distance_m:1000,profiles,geometry:null}]],["c",[]]]);
  adj.get("b").push({to:"c",distance_m:1200,profiles,geometry:null});
  if(!oneway)adj.get("c").push({to:"b",distance_m:1200,profiles,geometry:null});
  return {nodes,adj,record:{version:"test-1",profiles:["walk","drive","bike"]}};
}
test("A-star returns an offline route with geometry and distance",()=>{
  const g=indexedGraph();
  const result=routing.calculateRoute(g,{latitude:19.4,longitude:-99.2},{latitude:19.41,longitude:-99.19},"walk");
  assert.equal(result.offline,true);
  assert.equal(result.distance_m,2200);
  assert.equal(result.geometry.coordinates.length,3);
});
test("A-star honors one-way graph edges",()=>{
  const g=indexedGraph(true);
  assert.throws(()=>routing.calculateRoute(g,{latitude:19.41,longitude:-99.19},{latitude:19.4,longitude:-99.2},"walk"),/No offline walk route/);
});
test("A-star respects per-edge travel profiles",()=>{
  const g=indexedGraph(false,["walk"]);
  assert.throws(()=>routing.calculateRoute(g,{latitude:19.4,longitude:-99.2},{latitude:19.41,longitude:-99.19},"drive"),/No offline drive route/);
});

test("maps IndexedDB quota failures to an actionable message preserving the previous graph",()=>{const error=routing.storageError(Object.assign(new Error("disk full"),{name:"QuotaExceededError"}));assert.match(error.message,/storage quota is full/i);assert.match(error.message,/previously installed route graph has been preserved/i);});
test("does not mask non-quota routing storage errors",()=>{const original=new Error("checksum mismatch");assert.equal(routing.storageError(original),original);});


test("requires exact Content-Length before allocating a non-streaming route graph", () => {
  const source = readFileSync(new URL("../travel-safe/offline-routing.js", import.meta.url), "utf8");
  assert.match(source, /!Number\.isFinite\(declared\)\|\|declared!==manifest\.graph_bytes/);
  assert.match(source, /exact Content-Length when streaming is unavailable/);
});
