// Service worker: lets the app open without coverage.
// Network first, so a new version always wins when there is a connection;
// the cached copy is only used when the network does not answer.

const CACHE = 'limna-v18';
// Satellite tiles, kept across app versions: the farm's own area then opens at once,
// also out in the field without coverage. Oldest go first past TILE_MAX (about 40 MB).
const TILES = 'limna-tiles-v1';
const TILE_MAX = 2500;
const isTile = (url) => url.hostname.endsWith('.arcgisonline.com') && url.pathname.includes('/World_Imagery/MapServer/tile/');
const SHELL = [
  './', 'index.html', 'css/limna.css', 'icon.svg', 'manifest.webmanifest',
  'js/app.js', 'js/views.js', 'js/model.js', 'js/calc.js', 'js/sim.js', 'js/crops.js',
  'js/defaults.js', 'js/store.js', 'js/charts.js', 'js/map.js', 'js/weather.js', 'js/api.js', 'js/icons.js', 'js/util.js',
  'js/onboard.js', 'js/patch.js', 'js/soil.js', 'js/edge.js', 'js/water.js', 'js/waterart.js',
  '../fonts/albert-latin.woff2', '../fonts/albert-latin-ext.woff2', '../img/limna-ikon.png', '../img/limna-ord.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== TILES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (isTile(url)) {
    event.respondWith(tile(url.href));
    return;
  }
  // Only the app's own files. Calls to the API or SMHI go straight to the network,
  // so a failed call fails instead of being answered with the start page.
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then((hit) => hit || caches.match('index.html'))),
  );
});

// Cache first. Esri allows CORS, so the copy is a normal response and not an opaque
// one, which browsers count as megabytes each against the storage quota.
let tilesPut = 0;
async function tile(href) {
  const cache = await caches.open(TILES);
  const hit = await cache.match(href);
  if (hit) return hit;
  const response = await fetch(href, { mode: 'cors', credentials: 'omit' });
  if (response.ok) {
    cache.put(href, response.clone()).then(() => {
      if (++tilesPut % 100 === 0) trimTiles(cache);
    }).catch(() => {});
  }
  return response;
}

async function trimTiles(cache) {
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - TILE_MAX))) await cache.delete(key);
}
