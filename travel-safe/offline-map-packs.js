"use strict";

(function (root) {
  const DB_NAME = "fsg-travel-safe-maps";
  const DB_VERSION = 1;
  const STORE = "regions";
  const MAX_ARCHIVE_BYTES = 24 * 1024 * 1024;
  const active = new Map();
  let dbPromise;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const request = root.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Could not open offline map storage."));
      request.onblocked = () => reject(new Error("Offline map storage upgrade is blocked by another tab."));
    });
    return dbPromise;
  }

  function requestResult(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Offline map storage request failed."));
    });
  }

  function transactionDone(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("Offline map transaction failed."));
      tx.onabort = () => reject(tx.error || new Error("Offline map transaction was aborted."));
    });
  }

  function storageError(error) {
    const name = String(error && error.name || "");
    const message = String(error && error.message || "");
    if (name === "QuotaExceededError" || /quota|storage space|disk is full/i.test(message)) {
      return new Error("Device storage quota is full. Remove an unused offline region or free device storage, then retry. Your previously installed map has been preserved.");
    }
    if (name === "InvalidStateError" || /transaction.*inactive/i.test(message)) {
      return new Error("Offline map storage changed during installation. Your previous map remains available; please retry.");
    }
    return error instanceof Error ? error : new Error("Offline map could not be saved on this device.");
  }

  function validManifest(manifest) {
    if (!manifest || manifest.schema_version !== 1 ||
        !/^[a-z0-9][a-z0-9-]{1,79}$/.test(String(manifest.id || "")) ||
        !String(manifest.version || "").trim() ||
        manifest.format !== "pmtiles" ||
        !manifest.region || !/^[A-Z]{2}$/.test(String(manifest.region.country_code || "")) ||
        !Array.isArray(manifest.region.bounds) || manifest.region.bounds.length !== 4 ||
        !manifest.region.bounds.every(Number.isFinite) ||
        manifest.region.bounds[0] < -180 || manifest.region.bounds[2] > 180 ||
        manifest.region.bounds[1] < -90 || manifest.region.bounds[3] > 90 ||
        manifest.region.bounds[0] >= manifest.region.bounds[2] ||
        manifest.region.bounds[1] >= manifest.region.bounds[3] ||
        !Number.isInteger(manifest.archive_bytes) || manifest.archive_bytes < 1 ||
        manifest.archive_bytes > MAX_ARCHIVE_BYTES ||
        !/^[a-f0-9]{64}$/i.test(String(manifest.archive_sha256 || "")) ||
        !Array.isArray(manifest.attributions) || !manifest.attributions.length ||
        !manifest.updated_at || !manifest.source_registry_version ||
        !manifest.license_registry_version || !manifest.style ||
        manifest.style.version !== 8 || !manifest.style.sources ||
        !Array.isArray(manifest.style.layers)) return false;

    try {
      const url = new URL(manifest.archive_url, (root.location && root.location.href) || "https://flysmartglobal.pages.dev/");
      if (url.protocol !== "https:" || url.username || url.password) return false;
    } catch (_) { return false; }

    if (manifest.style.glyphs || manifest.style.sprite) return false;
    const sourceEntries = Object.values(manifest.style.sources);
    return sourceEntries.length > 0 && sourceEntries.every(source => source &&
      source.type === "vector" && source.url === "pmtiles://__FSG_LOCAL_ARCHIVE__");
  }

  async function verifySignature(manifest) {
    if (!root.FSGTravelSafeOffline ||
        typeof root.FSGTravelSafeOffline.verifyPublisherSignature !== "function") {
      throw new Error("Trusted Travel Safe publisher verification is unavailable.");
    }
    return root.FSGTravelSafeOffline.verifyPublisherSignature(manifest);
  }

  async function sha256(blob) {
    if (!root.crypto || !root.crypto.subtle) throw new Error("Secure SHA-256 verification is unavailable.");
    const bytes = await blob.arrayBuffer();
    const digest = await root.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
  }

  async function download(manifest, options) {
    const opts = options || {};
    if (!validManifest(manifest)) throw new Error("Offline map manifest is invalid or incomplete.");
    await verifySignature(manifest);
    const existing = active.get(manifest.id);
    if (existing) throw new Error("This offline map region is already downloading.");
    const controller = new AbortController();
    active.set(manifest.id, controller);

    try {
      const url = new URL(manifest.archive_url, root.location.href);
      if (url.origin !== root.location.origin && opts.allowCrossOrigin !== true) {
        throw new Error("Map archives must be hosted by the FLYSMARTGLOBAL approved distribution origin.");
      }
      const response = await root.fetch(url.href, { signal: controller.signal, credentials: "same-origin" });
      if (!response.ok) throw new Error("Map archive download failed with HTTP " + response.status + ".");
      const declared = Number(response.headers.get("content-length"));
      if (Number.isFinite(declared) && declared !== manifest.archive_bytes) {
        throw new Error("Map archive size does not match the signed manifest.");
      }

      let blob;
      if (response.body && response.body.getReader) {
        const reader = response.body.getReader();
        const chunks = [];
        let received = 0;
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          received += part.value.byteLength;
          if (received > MAX_ARCHIVE_BYTES || received > manifest.archive_bytes) {
            controller.abort();
            try { await reader.cancel(); } catch (_) {}
            throw new Error("Map archive exceeded its declared size limit.");
          }
          chunks.push(part.value);
          if (typeof opts.onProgress === "function") {
            opts.onProgress({ received, total: manifest.archive_bytes, fraction: received / manifest.archive_bytes });
          }
        }
        blob = new Blob(chunks, { type: "application/vnd.pmtiles" });
      } else {
        if (!Number.isFinite(declared) || declared !== manifest.archive_bytes) {
          throw new Error("Map archive must provide an exact Content-Length when streaming is unavailable.");
        }
        blob = await response.blob();
        if (blob.size > MAX_ARCHIVE_BYTES || blob.size > manifest.archive_bytes) {
          throw new Error("Map archive exceeded its declared size limit.");
        }
      }
      if (blob.size !== manifest.archive_bytes) throw new Error("Downloaded map archive is incomplete.");
      const digest = await sha256(blob);
      if (digest.toLowerCase() !== manifest.archive_sha256.toLowerCase()) {
        throw new Error("Map archive SHA-256 checksum verification failed.");
      }

      if (root.navigator && root.navigator.storage && root.navigator.storage.estimate) {
        const estimate = await root.navigator.storage.estimate();
        const quota = Number(estimate.quota);
        const usage = Number(estimate.usage);
        if (Number.isFinite(quota) && Number.isFinite(usage)) {
          const available = quota - usage;
          if (available < blob.size * 1.15) {
            throw new Error("Not enough device storage for this offline map region. Free space and try again; your existing map will not be replaced.");
          }
        }
      }
      const db = await openDb();
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({
        id: manifest.id,
        version: manifest.version,
        country_code: manifest.region.country_code,
        region_name: manifest.region.name,
        bounds: manifest.region.bounds,
        archive_bytes: blob.size,
        archive_sha256: digest,
        attribution: manifest.attributions,
        updated_at: manifest.updated_at,
        source_registry_version: manifest.source_registry_version,
        license_registry_version: manifest.license_registry_version,
        style: manifest.style,
        blob
      });
      try {
        await transactionDone(tx);
      } catch (error) {
        throw storageError(error);
      }
      return { installed: true, id: manifest.id, version: manifest.version, bytes: blob.size };
    } catch (error) {
      throw storageError(error);
    } finally {
      active.delete(manifest.id);
    }
  }

  async function list() {
    const db = await openDb();
    const rows = await requestResult(db.transaction(STORE, "readonly").objectStore(STORE).getAll());
    return rows.map(({ blob, style, ...metadata }) => metadata);
  }

  async function get(id) {
    const db = await openDb();
    return requestResult(db.transaction(STORE, "readonly").objectStore(STORE).get(id));
  }

  async function remove(id) {
    const controller = active.get(id);
    if (controller) controller.abort();
    const db = await openDb();
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    await transactionDone(tx);
    return { removed: true, id };
  }

  async function openArchive(id) {
    const record = await get(id);
    if (!record || !(record.blob instanceof Blob)) throw new Error("This map region is not installed on this device.");
    if (!root.pmtiles || !root.pmtiles.PMTiles || !root.pmtiles.FileSource) {
      throw new Error("The offline map renderer is not available. Reconnect to load the map engine, then retry.");
    }
    const file = new File([record.blob], "fsg-" + record.id + ".pmtiles", { type: "application/vnd.pmtiles" });
    const source = new root.pmtiles.FileSource(file);
    const archive = new root.pmtiles.PMTiles(source);
    const header = await archive.getHeader();
    const expected = record.bounds;
    if (header.minLon < expected[0] - 0.05 || header.minLat < expected[1] - 0.05 ||
        header.maxLon > expected[2] + 0.05 || header.maxLat > expected[3] + 0.05) {
      throw new Error("PMTiles archive bounds do not match the installed region manifest.");
    }
    return { record, archive, header };
  }

  function cancel(id) {
    const controller = active.get(id);
    if (!controller) return false;
    controller.abort();
    return true;
  }

  root.FSGTravelSafeOfflineMaps = {
    validManifest,
    storageError,
    download,
    list,
    get,
    remove,
    openArchive,
    cancel,
    maxArchiveBytes: MAX_ARCHIVE_BYTES
  };
  if (typeof module !== "undefined" && module.exports) module.exports = root.FSGTravelSafeOfflineMaps;
})(typeof window !== "undefined" ? window : globalThis);
