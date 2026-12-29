/* global OFFLINE, VERSION */
const PREFIX = "portal-";
const PAGES = `${PREFIX}pages-${VERSION}`;
const ASSETS = `${PREFIX}assets-${VERSION}`;
const LIMITS = { [PAGES]: 60, [ASSETS]: 200 };

const keyOf = (url) => url.origin + url.pathname;
const hashed = (url) => url.pathname.startsWith("/_astro/");
const handled = (url) => url.origin === self.location.origin && !url.pathname.startsWith("/pagefind/") && url.pathname !== "/sw.js";

async function keep(name, key, response) {
  if (!response.ok || response.redirected) return;
  const cache = await caches.open(name);
  await cache.put(key, response);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - LIMITS[name])).map((old) => cache.delete(old)));
}

async function kept(name, key) {
  const cache = await caches.open(name);
  return cache.match(key, { ignoreVary: true });
}

async function fromNetwork(event, name, request) {
  const url = new URL(event.request.url);
  const response = await fetch(request, { cache: "no-cache" });
  event.waitUntil(keep(name, keyOf(url), response.clone()));
  return response;
}

async function page(event) {
  try {
    return await fromNetwork(event, PAGES, event.request);
  } catch {
    const url = new URL(event.request.url);
    const visited = await kept(PAGES, keyOf(url));
    if (visited) return visited;
    const language = url.pathname === "/es" || url.pathname.startsWith("/es/") ? "es" : "en";
    return new Response(OFFLINE[language], { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}

async function asset(event) {
  const url = new URL(event.request.url);
  if (hashed(url)) {
    const cached = await kept(ASSETS, keyOf(url));
    if (cached) return cached;
    const response = await fetch(event.request);
    event.waitUntil(keep(ASSETS, keyOf(url), response.clone()));
    return response;
  }
  try {
    return await fromNetwork(event, ASSETS, event.request);
  } catch (error) {
    const cached = await kept(ASSETS, keyOf(url));
    if (cached) return cached;
    throw error;
  }
}

async function remember(addresses) {
  for (const [index, address] of addresses.entries()) {
    const url = new URL(address, self.location.origin);
    if (!handled(url)) continue;
    const name = index === 0 ? PAGES : ASSETS;
    if (await kept(name, keyOf(url))) continue;
    try {
      await keep(name, keyOf(url), await fetch(url));
    } catch {
      return;
    }
  }
}

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(PREFIX) && name !== PAGES && name !== ASSETS) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.headers.has("range") || !handled(new URL(request.url))) return;
  event.respondWith(request.mode === "navigate" ? page(event) : asset(event));
});

self.addEventListener("message", (event) => {
  if (Array.isArray(event.data?.remember)) event.waitUntil(remember(event.data.remember));
});
