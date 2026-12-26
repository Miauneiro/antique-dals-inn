const CACHE_NAME = 'antique-dals-inn-v25';
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=25',
  './engine/combat.js?v=25',
  './engine/health.js?v=25',
  './engine/modes.js?v=25',
  './engine/bestiary.js?v=25',
  './engine/threat.js?v=25',
  './engine/growth.js?v=25',
  './engine/bridge.js?v=25',
  './hooks.js?v=25',
  './aischema.js?v=25',
  './net.js?v=25',
  './state.js?v=25',
  './voice.js?v=25',
  './ai.js?v=25',
  './ui.js?v=25',
  './world.js?v=25',
  './dice3d.js?v=25',
  './visuals.js?v=25',
  './menu.js?v=25',
  './feel.js?v=25',
  './rest.js?v=25',
  './screens.js?v=25',
  './v25.css?v=25',
  './img/scene_tavern_night.webp',
  './img/menu_dal.webp',
  './img/logo_a.webp',
  './manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  // network first: always the newest version when online, cache only as the offline fallback
  event.respondWith(
    fetch(event.request).then((res) => {
      if (res && res.status === 200) { const clone = res.clone(); caches.open(CACHE_NAME).then((c) => c.put(event.request, clone)); }
      return res;
    }).catch(() => caches.match(event.request))
  );
});
