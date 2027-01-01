"use strict";
(function(root){
  const DB="fsg-travel-safe-routing",VERSION=1,STORE="graphs",MAX_BYTES=128*1024*1024;
  const cache=new Map();let dbPromise;
  function open(){if(dbPromise)return dbPromise;dbPromise=new Promise((resolve,reject)=>{const r=root.indexedDB.open(DB,VERSION);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:"id"});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||new Error("Routing storage unavailable."));r.onblocked=()=>reject(new Error("Routing storage upgrade is blocked."));});return dbPromise;}
  function req(r){return new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||new Error("Routing storage request failed."));});}
  function done(tx){return new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error("Routing transaction failed."));tx.onabort=()=>reject(tx.error||new Error("Routing transaction aborted."));});}
  function validManifest(m){if(!m||m.schema_version!==1||!/^[a-z0-9][a-z0-9-]{1,79}$/.test(String(m.id||""))||!m.version||!/^[A-Z]{2}$/.test(String(m.country_code||""))||!Array.isArray(m.bounds)||m.bounds.length!==4||!m.bounds.every(Number.isFinite)||m.bounds[0]<-180||m.bounds[2]>180||m.bounds[1]<-90||m.bounds[3]>90||m.bounds[0]>=m.bounds[2]||m.bounds[1]>=m.bounds[3]||!Number.isInteger(m.graph_bytes)||m.graph_bytes<1||m.graph_bytes>MAX_BYTES||!/^[a-f0-9]{64}$/i.test(String(m.graph_sha256||""))||!Number.isInteger(m.nodes_count)||m.nodes_count<2||!Number.isInteger(m.edges_count)||m.edges_count<1||!Array.isArray(m.profiles)||!m.profiles.length||!m.profiles.every(p=>["walk","drive","bike"].includes(p))||new Set(m.profiles).size!==m.profiles.length||!Array.isArray(m.attributions)||!m.attributions.length||!m.updated_at||!m.source_registry_version||!m.license_registry_version)return false;try{const u=new URL(m.graph_url,(root.location&&root.location.href)||"https://flysmartglobal.pages.dev/");return u.protocol==="https:"&&u.origin===((root.location&&root.location.origin)||"https://flysmartglobal.pages.dev");}catch(_){return false;}}
  async function digest(bytes){if(!root.crypto||!root.crypto.subtle)throw new Error("Secure graph checksum verification unavailable.");const d=await root.crypto.subtle.digest("SHA-256",bytes);return Array.from(new Uint8Array(d),x=>x.toString(16).padStart(2,"0")).join("");}
  function validGraph(graph,m){if(!graph||!Array.isArray(graph.nodes)||!Array.isArray(graph.edges)||graph.nodes.length!==m.nodes_count||graph.edges.length!==m.edges_count)return false;const ids=new Set();for(const n of graph.nodes){if(!n||typeof n.id!=="string"||!n.id||ids.has(n.id)||!Number.isFinite(n.lat)||!Number.isFinite(n.lon)||Math.abs(n.lat)>90||Math.abs(n.lon)>180||n.lon<m.bounds[0]||n.lon>m.bounds[2]||n.lat<m.bounds[1]||n.lat>m.bounds[3])return false;ids.add(n.id);}for(const e of graph.edges){if(!e||!ids.has(e.from)||!ids.has(e.to)||e.from===e.to||!Number.isFinite(e.distance_m)||e.distance_m<=0||(e.oneway!==undefined&&typeof e.oneway!=="boolean"))return false;if(e.allowed_profiles!==undefined&&(!Array.isArray(e.allowed_profiles)||!e.allowed_profiles.every(p=>["walk","drive","bike"].includes(p))))return false;}return true;}
  async function install(manifest){if(!validManifest(manifest))throw new Error("Offline routing graph manifest is invalid.");if(!root.FSGTravelSafeOffline||!root.FSGTravelSafeOffline.verifyPublisherSignature)throw new Error("Trusted publisher verification unavailable.");await root.FSGTravelSafeOffline.verifyPublisherSignature(manifest);const u=new URL(manifest.graph_url,root.location.href);const response=await root.fetch(u.href,{credentials:"same-origin"});if(!response.ok)throw new Error("Routing graph download failed: HTTP "+response.status);const bytes=await response.arrayBuffer();if(bytes.byteLength!==manifest.graph_bytes||bytes.byteLength>MAX_BYTES)throw new Error("Routing graph byte count is invalid.");if((await digest(bytes)).toLowerCase()!==manifest.graph_sha256.toLowerCase())throw new Error("Routing graph SHA-256 verification failed.");let graph;try{graph=JSON.parse(new TextDecoder().decode(bytes));}catch(_){throw new Error("Routing graph JSON is malformed.");}if(!validGraph(graph,manifest))throw new Error("Routing graph nodes or edges failed validation.");const db=await open(),tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put({id:manifest.id,version:manifest.version,country_code:manifest.country_code,bounds:manifest.bounds,profiles:manifest.profiles,updated_at:manifest.updated_at,attributions:manifest.attributions,source_registry_version:manifest.source_registry_version,license_registry_version:manifest.license_registry_version,graph_blob:new Blob([bytes],{type:"application/json"})});await done(tx);cache.delete(manifest.id);return{id:manifest.id,version:manifest.version,nodes:graph.nodes.length,edges:graph.edges.length};}
  async function list(){const db=await open(),rows=await req(db.transaction(STORE,"readonly").objectStore(STORE).getAll());return rows.map(({graph_blob,...x})=>x);}
  async function remove(id){const db=await open(),tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).delete(id);await done(tx);cache.delete(id);return{removed:true,id};}
  function haversine(a,b){const r=Math.PI/180,lat1=a.lat*r,lat2=b.lat*r,dlat=(b.lat-a.lat)*r,dlon=(b.lon-a.lon)*r;const h=Math.sin(dlat/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(dlon/2)**2;return 6371000*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));}
  async function loadGraph(id){if(cache.has(id))return cache.get(id);const db=await open(),record=await req(db.transaction(STORE,"readonly").objectStore(STORE).get(id));if(!record)throw new Error("No offline route graph is installed for this region.");const graph=JSON.parse(await record.graph_blob.text());const nodes=new Map(graph.nodes.map(n=>[n.id,n])),adj=new Map(graph.nodes.map(n=>[n.id,[]]));for(const e of graph.edges){const allowed=e.allowed_profiles||["walk","drive","bike"];adj.get(e.from).push({to:e.to,distance_m:e.distance_m,profiles:allowed,geometry:e.geometry||null});if(!e.oneway)adj.get(e.to).push({to:e.from,distance_m:e.distance_m,profiles:allowed,geometry:e.reverse_geometry||null});}const ready={record,nodes,adj};cache.set(id,ready);return ready;}
  class Heap{constructor(){this.a=[];}push(v){let i=this.a.length;this.a.push(v);while(i){const p=(i-1)>>1;if(this.a[p].score<=v.score)break;this.a[i]=this.a[p];i=p;}this.a[i]=v;}pop(){if(!this.a.length)return null;const root=this.a[0],last=this.a.pop();if(this.a.length){let i=0;while(true){let l=i*2+1,r=l+1,s=i;if(l<this.a.length&&this.a[l].score<this.a[s].score)s=l;if(r<this.a.length&&this.a[r].score<this.a[s].score)s=r;if(s===i)break;this.a[i]=this.a[s];i=s;}this.a[i]=last;}return root;}get length(){return this.a.length;}}
  function nearest(nodes,point){let best=null,distance=Infinity;for(const n of nodes.values()){const d=haversine({lat:point.latitude,lon:point.longitude},{lat:n.lat,lon:n.lon});if(d<distance){best=n;distance=d;}}if(!best||distance>5000)throw new Error("No routable road/path node is within 5 km of an endpoint.");return best;}
  function calculateRoute(g,from,to,mode){
    const start=nearest(g.nodes,from),goal=nearest(g.nodes,to),openSet=new Heap(),came=new Map(),gScore=new Map([[start.id,0]]),closed=new Set();
    openSet.push({id:start.id,score:haversine(start,goal)});
    let found=false;
    while(openSet.length){
      const current=openSet.pop();
      if(closed.has(current.id))continue;
      if(current.id===goal.id){found=true;break;}
      closed.add(current.id);
      for(const edge of g.adj.get(current.id)||[]){
        if(!edge.profiles.includes(mode)||closed.has(edge.to))continue;
        const tentative=(gScore.get(current.id)||0)+edge.distance_m;
        if(tentative<(gScore.get(edge.to)??Infinity)){
          came.set(edge.to,{from:current.id,edge});
          gScore.set(edge.to,tentative);
          const n=g.nodes.get(edge.to);
          openSet.push({id:edge.to,score:tentative+haversine(n,goal)});
        }
      }
    }
    if(!found)throw new Error("No offline "+mode+" route connects these points in the installed graph.");
    const ids=[goal.id];let cursor=goal.id;
    while(cursor!==start.id){const step=came.get(cursor);if(!step)throw new Error("Offline route reconstruction failed.");cursor=step.from;ids.push(cursor);}
    ids.reverse();
    const coords=ids.map(nodeId=>{const n=g.nodes.get(nodeId);return[n.lon,n.lat];});
    const distance=gScore.get(goal.id)||0,speeds={walk:1.35,drive:11.1,bike:4.2};
    return{profile:mode,distance_m:Math.round(distance),duration_seconds:Math.round(distance/speeds[mode]),geometry:{type:"LineString",coordinates:coords},snapped_from:{latitude:start.lat,longitude:start.lon},snapped_to:{latitude:goal.lat,longitude:goal.lon},graph_version:g.record.version,offline:true,traffic:"not_available"};
  }
  async function route(id,from,to,profile){
    const mode=profile||"walk";
    if(!["walk","drive","bike"].includes(mode))throw new Error("Unsupported offline route profile.");
    const g=await loadGraph(id);
    if(!g.record.profiles.includes(mode))throw new Error("This region has no offline "+mode+" routing data.");
    return calculateRoute(g,from,to,mode);
  }
  root.FSGTravelSafeRouting={validManifest,install,list,remove,route,calculateRoute,maxGraphBytes:MAX_BYTES};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.FSGTravelSafeRouting;
})(typeof window!=="undefined"?window:globalThis);
