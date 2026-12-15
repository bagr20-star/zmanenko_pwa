// Change the version with each release. Keep another Pages project's caches untouched.
const scope = self.registration.scope
const prefix = 'znamenka::' + scope + '::'
const cacheName = prefix + '0.22.0-2'
const files = ['./','index.html','app.js','store.js','analysis.js','vision.js','assets/card.pdf','style.css','manifest.webmanifest',
  'assets/icon-180.png','assets/icon-192.png','assets/icon-512.png','assets/AbdomenBase.png','assets/ArmBase.png','assets/BackBase.png','assets/ChestBase.png','assets/FootBase.png','assets/HandBase.png','assets/HeadNeckBase.png','assets/LegBase.png','assets/front.png','assets/back.png']
const urls = files.map(path => new URL(path, scope).href)
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName)
  await cache.addAll(urls.map(url => new Request(url, {cache:'reload'})))
})()))
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || !url.href.startsWith(scope)) return
  url.search = ''
  if (urls.includes(url.href)) event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return (await cache.match(url.href)) || fetch(event.request)
  })())
})
