(() => {
  "use strict";
  const MANIFEST_URL = "./assets/manifest.json";
  const DB_NAME = "monster-world-assets";
  const CACHE_PREFIX = "mw-assets-";
  const active = new Map();
  let manifestPromise = null;
  const emit = detail => window.dispatchEvent(new CustomEvent("mw:asset-progress", { detail }));
  const safeId = value => /^[a-z0-9][a-z0-9._-]{0,95}$/i.test(value || "");
  async function manifest() {
    if (manifestPromise) return manifestPromise;
    manifestPromise = fetch(MANIFEST_URL, { cache: "no-cache" }).then(async response => {
      if (!response.ok) throw new Error("Asset manifest unavailable (" + response.status + ")");
      const data = await response.json();
      if (!data || !Array.isArray(data.bundles) || !data.version) throw new Error("Invalid asset manifest");
      for (const bundle of data.bundles) {
        if (!safeId(bundle.id) || !Array.isArray(bundle.assets)) throw new Error("Invalid asset bundle");
        for (const asset of bundle.assets) {
          if (!safeId(asset.id) || typeof asset.url !== "string") throw new Error("Invalid asset entry");
          const url = new URL(asset.url, new URL(MANIFEST_URL, location.href));
          if (!/^https?:$/.test(url.protocol)) throw new Error("Unsupported asset URL");
          asset.resolvedUrl = url.href;
        }
      }
      return data;
    }).catch(error => { manifestPromise = null; throw error; });
    return manifestPromise;
  }
  const cacheName = version => CACHE_PREFIX + version;
  async function cachedResponse(asset, cache) {
    if (!("caches" in window)) return null;
    return cache.match(asset.resolvedUrl);
  }
  async function digestMatches(buffer, expected) {
    if (!expected) return true;
    if (!crypto.subtle) throw new Error("This browser cannot verify asset integrity");
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
    return hex.toLowerCase() === String(expected).replace(/^sha256-/, "").toLowerCase();
  }
  async function fetchAsset(asset, cache, bundleId, index, total) {
    const cached = await cachedResponse(asset, cache);
    if (cached) {
      emit({ bundle: bundleId, asset: asset.id, loaded: asset.bytes || 0, total: asset.bytes || 0, cached: true, index, count: total });
      return cached;
    }
    let lastError;
    const attempts = Math.max(1, Math.min(4, Number(asset.retries ?? 2) + 1));
    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        const response = await fetch(asset.resolvedUrl, { mode: "cors", credentials: "omit", cache: "no-cache" });
        if (!response.ok) throw new Error("Asset request failed (" + response.status + ")");
        const reader = response.body?.getReader();
        let buffer;
        if (reader) {
          const chunks = []; let loaded = 0;
          while (true) {
            const part = await reader.read();
            if (part.done) break;
            chunks.push(part.value); loaded += part.value.byteLength;
            emit({ bundle: bundleId, asset: asset.id, loaded, total: Number(response.headers.get("content-length")) || asset.bytes || 0, cached: false, index, count: total });
          }
          buffer = new Uint8Array(loaded);
          let offset = 0;
          for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.byteLength; }
        } else {
          const raw = await response.arrayBuffer();
          if (raw.byteLength > 64 * 1024 * 1024) throw new Error("Asset exceeds the 64 MB download limit");
          buffer = new Uint8Array(raw);
        }
        if (!await digestMatches(buffer, asset.sha256)) throw new Error("Asset integrity check failed: " + asset.id);
        const stored = new Response(buffer, { status: 200, headers: { "content-type": asset.mime || response.headers.get("content-type") || "application/octet-stream", "cache-control": "public, max-age=31536000, immutable", "x-mw-version": (await manifest()).version } });
        if (cache) {
          try { await cache.put(asset.resolvedUrl, stored.clone()); }
          catch (cacheError) { console.warn("MONSTER WORLD could not cache asset; using downloaded copy:", cacheError); }
        }
        emit({ bundle: bundleId, asset: asset.id, loaded: buffer.byteLength, total: buffer.byteLength, cached: false, complete: true, index, count: total });
        return stored;
      } catch (error) {
        lastError = error;
        if (attempt + 1 < attempts) await new Promise(resolve => setTimeout(resolve, 350 * (attempt + 1)));
      }
    }
    throw lastError || new Error("Asset download failed: " + asset.id);
  }
  async function runLimited(items, limit, task) {
    let cursor = 0;
    const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
      while (cursor < items.length) {
        const index = cursor++;
        await task(items[index], index);
      }
    });
    await Promise.all(workers);
  }
  async function loadBundle(bundleId) {
    if (active.has(bundleId)) return active.get(bundleId);
    const task = (async () => {
      const data = await manifest();
      const bundle = data.bundles.find(item => item.id === bundleId);
      if (!bundle) throw new Error("Unknown asset bundle: " + bundleId);
      let cache = null;
      if ("caches" in window) {
        try { cache = await caches.open(cacheName(data.version)); }
        catch (cacheError) { console.warn("MONSTER WORLD Cache Storage unavailable; downloading without persistent cache:", cacheError); }
      }
      const results = new Map();
      const assets = bundle.assets.filter(asset => !asset.optional || asset.enabled === true);
      emit({ bundle: bundleId, phase: "start", count: assets.length, loaded: 0, total: assets.reduce((sum, a) => sum + (Number(a.bytes) || 0), 0) });
      try {
        await runLimited(assets, Number(data.cache?.maxConcurrentDownloads) || 2, async (asset, index) => {
          try { results.set(asset.id, await fetchAsset(asset, cache, bundleId, index + 1, assets.length)); }
          catch (error) { if (!asset.optional) throw error; emit({ bundle: bundleId, asset: asset.id, optionalFailure: true, error: error.message }); }
        });
        emit({ bundle: bundleId, phase: "complete", count: assets.length });
        return { id: bundleId, version: data.version, assets: results };
      } catch (error) {
        emit({ bundle: bundleId, phase: "error", error: error.message });
        throw error;
      }
    })();
    active.set(bundleId, task);
    try { return await task; } finally { active.delete(bundleId); }
  }
  async function assetUrl(bundleId, assetId) {
    const bundle = await loadBundle(bundleId);
    const response = bundle.assets.get(assetId);
    if (!response) throw new Error("Asset not available: " + assetId);
    return URL.createObjectURL(await response.blob());
  }
  async function clearOldVersions() {
    if (!("caches" in window)) return;
    const data = await manifest(), keep = cacheName(data.version);
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== keep).map(name => caches.delete(name)));
  }
  window.MWAssets = Object.freeze({ manifest, loadBundle, assetUrl, clearOldVersions });
  manifest().then(clearOldVersions).catch(error => console.warn("MONSTER WORLD asset manifest:", error));
})();