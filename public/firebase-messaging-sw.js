// Legacy worker retired: OMNIX must not contact a third-party Firebase project.
// When an existing browser updates this file, remove its old FCM registration.
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (event) => event.waitUntil(self.registration.unregister()));
