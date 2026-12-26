// Service worker minimal : coquille hors-ligne, jamais de cache pour les API.
// /api/* ET /omnix/* (messagerie, TV, VOD, fichiers…) sont des données privées et
// dynamiques : elles ne doivent JAMAIS être mises en cache ni resservies hors-ligne
// (le SW pouvait renvoyer les anciens messages d'un utilisateur après déconnexion).
const CACHE = 'omnix-v2';
const API_PREFIXES = ['/api/', '/omnix/', '/stream'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/manifest.webmanifest']))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (API_PREFIXES.some((p) => u.pathname.startsWith(p))) return; // réseau uniquement, jamais de cache
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request).then((m) => m || caches.match('/'))));
});
