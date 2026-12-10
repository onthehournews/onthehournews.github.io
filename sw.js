/* On The Hour News service worker (v2).
   v1: network-first for pages/edition.json, cache-first for static assets.
   v2: web-push handlers (push + notificationclick). */
const CACHE = 'oth-pwa-v2';
const PRECACHE = [
  '/manifest.json',
  '/pwa-register.js',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isPage = req.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html';
  const isEdition = url.pathname === '/edition.json';

  if (isPage || isEdition) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('/')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    }))
  );
});

/* Push: payload JSON {title, body, url, tag, lang}. Lang 'ar' (default) or 'en'. */
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) {}
  const lang = data.lang === 'en' ? 'en' : 'ar';
  const title = data.title || (lang === 'en' ? 'On The Hour News' : 'أخبار كل ساعة');
  const baseTag = data.tag || 'oth-edition';
  event.waitUntil((async () => {
    // Each edition must alert as a NEW notification: iOS does not re-alert when a
    // notification is replaced under the same tag. So close our previous
    // notifications and show this one under a unique tag.
    try {
      if (self.registration.getNotifications) {
        const open = await self.registration.getNotifications();
        open.forEach((n) => { if (n.tag && n.tag.indexOf('oth-') === 0) n.close(); });
      }
    } catch (e) {}
    await self.registration.showNotification(title, {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: baseTag + '-' + Date.now(),
      lang: lang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      data: { url: data.url || '/' }
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) { c.navigate(url); return c.focus(); }
      }
      return clients.openWindow(url);
    })
  );
});
