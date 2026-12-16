// La Pastora POS: permite abrir la app sin internet.
// Con internet siempre intenta traer la versión más nueva (y la guarda);
// sin internet usa la última copia guardada en el celular.
var CACHE = 'pastora-pos-v1';
var CORE = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.116.0/dist/umd/supabase.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(CORE.map(function (url) {
        var req = url.indexOf('http') === 0 ? new Request(url, { mode: 'no-cors' }) : url;
        return fetch(req).then(function (res) { return cache.put(url, res); }).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function shouldHandle(url) {
  if (url.origin === self.location.origin) return true;
  return url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (!shouldHandle(url)) return; // Supabase y lo demás pasa directo

  // la raíz /PASTORA/ y /PASTORA/index.html son la misma página
  var isApp = req.mode === 'navigate' && (/\/$/.test(url.pathname) || /\/index\.html$/.test(url.pathname));
  var key = isApp ? './index.html' : req;
  event.respondWith(
    fetch(req).then(function (res) {
      if (res && (res.ok || res.type === 'opaque')) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(key, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(key, { ignoreSearch: true }).then(function (hit) {
        return hit || Response.error();
      });
    })
  );
});
