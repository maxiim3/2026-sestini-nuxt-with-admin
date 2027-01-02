const CACHE_NAME = 'mich-pizza-v1'
const EXCLUDED_PREFIXES = ['/mcp', '/print', '/api/', '/atelier', '/jeu', '/confirmer', '/gain', '/reglement-jeu']
const PRECACHE_URLS = [
  '/favicon.svg',
  '/brand/emblem.svg',
  '/brand/emblem-rond.svg',
  '/brand/logo.svg',
  '/brand/wordmark.svg',
  '/icons/icon-192.png',
  '/icons/favicon-48.png',
]

function isExcluded(pathname) {
  return EXCLUDED_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(prefix))
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Données publiques du site : réseau d'abord, cache en secours
  if (url.pathname === '/api/public/site') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy))
          }
          return response
        })
        .catch(() => caches.match(request)),
    )
    return
  }

  // Ne jamais mettre en cache /mcp, /print/*, /api/*, /atelier/*, concours
  if (isExcluded(url.pathname)) return

  // Assets buildés Astro (_astro/) : cache d'abord
  if (url.pathname.startsWith('/_astro/')) {
    event.respondWith(
      caches.match(request).then(cached => cached || fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone()
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy))
        }
        return response
      })),
    )
    return
  }

  // Pages HTML : réseau d'abord avec repli cache hors ligne
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy))
          }
          return response
        })
        .catch(() => caches.match(request)),
    )
  }
})
