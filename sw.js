/* Cutesy Town service worker: cache first, so the town opens fast and the 3D part loads offline after the first visit.
   Bump VERSION whenever any file changes, or tablets keep the old copy. Only this app's own caches are touched. */
const VERSION = 'b1226a';
const PREFIX = 'cutesytown-';
const CACHE = PREFIX + VERSION;
const BABYLON = 'https://cdn.jsdelivr.net/npm/babylonjs@9.40.0/babylon.js';
const CORE = ['./', 'index.html', 'style.css', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png',
  'js/core.js', 'js/town.js', 'js/bank.js', 'js/airport.js', 'js/forest.js', 'js/house.js', 'js/westblock.js', 'js/interior.js', 'js/housevisit.js', 'js/xmas.js', 'js/vehicles.js', 'js/games.js', 'js/dollvisit.js', 'js/sayit.js', 'js/placekit.js', 'js/snow.js', 'js/music.js', 'js/names.js', 'js/spend.js', 'js/clothes.js', 'js/grocery.js', 'js/elf.js', 'js/builder.js', 'js/designroom.js', 'js/korean_lessons_data.js', 'js/korean_lessons.js', 'js/puppy.js', 'js/presents.js', 'js/bankinside.js', 'js/snowfun.js', 'js/musicpractice.js', 'js/movieflow.js', 'js/moviestudio.js', 'js/westhouse.js', 'js/map.js', 'js/playrec.js', 'js/playvideo.js',
  'voice_ko/big.mp3', 'voice_ko/small.mp3', 'voice_ko/star.mp3', 'voice_ko/on_top.mp3', 'voice_ko/flower.mp3', 'voice_ko/bag.mp3', 'js/avatar.js', 'js/render.js', 'js/input.js', 'js/firebase_config.js', 'js/net.js', 'js/app.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'})))   // reload: never mix old and new files from the browser's own cache
    .then(() => fetch(new Request(BABYLON, {mode: 'cors'})))
    .then(r => { if (!r.ok) throw new Error('Babylon fetch ' + r.status); return c.put(BABYLON, r); }))
    .then(() => self.skipWaiting()));
});
// Re-save the 3D engine if it is missing from this version's cache (never blocks: offline just skips it).
function saveBabylonIfMissing() {
  return caches.open(CACHE).then(c => c.match(BABYLON).then(hit => hit || fetch(new Request(BABYLON, {mode: 'cors'}))
    .then(r => { if (r.ok) return c.put(BABYLON, r); }))).catch(() => {});
}
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => { saveBabylonIfMissing(); return self.clients.claim(); }));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  const ours = u.origin === location.origin, cdn = u.href === BABYLON;
  if (!ours && !cdn) return;                       // Google sign-in and the database always go to the network
  e.respondWith(caches.match(cdn ? BABYLON : req, {ignoreSearch: ours}).then(hit => {
    if (hit) return hit;
    return fetch(cdn ? new Request(BABYLON, {mode: 'cors'}) : req).then(r => {
      if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(cdn ? BABYLON : req, c)); }   // the 3D engine is saved again if it went missing
      return r;
    }).catch(() => req.mode === 'navigate' ? caches.match('./') : Response.error());
  }));
});
