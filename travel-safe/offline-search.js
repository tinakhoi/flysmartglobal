"use strict";

(function (root) {
  const DB_NAME = "fsg-travel-safe";
  const DB_VERSION = 1;
  const STORES = { places: "places", packs: "packs" };
  const CATEGORIES = [
    "locality",
    "restaurant",
    "halal",
    "vegetarian",
    "vegan",
    "cafe",
    "bakery",
    "food_market",
    "market",
    "farmers_market",
    "street_market",
    "night_market",
    "hotel",
    "hostel",
    "hospital",
    "clinic",
    "urgent_care",
    "pharmacy",
    "dentist",
    "police",
    "police_station",
    "fire_station",
    "ambulance_station",
    "rescue_station",
    "emergency_shelter",
    "emergency_services",
    "government",
    "immigration_office",
    "border_crossing",
    "embassy",
    "consulate",
    "airport",
    "taxi",
    "bus_station",
    "metro_station",
    "train_station",
    "ferry_terminal",
    "port",
    "public_transport",
    "car_rental",
    "bicycle_rental",
    "fuel",
    "ev_charging",
    "supermarket",
    "grocery",
    "convenience_store",
    "shopping_mall",
    "department_store",
    "laundry",
    "atm",
    "bank",
    "currency_exchange",
    "tourist_attraction",
    "visitor_center",
    "tourist_information",
    "public_toilet",
    "water_refill",
    "parking",
    "wifi",
    "library",
    "post_office",
    "taxi_stand",
    "taxi_service",
    "taxi_company",
    "ride_hailing_pickup",
    "cinema",
    "stadium",
    "park",
    "national_park",
    "playground",
    "sports_centre",
    "swimming_pool",
    "theatre",
    "museum",
    "art_gallery",
    "zoo",
    "aquarium",
    "amusement_park",
    "beach",
    "campground",
    "hiking_trail",
    "airport_terminal",
    "airport_shuttle",
    "bus_stop",
    "tram_station",
    "subway_station",
    "transit_hub",
    "railway_station",
    "ferry",
    "marina",
    "cruise_terminal",
    "beach_resort",
    "resort",
    "guest_house",
    "motel",
    "serviced_apartment",
    "vacation_rental",
    "luggage_storage",
    "left_luggage",
    "travel_agency",
    "ticket_office",
    "tourist_district",
    "landmark",
    "viewpoint",
    "scenic_spot",
    "historic_site",
    "religious_site",
    "temple",
    "church",
    "mosque",
    "shopping_street",
    "outlet_store",
    "souvenir_shop",
    "mobile_phone_shop",
    "sim_card_shop",
    "internet_cafe",
    "public_shower",
    "drinking_water",
    "locker",
    "bike_parking",
    "car_park",
    "rest_area",
    "picnic_site",
    "dog_park",
    "botanical_garden",
    "waterfall",
    "lake",
    "mountain",
    "island",
    "diving_site",
    "surf_spot",
    "ski_resort",
    "golf_course",
    "concert_venue",
    "event_venue",
    "nightlife",
    "bar",
    "pharmacy_24h",
    "medical_centre",
    "urgent_pharmacy"
  ];

  function normalize(value) {
    return String(value == null ? "" : value).normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }

  function distanceKm(aLat, aLon, bLat, bLon) {
    const rad = value => value * Math.PI / 180;
    const dLat = rad(bLat - aLat), dLon = rad(bLon - aLon);
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
    return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function validSourceUrl(value) {
    try {
      const url = new URL(String(value || ""));
      return url.protocol === "https:" && !!url.hostname && !url.username && !url.password;
    } catch (_) { return false; }
  }

  function validPlace(place) {
    return !!place && typeof place.id === "string" && place.id.length > 0 &&
      typeof place.name === "string" && place.name.trim().length > 0 &&
      CATEGORIES.includes(place.category) &&
      Number.isFinite(Number(place.latitude)) && Number.isFinite(Number(place.longitude)) &&
      Math.abs(Number(place.latitude)) <= 90 && Math.abs(Number(place.longitude)) <= 180 &&
      typeof place.source_id === "string" && validSourceUrl(place.source_url) &&
      typeof place.license_id === "string" &&
      ["verified", "source_reported", "unverified", "outdated", "conflicting"].includes(place.verification_status) &&
      (place.verification_status !== "verified" || (!!place.verified_at && !!place.verified_by && !!place.verification_method));
  }

  function decodeBase64(value) {
    if (typeof value !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
      throw new Error("Travel Pack signature is malformed.");
    }
    const binary = root.atob(value);
    return Uint8Array.from(binary, character => character.charCodeAt(0));
  }

  async function verifyManifestSignature(manifest) {
    const signature = manifest && manifest.signature;
    if (!signature || signature.algorithm !== "Ed25519" ||
        typeof signature.key_id !== "string" || !signature.key_id.trim() ||
        typeof signature.value !== "string") {
      throw new Error("Travel Pack has no valid Ed25519 publisher signature.");
    }
    const trustedKeys = root.FSG_TRAVEL_SAFE_TRUSTED_KEYS || {};
    const encodedKey = trustedKeys[signature.key_id];
    if (typeof encodedKey !== "string") {
      throw new Error("Travel Pack publisher key is not trusted: " + signature.key_id);
    }
    if (!root.crypto || !root.crypto.subtle || !root.TextEncoder) {
      throw new Error("Cryptographic Travel Pack verification is unavailable in this browser.");
    }
    const unsignedManifest = { ...manifest };
    delete unsignedManifest.signature;
    let publicKey;
    try {
      publicKey = await root.crypto.subtle.importKey(
        "raw", decodeBase64(encodedKey), { name: "Ed25519" }, false, ["verify"]
      );
      const valid = await root.crypto.subtle.verify(
        { name: "Ed25519" }, publicKey, decodeBase64(signature.value),
        new root.TextEncoder().encode(JSON.stringify(unsignedManifest))
      );
      if (!valid) throw new Error("Travel Pack publisher signature verification failed.");
    } catch (error) {
      if (error && /signature verification failed|not trusted/.test(error.message)) throw error;
      throw new Error("Travel Pack publisher signature could not be verified.");
    }
    return { key_id: signature.key_id, algorithm: "Ed25519" };
  }

  async function verifyPlacesChecksum(pack) {
    const expected = String(pack.manifest.places_sha256 || "").toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(expected)) throw new Error("Travel Pack is missing a valid SHA-256 places checksum.");
    if (!root.crypto || !root.crypto.subtle || !root.TextEncoder) throw new Error("Secure checksum verification is unavailable in this browser.");
    const bytes = new root.TextEncoder().encode(JSON.stringify(pack.places));
    const digest = await root.crypto.subtle.digest("SHA-256", bytes);
    const actual = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
    if (actual !== expected) throw new Error("Travel Pack checksum mismatch. The package was not installed.");
    return actual;
  }

  function requestResult(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("IndexedDB request failed"));
    });
  }

  function transactionDone(transaction) {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error("IndexedDB transaction failed"));
      transaction.onabort = () => reject(transaction.error || new Error("IndexedDB transaction aborted"));
    });
  }

  function createStore(options) {
    const indexedDB = options && options.indexedDB || root.indexedDB;
    if (!indexedDB) throw new Error("This browser does not support local offline storage.");
    let dbPromise;
    function open() {
      if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORES.places)) {
            const places = db.createObjectStore(STORES.places, { keyPath: "id" });
            places.createIndex("pack_id", "pack_id", { unique: false });
            places.createIndex("category", "category", { unique: false });
            places.createIndex("country_code", "country_code", { unique: false });
          }
          if (!db.objectStoreNames.contains(STORES.packs)) {
            db.createObjectStore(STORES.packs, { keyPath: "id" });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error("Could not open offline database"));
        request.onblocked = () => reject(new Error("Offline database upgrade is blocked by another open tab."));
      });
      return dbPromise;
    }

    async function installPack(pack) {
      if (!pack || !pack.manifest || !Array.isArray(pack.places)) throw new Error("Invalid Travel Pack format.");
      const manifest = pack.manifest;
      if (manifest.schema_version !== 1 || !manifest.id || !manifest.version ||
          !manifest.scope || !["global", "destination"].includes(manifest.scope) ||
          !manifest.source_registry_version || !manifest.license_registry_version ||
          !manifest.created_at || !manifest.updated_at || !manifest.language ||
          !/^[a-f0-9]{64}$/i.test(String(manifest.places_sha256 || "")) ||
          !Array.isArray(manifest.attributions) || !manifest.attributions.length) {
        throw new Error("Travel Pack manifest is incomplete.");
      }
      if (manifest.scope === "destination") {
        if (typeof manifest.country_code !== "string" || !/^[A-Z]{2}$/.test(manifest.country_code)) {
          throw new Error("Destination Travel Packs require a valid ISO alpha-2 country_code.");
        }
        if (pack.places.some(place => place.country_code !== manifest.country_code)) {
          throw new Error("Destination Travel Pack contains a place outside its declared country.");
        }
      }
      if (!pack.places.every(validPlace)) throw new Error("Travel Pack contains an invalid or untraceable place record.");
      await verifyManifestSignature(manifest);
      await verifyPlacesChecksum(pack);
      if (new Set(pack.places.map(place => place.id)).size !== pack.places.length) {
        throw new Error("Travel Pack contains duplicate place IDs.");
      }
      if (pack.places.some(place => place.country_code && !/^[A-Z]{2}$/.test(place.country_code))) {
        throw new Error("Travel Pack contains an invalid country code.");
      }
      const db = await open();
      const tx = db.transaction([STORES.places, STORES.packs], "readwrite");
      const places = tx.objectStore(STORES.places);
      const packs = tx.objectStore(STORES.packs);
      const existing = await requestResult(packs.get(manifest.id));
      if (existing && existing.version === manifest.version) {
        tx.abort();
        throw new Error("This Travel Pack version is already installed.");
      }
      if (existing) {
        const cursorRequest = places.index("pack_id").openCursor(IDBKeyRange.only(manifest.id));
        await new Promise((resolve, reject) => {
          cursorRequest.onerror = () => reject(cursorRequest.error);
          cursorRequest.onsuccess = () => {
            const cursor = cursorRequest.result;
            if (!cursor) return resolve();
            cursor.delete();
            cursor.continue();
          };
        });
      }
      for (const place of pack.places) {
        places.put({
          ...place,
          pack_id: manifest.id,
          pack_scope: manifest.scope,
          normalized_name: normalize(place.name),
          normalized_aliases: (place.names || []).map(item => normalize(typeof item === "string" ? item : item.name)).filter(Boolean),
          pack_version: manifest.version,
          pack_updated_at: manifest.updated_at
        });
      }
      packs.put({
        id: manifest.id, version: manifest.version, scope: manifest.scope,
        country_code: manifest.country_code || null, region: manifest.region || null,
        language: manifest.language, place_count: pack.places.length,
        created_at: manifest.created_at, updated_at: manifest.updated_at,
        source_registry_version: manifest.source_registry_version,
        license_registry_version: manifest.license_registry_version,
        attributions: manifest.attributions
      });
      await transactionDone(tx);
      return { installed: true, pack_id: manifest.id, version: manifest.version, place_count: pack.places.length };
    }

    async function search(query, options) {
      const opts = options || {};
      const text = normalize(query);
      if (!text) return [];
      const tokens = text.split(/\s+/).filter(Boolean);
      const db = await open();
      const tx = db.transaction(STORES.places, "readonly");
      const all = await requestResult(tx.objectStore(STORES.places).getAll());
      const lat = Number(opts.latitude), lon = Number(opts.longitude);
      const hasOrigin = Number.isFinite(lat) && Number.isFinite(lon) &&
        Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
      const maxDistance = Number.isFinite(Number(opts.radius_km)) ? Number(opts.radius_km) : null;
      const found = [];
      for (const place of all) {
        if (opts.category && opts.category !== "all" && place.category !== opts.category) continue;
        if (opts.country_code && place.country_code !== opts.country_code) continue;
        const haystack = [place.name, place.category, ...(place.normalized_aliases || []),
          place.address, place.city, place.region, place.country].map(normalize).join(" ");
        if (!tokens.every(token => haystack.includes(token))) continue;
        const item = { ...place };
        if (hasOrigin) {
          item.distance_km = distanceKm(lat, lon, Number(place.latitude), Number(place.longitude));
          if (maxDistance !== null && item.distance_km > maxDistance) continue;
        }
        found.push(item);
      }
      found.sort((a, b) => {
        if (hasOrigin && a.distance_km !== b.distance_km) return a.distance_km - b.distance_km;
        const aFresh = Date.parse(a.pack_updated_at || "") || 0;
        const bFresh = Date.parse(b.pack_updated_at || "") || 0;
        return bFresh - aFresh || a.name.localeCompare(b.name);
      });
      return found.slice(0, Math.max(1, Math.min(100, Number(opts.limit) || 30)));
    }

    async function browse(options) {
      const opts = options || {};
      const db = await open();
      const tx = db.transaction(STORES.places, "readonly");
      const all = await requestResult(tx.objectStore(STORES.places).getAll());
      const bounds = Array.isArray(opts.bounds) && opts.bounds.length === 4 ? opts.bounds.map(Number) : null;
      const found = all.filter(place => {
        if (opts.category && opts.category !== "all" && place.category !== opts.category) return false;
        if (opts.country_code && place.country_code !== opts.country_code) return false;
        const lat = Number(place.latitude), lon = Number(place.longitude);
        if (bounds && (!Number.isFinite(lat) || !Number.isFinite(lon) ||
            lon < bounds[0] || lat < bounds[1] || lon > bounds[2] || lat > bounds[3])) return false;
        return true;
      });
      return found.slice(0, Math.max(1, Math.min(5000, Number(opts.limit) || 2000)));
    }

    async function listPacks() {
      const db = await open();
      return requestResult(db.transaction(STORES.packs, "readonly").objectStore(STORES.packs).getAll());
    }

    async function coverage() {
      const [packs, db] = await Promise.all([listPacks(), open()]);
      const places = await requestResult(db.transaction(STORES.places, "readonly").objectStore(STORES.places).getAll());
      const countries = [...new Set(places.map(place => place.country_code).filter(Boolean))].sort();
      const categories = [...new Set(places.map(place => place.category))].sort();
      return { pack_count: packs.length, place_count: places.length, countries, categories, packs };
    }

    async function removePack(packId) {
      const db = await open();
      const tx = db.transaction([STORES.places, STORES.packs], "readwrite");
      const places = tx.objectStore(STORES.places);
      const cursorRequest = places.index("pack_id").openCursor(IDBKeyRange.only(packId));
      await new Promise((resolve, reject) => {
        cursorRequest.onerror = () => reject(cursorRequest.error);
        cursorRequest.onsuccess = () => {
          const cursor = cursorRequest.result;
          if (!cursor) return resolve();
          cursor.delete(); cursor.continue();
        };
      });
      tx.objectStore(STORES.packs).delete(packId);
      await transactionDone(tx);
      return { removed: true, pack_id: packId };
    }

    return { installPack, search, browse, listPacks, coverage, removePack };
  }

  const api = {
    categories: CATEGORIES.slice(),
    verifyPublisherSignature: verifyManifestSignature,
    normalize,
    validPlace,
    validSourceUrl,
    distanceKm,
    createStore,
    async search(query, options) { return createStore().search(query, options); },
    async browse(options) { return createStore().browse(options); },
    async coverage() { return createStore().coverage(); },
    async listPacks() { return createStore().listPacks(); },
    async installPack(pack) { return createStore().installPack(pack); },
    async removePack(id) { return createStore().removePack(id); }
  };
  root.FSGTravelSafeOffline = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
