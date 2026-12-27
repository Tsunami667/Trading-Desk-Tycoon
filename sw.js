/* Service worker : permet de jouer hors ligne.
   Réseau d'abord (pour recevoir les mises à jour), cache si le réseau
   échoue ou met plus de 3 s à répondre. */
const PREFIX = 'desk-tycoon-';
const CACHE = PREFIX + 'v1';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Le domaine github.io est partagé entre projets : ne supprimer que nos caches
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  const page = req.mode === 'navigate';
  const cached = () => caches.open(CACHE).then(c => c.match(page ? './' : req, { ignoreSearch: true }));
  const network = fetch(req.url, { cache: 'no-cache' }).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(page ? './' : req, res.clone());
    return res;
  });
  e.waitUntil(network.catch(() => {}));
  const slow = new Promise(r => setTimeout(r, 3000)).then(cached).then(r => r || network);
  e.respondWith(Promise.race([network, slow]).catch(async err => (await cached()) || Promise.reject(err)));
});
