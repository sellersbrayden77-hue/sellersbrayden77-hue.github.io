/* Keeps a copy of the game on the device, so it also starts without internet. With internet you always get the newest files.
   If you ADD or RENAME a file of the game, write it in FILES and make the number in NAME one higher. */
const NAME = 'monkey-mines-12';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'privacy.html', 'LICENSES.txt',
  'shapes.bin', 'pics.webp', 'film.webp', 'icons/icon-192.png', 'icons/icon-512.png', 'fonts/lilita.woff2', 'fonts/nunito-latin-700-normal.woff2', 'fonts/nunito-latin-900-normal.woff2',
  'three.min.js', 'sculpt.js', 'sounds.js', 'audio.js', 'shine.js', 'monkeytg.js', 'faces.js', 'loco.js', 'walk.js', 'ragdoll.js', 'critters.js', 'moves.js', 'rounds.js', 'camera.js', 'pets2.js', 'pets3.js', 'gadgets.js',
  'bags.js', 'house.js', 'gold.js', 'menu.js', 'drip.js', 'colony.js', 'open.js', 'nest.js', 'monsters.js', 'npcs.js', 'rooms.js', 'hub.js', 'cyborg.js', 'xgear.js', 'tricks.js', 'xmas.js', 'peerjs.js', 'voice.js', 'trade.js', 'crew.js', 'memes.js', 'mines.js'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((n) => n.startsWith('monkey-mines-') && n !== NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/.well-known/')) return;     // playing with friends and the store are not touched
  e.respondWith(fetch(r).then((a) => { if (a.ok && a.status === 200) { const copy = a.clone(); e.waitUntil(caches.open(NAME).then((c) => c.put(r, copy)).catch(() => { })); } return a; })
    .catch(() => caches.match(r, { ignoreSearch: true }).then((a) => a || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
