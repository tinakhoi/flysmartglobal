/* Leaflet map for published FLYSMARTGLOBAL marketplace listings.
 * OpenStreetMap standard tiles are for low-volume development only; confirm tile policy or use a commercial tile provider before scaling.
 */
(function(){
"use strict";
const el=document.getElementById("fsg-marketplace-map");
if(!el||!window.L)return;
let map=null,markers=null;
window.FSGMarketplaceMap=function(items){
 const section=el.closest(".fsg-section");
 const located=(items||[]).filter(x=>Number.isFinite(Number(x.latitude))&&Number.isFinite(Number(x.longitude)));
 if(!located.length){el.hidden=true;if(section)section.hidden=true;return;}
 el.hidden=false;if(section)section.hidden=false;
 if(!map){
  map=L.map(el,{scrollWheelZoom:false});
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"&copy; OpenStreetMap contributors"}).addTo(map);
  markers=L.featureGroup().addTo(map);
 }
 markers.clearLayers();
 located.forEach(x=>{
  const marker=L.marker([Number(x.latitude),Number(x.longitude)]);
  const title=String(x.display_name||"").replace(/[&<>"']/g,"");
  const address=[x.address_line,x.locality,x.region,x.country_code].filter(Boolean).join(", ").replace(/[&<>"']/g,"");
  marker.bindPopup("<strong>"+title+"</strong>"+(address?"<br>"+address:""));
  markers.addLayer(marker);
 });
 if(located.length===1)map.setView([Number(located[0].latitude),Number(located[0].longitude)],14);
 else map.fitBounds(markers.getBounds().pad(0.15),{maxZoom:14});
 setTimeout(()=>map.invalidateSize(),50);
};
})();