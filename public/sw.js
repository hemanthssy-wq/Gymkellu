// Gymkellu's offline helper.
//
// Kept on the device: the app's own code, icons and generic exercise pictures.
// Never kept: pages, database answers or profile photos, because they are
// personal and somebody else may use the same device.

const VERSION = "v1";
const SHELL = `shell-${VERSION}`;
const PICTURES = "exercise-pictures";
const MAX_PICTURES = 400;
const OFFLINE_PAGE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL).then((cache) => cache.addAll([OFFLINE_PAGE, "/icons/icon.svg", "/icons/icon-192.png"])),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n !== SHELL && n !== PICTURES).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_PAGE)));
  } else if (url.pathname.includes("/storage/v1/object/public/exercise-images/")) {
    event.respondWith(cacheFirst(request, PICTURES, MAX_PICTURES));
  } else if (url.origin === self.location.origin && /^\/(_next\/static|icons|images)\//.test(url.pathname)) {
    event.respondWith(cacheFirst(request, SHELL, 300));
  }
});

/** These files never change under the same address, so a kept copy is always right. */
async function cacheFirst(request, name, limit) {
  const cache = await caches.open(name);
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone()).catch(() => {});
    const keys = await cache.keys();
    const removable = keys.filter((k) => !k.url.endsWith(OFFLINE_PAGE));
    if (removable.length > limit) await Promise.all(removable.slice(0, removable.length - limit).map((k) => cache.delete(k)));
  }
  return response;
}
