const CACHE_NAME = 'shiokaze-gta-v10';
const ASSETS = [
  './', './index.html', './manifest.json', './styles/main.css', './vendor/three.min.js',
  './assets/loading_poster.jpg', './assets/stone_tile.jpg', './assets/cedar_planks.jpg',
  './src/storage.js', './src/audio.js', './src/music.js', './src/voice.js',
  './src/worldHeight.js', './src/textures.js', './src/collision.js',
  './src/blenderAssets.js', './src/blenderTrainAssets.js', './src/blenderProps.js',
  './src/world.js', './src/atmosphere.js', './src/gta6Details.js', './src/town.js',
  './src/railway.js', './src/islandRail.js', './src/interiors.js', './src/village.js',
  './src/vehicles.js', './src/npcs.js', './src/player.js', './src/minimap.js',
  './src/minigames.js', './src/cameraMode.js', './src/ui.js', './src/postfx.js',
  './src/autotest.js', './src/main.js'
];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const reqUrl = new URL(e.request.url);
  if (reqUrl.pathname.endsWith('.jpg') || reqUrl.pathname.endsWith('.png') || reqUrl.pathname.includes('/vendor/')) {
    e.respondWith(caches.match(e.request).then((c) => c || fetch(e.request)));
    return;
  }
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
