const SHELL = 'atelier-shell-v2'
const FILES = ['/', '/icon.svg', '/manifest.webmanifest', '/favicon.ico']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== SHELL).map((key) => caches.delete(key)))).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  // Never touch extension/devtool requests — Cache.put rejects chrome-extension://
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return
  if (event.request.method !== 'GET' || url.pathname.startsWith('/api/')) return
  // Opaque cross-origin / analytics noise — skip cache writes.
  if (url.origin !== self.location.origin) return

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (!response || !response.ok || response.type !== 'basic') return response
        const copy = response.clone()
        void caches.open(SHELL).then((cache) => cache.put(event.request, copy)).catch(() => undefined)
        return response
      })
      .catch(() => caches.match(event.request)),
  )
})
