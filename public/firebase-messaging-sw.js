// Service worker Firebase Messaging — notifications reçues app fermée.
// Les valeurs ci-dessous doivent correspondre à .env.local (un service worker
// ne lit pas process.env : on les duplique ici en dur au build, ou tu génères
// ce fichier depuis next.config.mjs si tu préfères les garder centralisées).
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyBrsRUatZdPqZGMC1gY5xhRWszQrZWSO-g',
  projectId: 'uniespace-6ee1d',
  storageBucket: 'uniespace-6ee1d.firebasestorage.app',
  messagingSenderId: '878126334474',
  appId: '1:878126334474:android:9cfd0b45a589c9151595f3',
});

const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || 'OMNIX';
  const options = { body: payload.notification?.body || '', icon: '/icons/icon-192.png', data: payload.data };
  self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/notifications';
  event.waitUntil(clients.openWindow(url));
});
