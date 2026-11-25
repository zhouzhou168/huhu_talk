const BASE = "/huhu_talk"
const CACHE = "qingqingshuo-v2"

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll([
          `${BASE}/`,
          `${BASE}/voices`,
          `${BASE}/write`,
          `${BASE}/icon-192.png`,
          `${BASE}/icon-512.png`,
        ]),
      )
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (event) => {
  const request = event.request
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (!url.pathname.startsWith(BASE)) return
  if (url.pathname.startsWith(`${BASE}/api/`)) return

  if (url.pathname.startsWith(`${BASE}/_next/static/`) || url.pathname.includes("/icon")) {
    event.respondWith(cacheFirst(request))
    return
  }
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request))
  }
})

async function cacheFirst(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  const response = await fetch(request)
  const cache = await caches.open(CACHE)
  cache.put(request, response.clone())
  return response
}

async function networkFirst(request) {
  try {
    const response = await fetch(request)
    const cache = await caches.open(CACHE)
    cache.put(request, response.clone())
    return response
  } catch {
    const cached = await caches.match(request)
    if (cached) return cached
    return caches.match(`${BASE}/`)
  }
}
