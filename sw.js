const CACHE_NAME = 'antique-dals-inn-v24';
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=24',
  './engine/combat.js?v=24',
  './engine/health.js?v=24',
  './engine/modes.js?v=24',
  './engine/bestiary.js?v=24',
  './engine/threat.js?v=24',
  './engine/growth.js?v=24',
  './engine/bridge.js?v=24',
  './hooks.js?v=24',
  './aischema.js?v=24',
  './net.js?v=24',
  './state.js?v=24',
  './voice.js?v=24',
  './ai.js?v=24',
  './ui.js?v=24',
  './world.js?v=24',
  './dice3d.js?v=24',
  './visuals.js?v=24',
  './menu.js?v=24',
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
