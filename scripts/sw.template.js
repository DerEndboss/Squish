// Squish service worker. scripts/vite-sw.mjs fills in BUILD at build time and writes the result to dist/sw.js.
// Offline model: the app shell and small assets are precached on install; the big WebAssembly codecs and the HEIC
// chunk are cached the first time they are fetched, so the app works offline after normal use.
const BUILD = /*__BUILD__*/ { version: "dev", precache: [], all: [] };

const PRE = `squish-pre-${BUILD.version}`;
const RUNTIME = "squish-runtime";
const SHARE = "squish-share";
const LOOSE = { ignoreVary: true };
const abs = (path) => new URL(path, self.registration.scope).href;

self.addEventListener("install", (event) => event.waitUntil(precache()));
self.addEventListener("activate", (event) => event.waitUntil(cleanup()));
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("fetch", onFetch);

async function precache() {
  const cache = await caches.open(PRE);
  await cache.addAll(BUILD.precache.map((path) => new Request(abs(path), { cache: "reload" })));
  const shell = await cache.match(abs("index.html"));
  if (shell) await cache.put(abs("./"), shell.clone());
}

/** Drop caches of older versions and runtime entries that no longer belong to any build file. */
async function cleanup() {
  for (const key of await caches.keys()) {
    if (key.startsWith("squish-pre-") && key !== PRE) await caches.delete(key);
  }
  const runtime = await caches.open(RUNTIME);
  const known = new Set(BUILD.all.map(abs));
  for (const request of await runtime.keys()) {
    if (!known.has(request.url)) await runtime.delete(request);
  }
  await self.clients.claim();
}

function onFetch(event) {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.headers.has("range")) return;
  if (request.method === "POST" && url.href === abs("share-target/")) {
    event.respondWith(receiveShare(request));
  } else if (request.method !== "GET" || !url.href.startsWith(self.registration.scope)) {
    return;
  } else if (request.mode === "navigate") {
    if (isShell(url)) event.respondWith(shell(request));
  } else {
    event.respondWith(assetFirst(request, url));
  }
}

/** The app itself, with or without a query string (the share target opens "./?shared=1"). */
function isShell(url) {
  const page = url.origin + url.pathname;
  return page === abs("./") || page === abs("index.html");
}

/** Navigation to the app: the cached index.html, so a reload works with no network. */
async function shell(request) {
  const cache = await caches.open(PRE);
  return (await cache.match(abs("index.html"), LOOSE)) || fetch(request);
}

async function assetFirst(request, url) {
  // ignoreVary: servers send "Vary: Origin", and module requests carry an Origin header the precache request did not
  const hit = (await (await caches.open(PRE)).match(request, LOOSE)) || (await (await caches.open(RUNTIME)).match(request, LOOSE));
  if (hit) return hit;
  const response = await fetch(request);
  if (response.status === 200 && BUILD.all.some((path) => abs(path) === url.href)) {
    const runtime = await caches.open(RUNTIME);
    await runtime.put(request, response.clone());
  }
  return response;
}

/** Shared files that are cheap to park: images only, and a sane amount of them. */
const SHARE_LIMITS = { files: 100, bytes: 500 * 1024 * 1024 };
const IMAGE_NAME = /\.(jpe?g|png|webp|avif|gif|bmp|tiff?|ico|svg|heic|heif)$/i;

const isImage = (file) => typeof file !== "string" && (file.type.startsWith("image/") || IMAGE_NAME.test(file.name));

/**
 * Only the operating system's share sheet (no Origin header) or this very site may hand over files. A form on another
 * site is refused; the browser does not expose Sec-Fetch-Site to a worker, but it does send Origin with every POST.
 */
function fromAnotherSite(request) {
  const origin = request.headers.get("origin");
  return request.headers.get("sec-fetch-site") === "cross-site" || (origin !== null && /^https?:/.test(origin) && origin !== self.location.origin);
}

/** The images of a share, within the limits; the rest is dropped. */
function pickShared(files) {
  let bytes = 0;
  return files.filter(isImage).filter((file) => {
    bytes += file.size;
    return bytes <= SHARE_LIMITS.bytes;
  }).slice(0, SHARE_LIMITS.files);
}

/** Web Share Target: park the shared images in a cache and open Convert; the page picks them up (src/shared/pwa.js). */
async function receiveShare(request) {
  if (fromAnotherSite(request)) return Response.redirect(abs("./"), 303);
  try {
    const data = await request.formData();
    const files = pickShared(data.getAll("images"));
    const cache = await caches.open(SHARE);
    await Promise.all(
      files.map((file, i) =>
        cache.put(
          abs(`share-target/file-${i}`),
          new Response(file, { headers: { "content-type": file.type, "x-file-name": encodeURIComponent(file.name) } }),
        ),
      ),
    );
  } catch {
    // an unreadable share just opens the app empty
  }
  return Response.redirect(abs("./?shared=1#/convert"), 303);
}
