const CACHE_NAME = 'jellyquiz-v2'
const CACHEABLE_PATHS = new Set([
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons.svg',
  '/sw.js',
])

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.add('/')))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('jellyquiz-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ),
    ).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  const isStaticAsset = CACHEABLE_PATHS.has(url.pathname) || url.pathname.startsWith('/assets/')
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.search ||
    !isStaticAsset
  ) {
    return
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone()
          void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
        }
        return response
      })
      .catch(async (error) => {
        const cached = await caches.match(request)
        if (cached) return cached
        throw error
      }),
  )
})
