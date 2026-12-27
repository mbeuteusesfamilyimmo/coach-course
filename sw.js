// Hors ligne : réseau d'abord, copie locale en secours.
const C = 'coach-v16', F = ['./', 'index.html', 'style.css', 'engine.js', 'plus.js', 'contenu.js', 'app.js', 'import.js', 'capture.js', 'anim.js', 'manifest.webmanifest', 'icone-180.png', 'icone-512.png', 'fonts/b400.woff2', 'fonts/b600.woff2', 'fonts/b700.woff2', 'fonts/c700.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('coach-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
