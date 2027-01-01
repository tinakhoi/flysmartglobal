"use strict";

(function () {
  const maps = window.FSGTravelSafeOfflineMaps;
  const places = window.FSGTravelSafeOffline;
  const panel = document.getElementById("fgGlobalSearchPanel");
  if (!maps || !places || !panel || !window.maplibregl || !window.pmtiles) return;

  const host = panel.querySelector(".fg-search-box");
  if (!host || document.getElementById("fsgOfflineMapWorkspace")) return;

  const workspace = document.createElement("section");
  workspace.id = "fsgOfflineMapWorkspace";
  workspace.setAttribute("aria-label", "Offline travel map");
  workspace.innerHTML = [
    '<div class="fsg-map-toolbar">',
    ' <button type="button" id="fsgOfflineMapToggle" aria-expanded="false">Offline map</button>',
    ' <select id="fsgOfflineMapRegion" aria-label="Installed offline map regions"><option value="">Choose downloaded map region</option></select>',
    ' <button type="button" id="fsgOfflineMapLocate">My location</button>',
    '</div>',
    '<div id="fsgOfflineMapBody" hidden>',
    ' <div class="fsg-map-search"><input id="fsgOfflineMapSearch" type="search" placeholder="Search saved places in this map" aria-label="Search saved places in this map"><button id="fsgOfflineMapSearchButton" type="button">Search</button></div>',
    ' <div id="fsgOfflineMapCanvas" role="region" aria-label="Offline map" tabindex="0"></div>',
    ' <p id="fsgOfflineMapStatus" role="status" aria-live="polite">Download a licensed region map while online to use it offline.</p>',
    ' <p class="fsg-map-routing-note">Offline directions are enabled only when a compatible routing graph is installed for this region. Live traffic and transit departures require Internet.</p>',
    '</div>'
  ].join("");
  host.insertBefore(workspace, host.firstChild);

  const toggle = workspace.querySelector("#fsgOfflineMapToggle");
  const body = workspace.querySelector("#fsgOfflineMapBody");
  const region = workspace.querySelector("#fsgOfflineMapRegion");
  const canvas = workspace.querySelector("#fsgOfflineMapCanvas");
  const status = workspace.querySelector("#fsgOfflineMapStatus");
  const searchInput = workspace.querySelector("#fsgOfflineMapSearch");
  let map = null;
  let activeRecord = null;
  let activeArchive = null;
  let protocol = null;
  let markerSourceReady = false;

  function say(message) { status.textContent = message; }

  async function refreshRegions() {
    const installed = await maps.list();
    region.replaceChildren(new Option("Choose downloaded map region", ""));
    installed.forEach(item => region.add(new Option(item.region_name + " · " + item.country_code, item.id)));
    if (!installed.length) say("No offline map regions are installed. Download a free region pack when one is published.");
    return installed;
  }

  function asGeoJSON(records) {
    return {
      type: "FeatureCollection",
      features: records.filter(item => Number.isFinite(Number(item.latitude)) && Number.isFinite(Number(item.longitude)))
        .map(item => ({
          type: "Feature",
          geometry: { type: "Point", coordinates: [Number(item.longitude), Number(item.latitude)] },
          properties: { id: item.id, name: item.name || "Place", category: item.category || "", address: item.address || "" }
        }))
    };
  }

  async function refreshMarkers() {
    if (!map || !activeRecord || !map.isStyleLoaded()) return;
    const bounds = map.getBounds();
    const placesInView = await places.browse({
      bounds: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()],
      limit: 5000
    });
    const data = asGeoJSON(placesInView);
    if (map.getSource("fsg-offline-places")) map.getSource("fsg-offline-places").setData(data);
    else {
      map.addSource("fsg-offline-places", { type: "geojson", data });
      map.addLayer({
        id: "fsg-offline-place-points",
        type: "circle",
        source: "fsg-offline-places",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 3, 12, 6, 16, 9],
          "circle-color": "#087f8c",
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 1.5
        }
      });
    }
    markerSourceReady = true;
  }

  async function showRegion(id) {
    if (!id) return;
    say("Opening downloaded map region…");
    try {
      const opened = await maps.openArchive(id);
      if (!protocol) {
        protocol = new window.pmtiles.Protocol();
        window.maplibregl.addProtocol("pmtiles", protocol.tile);
      }
      protocol.add(opened.archive);
      const style = JSON.parse(JSON.stringify(opened.record.style));
      const key = opened.archive.source.getKey();
      Object.values(style.sources).forEach(source => {
        if (source && source.url === "pmtiles://__FSG_LOCAL_ARCHIVE__") {
          source.url = "pmtiles://" + key;
        }
      });
      if (map) { map.remove(); map = null; }
      activeRecord = opened.record;
      activeArchive = opened.archive;
      map = new window.maplibregl.Map({
        container: canvas,
        style,
        center: [opened.header.centerLon, opened.header.centerLat],
        zoom: Math.max(opened.header.minZoom, Math.min(opened.header.maxZoom, opened.header.centerZoom || 11)),
        attributionControl: true,
        cooperativeGestures: true
      });
      map.addControl(new window.maplibregl.NavigationControl(), "top-right");
      map.once("load", async () => {
        await refreshMarkers();
        say(opened.record.region_name + " map ready offline · " + (opened.record.archive_bytes / 1048576).toFixed(1) + " MB");
      });
      map.on("moveend", () => { refreshMarkers().catch(error => say(error.message)); });
      map.on("click", "fsg-offline-place-points", event => {
        const feature = event.features && event.features[0];
        if (!feature) return;
        const node = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = feature.properties.name;
        node.appendChild(title);
        if (feature.properties.address) {
          const address = document.createElement("p");
          address.textContent = feature.properties.address;
          node.appendChild(address);
        }
        new window.maplibregl.Popup().setLngLat(event.lngLat).setDOMContent(node).addTo(map);
      });
      map.on("mouseenter", "fsg-offline-place-points", () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", "fsg-offline-place-points", () => { map.getCanvas().style.cursor = ""; });
    } catch (error) {
      say(error && error.message ? error.message : "Could not open this offline map region.");
    }
  }

  toggle.addEventListener("click", async () => {
    const open = body.hidden;
    body.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (open) await refreshRegions();
  });
  region.addEventListener("change", () => showRegion(region.value));
  workspace.querySelector("#fsgOfflineMapLocate").addEventListener("click", () => {
    if (!map) return say("Choose an installed map region first.");
    if (!navigator.geolocation) return say("GPS is not available in this browser.");
    navigator.geolocation.getCurrentPosition(position => {
      map.flyTo({ center: [position.coords.longitude, position.coords.latitude], zoom: Math.max(map.getZoom(), 14) });
      say("Showing your device location. GPS can work without mobile data when the device has a location fix.");
    }, error => say(error.message || "Could not get your device location."), { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  });
  workspace.querySelector("#fsgOfflineMapSearchButton").addEventListener("click", async () => {
    if (!map) return say("Choose an installed map region first.");
    const query = searchInput.value.trim();
    if (!query) return say("Enter a place name or category to search.");
    try {
      const found = await places.search(query, { limit: 100 });
      if (!found.length) return say("No matching places in the installed offline data for this region.");
      const data = asGeoJSON(found);
      map.getSource("fsg-offline-places")?.setData(data);
      const first = found[0];
      map.flyTo({ center: [Number(first.longitude), Number(first.latitude)], zoom: 15 });
      say(found.length + " saved place(s) found offline.");
    } catch (error) { say(error.message || "Offline place search failed."); }
  });

  refreshRegions().catch(error => say(error.message || "Could not read installed map regions."));
})();
