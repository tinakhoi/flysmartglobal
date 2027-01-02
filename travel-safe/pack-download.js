"use strict";

(function (root) {
  const DB_NAME = "fsg-travel-safe-downloads";
  const DB_VERSION = 1;
  const MAX_PACK_BYTES = 512 * 1024 * 1024;
  const active = new Map();

  function openDb() {
    return new Promise((resolve, reject) => {
      const request = root.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "id" });
        if (!db.objectStoreNames.contains("chunks")) db.createObjectStore("chunks", { keyPath: ["id", "index"] });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Could not open download storage."));
    });
  }

  function requestResult(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Download storage request failed."));
    });
  }

  async function readMeta(id) {
    const db = await openDb();
    const tx = db.transaction("meta", "readonly");
    return requestResult(tx.objectStore("meta").get(id));
  }

  async function listMeta() {
    const db = await openDb();
    const tx = db.transaction("meta", "readonly");
    return requestResult(tx.objectStore("meta").getAll());
  }

  async function clearPartial(id) {
    const db = await openDb();
    const tx = db.transaction(["meta", "chunks"], "readwrite");
    tx.objectStore("meta").delete(id);
    const chunks = tx.objectStore("chunks");
    const request = chunks.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      if (cursor.value.id === id) cursor.delete();
      cursor.continue();
    };
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("Could not clear partial download."));
      tx.onabort = () => reject(tx.error || new Error("Partial download cleanup aborted."));
    });
  }

  function validateEntry(entry) {
    if (!entry || typeof entry.id !== "string" || !entry.id.trim() || entry.id !== entry.id.trim() || entry.id.length > 128 || typeof entry.version !== "string" || !entry.version.trim() ||
        !/^[a-f0-9]{64}$/i.test(String(entry.sha256 || "")) ||
        !Number.isSafeInteger(entry.size_bytes) || entry.size_bytes <= 0 || entry.size_bytes > MAX_PACK_BYTES) {
      throw new Error("Pack catalogue entry is incomplete or exceeds the 512 MB safety limit.");
    }
    const url = new URL(entry.url, root.location.href);
    if (url.origin !== root.location.origin || url.username || url.password || url.hash || !url.pathname.startsWith("/travel-safe/packs/")) {
      throw new Error("Pack downloads must use the trusted same-origin Travel Pack distribution path.");
    }
    return url.href;
  }

  async function loadCatalog(url) {
    const target = new URL(url || "/travel-safe/packs/catalog.json", root.location.href);
    if (target.origin !== root.location.origin || target.username || target.password || target.hash || !target.pathname.startsWith("/travel-safe/packs/")) {
      throw new Error("Travel Pack catalogue must be served from the same-origin distribution path.");
    }
    const response = await root.fetch(target.href, { cache: "no-store", credentials: "same-origin", redirect: "error" });
    if (!response.ok) throw new Error("Travel Pack catalogue is unavailable (" + response.status + ").");
    const catalogue = await response.json();
    if (!catalogue || catalogue.schema_version !== 1 || !Array.isArray(catalogue.packs)) {
      throw new Error("Travel Pack catalogue has an invalid schema.");
    }
    if (catalogue.packs.length > 10000) throw new Error("Travel Pack catalogue exceeds the supported entry limit.");
    const ids = new Set();
    catalogue.packs.forEach(entry => {
      validateEntry(entry);
      if (ids.has(entry.id)) throw new Error("Travel Pack catalogue contains a duplicate package ID: " + entry.id);
      ids.add(entry.id);
    });
    return catalogue;
  }

  async function persistMeta(meta) {
    const db = await openDb();
    const tx = db.transaction("meta", "readwrite");
    tx.objectStore("meta").put(meta);
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("Could not save download metadata."));
      tx.onabort = () => reject(tx.error || new Error("Saving download metadata was aborted."));
    });
  }

  async function persistChunk(id, index, bytes, meta) {
    const db = await openDb();
    const tx = db.transaction(["meta", "chunks"], "readwrite");
    tx.objectStore("chunks").put({ id, index, bytes });
    tx.objectStore("meta").put(meta);
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("Could not save download progress."));
      tx.onabort = () => reject(tx.error || new Error("Saving download progress was aborted."));
    });
  }

  async function getChunks(id) {
    const db = await openDb();
    const tx = db.transaction("chunks", "readonly");
    const all = await requestResult(tx.objectStore("chunks").getAll());
    return all.filter(chunk => chunk.id === id).sort((a, b) => a.index - b.index);
  }

  async function download(entry, options) {
    const url = validateEntry(entry);
    const opts = options || {};
    const id = entry.id;
    if (active.has(id)) throw new Error("This Travel Pack is already downloading.");
    const controller = new AbortController();
    let settleDownload;
    const settled = new Promise(resolve => { settleDownload = resolve; });
    active.set(id, { controller, settled });
    try {
      let meta = await readMeta(id);
      if (meta && (meta.version !== entry.version || meta.url !== url || meta.sha256 !== entry.sha256)) {
        await clearPartial(id);
        meta = null;
      }
      let offset = meta ? meta.downloaded_bytes : 0;
      let nextIndex = meta ? meta.next_index : 0;
      const total = entry.size_bytes;
      const headers = {};
      if (offset > 0) {
        headers.Range = "bytes=" + offset + "-";
        if (meta.etag) headers["If-Range"] = meta.etag;
      }
      let response = await root.fetch(url, { method: "GET", headers, signal: controller.signal, credentials: "same-origin", cache: "no-store", redirect: "error" });
      if (offset > 0 && response.status === 200) {
        await clearPartial(id);
        offset = 0;
        nextIndex = 0;
      } else if (offset > 0 && response.status === 206) {
        const range = response.headers.get("Content-Range") || "";
        const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(range);
        if (!match || Number(match[1]) !== offset || Number(match[2]) < offset ||
            Number(match[2]) >= total || Number(match[3]) !== total) {
          throw new Error("Server returned an invalid byte range; partial data was retained.");
        }
      } else if (offset > 0 && response.status === 416) {
        await clearPartial(id);
        throw new Error("The saved download range is no longer available. Partial data was cleared; retry the download.");
      } else if (offset === 0 && response.status !== 200) {
        throw new Error("A new Travel Pack download must begin with a complete HTTP 200 response.");
      } else if (response.status !== 200) {
        throw new Error("Travel Pack download failed (" + response.status + ").");
      }
      const etag = response.headers.get("ETag") || (meta && meta.etag) || null;
      if (offset === 0) {
        meta = { id, version: entry.version, url, sha256: entry.sha256, downloaded_bytes: 0, next_index: 0, etag, total_bytes: total, updated_at: new Date().toISOString() };
        await persistMeta(meta);
      }
      const reader = response.body && response.body.getReader ? response.body.getReader() : null;
      if (reader) {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          const bytes = part.value;
          offset += bytes.byteLength;
          if (offset > total) throw new Error("Downloaded bytes exceed the catalogue size.");
          const nextMeta = { id, version: entry.version, url, sha256: entry.sha256, downloaded_bytes: offset, next_index: nextIndex + 1, etag, total_bytes: total, updated_at: new Date().toISOString() };
          await persistChunk(id, nextIndex++, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), nextMeta);
          meta = nextMeta;
          if (typeof opts.onProgress === "function") opts.onProgress({ id, downloaded_bytes: offset, total_bytes: total, percent: Math.floor(offset / total * 100), resumable: true });
        }
      } else {
        const bytes = await response.arrayBuffer();
        offset += bytes.byteLength;
        if (offset > total) throw new Error("Downloaded bytes exceed the catalogue size.");
        const nextMeta = { id, version: entry.version, url, sha256: entry.sha256, downloaded_bytes: offset, next_index: nextIndex + 1, etag, total_bytes: total, updated_at: new Date().toISOString() };
        await persistChunk(id, nextIndex, bytes, nextMeta);
        meta = nextMeta;
        nextIndex++;
        if (typeof opts.onProgress === "function") opts.onProgress({ id, downloaded_bytes: offset, total_bytes: total, percent: Math.floor(offset / total * 100), resumable: true });
      }
      if (offset !== total) throw new Error("Download is incomplete. The saved partial data can be resumed.");
      let installed;
      try {
        const chunks = await getChunks(id);
        const dataChunks = chunks.filter(chunk => chunk.index >= 0);
        const bytes = new Uint8Array(offset);
        let cursor = 0;
        for (const chunk of dataChunks) {
          const part = new Uint8Array(chunk.bytes);
          bytes.set(part, cursor);
          cursor += part.byteLength;
        }
        if (cursor !== total) throw new Error("Saved download chunks are incomplete; partial data was retained.");
        const digest = await root.crypto.subtle.digest("SHA-256", bytes);
        const actual = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
        if (actual !== String(entry.sha256).toLowerCase()) throw new Error("Travel Pack file checksum mismatch; package was not installed.");
        const pack = JSON.parse(new TextDecoder().decode(bytes));
        if (!pack.manifest || pack.manifest.id !== entry.id || pack.manifest.version !== entry.version) {
          throw new Error("Downloaded package identity does not match its catalogue entry.");
        }
        if (!root.FSGTravelSafeOffline) throw new Error("Offline search engine is not loaded.");
        installed = await root.FSGTravelSafeOffline.installPack(pack);
      } catch (error) {
        // Completed invalid packages cannot be resumed. Clear them for a clean retry.
        // installPack uses one IndexedDB transaction, preserving an existing good version.
        await clearPartial(id);
        throw error;
      }
      await clearPartial(id);
      if (typeof opts.onProgress === "function") opts.onProgress({ id, downloaded_bytes: total, total_bytes: total, percent: 100, installed: true });
      return installed;
    } finally {
      active.delete(id);
      settleDownload();
    }
  }

  function pause(id) {
    const current = active.get(id);
    if (!current) return false;
    current.controller.abort();
    return true;
  }

  async function cancel(id, options) {
    const current = active.get(id);
    if (current) {
      current.controller.abort();
      await current.settled;
    }
    if (!options || options.deletePartial !== false) await clearPartial(id);
    return true;
  }

  root.FSGTravelSafePackDownloads = {
    loadCatalog,
    download,
    pause,
    cancel,
    listPartialDownloads: listMeta,
    getDownloadStatus: readMeta
  };
})(typeof window !== "undefined" ? window : globalThis);
