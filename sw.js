// Chaque version est installée d'un bloc, puis servie depuis le téléphone. Changer C à chaque mise en ligne.
const C = 'coach-v19', F = ['./', 'index.html', 'style.css', 'engine.js', 'plus.js', 'contenu.js', 'app.js', 'import.js', 'capture.js', 'anim.js', 'manifest.webmanifest', 'icone-180.png', 'icone-512.png', 'fonts/b400.woff2', 'fonts/b600.woff2', 'fonts/b700.woff2', 'fonts/c700.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('coach-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(e.request.url.includes('/ocr/') ? 'ocr-1' : C).then(c => c.match(e.request, { ignoreSearch: true }).then(m => m || fetch(e.request).then(r => { if (r.ok && !e.request.url.endsWith('/sw.js')) c.put(e.request, r.clone()); return r; }).catch(() => e.request.mode === 'navigate' ? c.match('index.html') : Response.error()))));
});
