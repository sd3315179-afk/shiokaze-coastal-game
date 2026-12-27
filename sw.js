const CACHE_NAME = 'shiokaze-gta-v7';
const ASSETS = [
  './', './index.html', './manifest.json', './styles/main.css', './vendor/three.min.js',
  './src/storage.js', './src/audio.js', './src/worldHeight.js', './src/textures.js',
  './src/collision.js', './src/blenderAssets.js', './src/blenderTrainAssets.js', './src/world.js', './src/town.js',
  './src/railway.js', './src/islandRail.js', './src/interiors.js', './src/village.js',
  './src/vehicles.js', './src/npcs.js', './src/player.js', './src/minimap.js',
  './src/minigames.js', './src/cameraMode.js', './src/ui.js', './src/postfx.js',
  './src/autotest.js', './src/main.js'
];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { if (e.request.method === 'GET') e.respondWith(caches.match(e.request).then((c) => c || fetch(e.request))); });
