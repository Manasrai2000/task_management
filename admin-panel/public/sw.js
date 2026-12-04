const CACHE_NAME = 'taskflow-shell-v2';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(['/logo.png'])).catch(() => {}),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Never intercept backend API traffic, SSE streams, or Next dev HMR chunks
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/_next/')
  ) {
    return;
  }

  event.respondWith(
    fetch(request).catch(async () => {
      const cached = await caches.match(request);
      return cached ?? Response.error();
    }),
  );
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      title: 'TaskFlow Update',
      body: event.data ? event.data.text() : 'You have a new task update.',
    };
  }

  const title = payload.title || 'TaskFlow Update';
  const body = payload.body || 'Open TaskFlow to view details.';
  const urgent = Boolean(payload.urgent);
  const route = payload.route || '/notifications';
  const tag = payload.tag || `taskflow-${Date.now()}`;

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/logo.png',
      badge: '/logo.png',
      tag,
      renotify: true,
      requireInteraction: urgent,
      vibrate: urgent ? [220, 100, 220] : [120],
      data: {
        route,
        companyId: payload.companyId || '',
        entityId: payload.entityId || '',
        type: payload.type || '',
      },
      actions: [{ action: 'open', title: 'View Task' }],
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetRoute =
    typeof data.route === 'string' && data.route.startsWith('/')
      ? data.route
      : '/notifications';

  const targetUrl = new URL(targetRoute, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(async (clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            await client.focus();
            if ('navigate' in client) {
              return client.navigate(targetUrl);
            }
            client.postMessage({ type: 'TASKFLOW_NAVIGATE', route: targetRoute });
            return client;
          }
        }
        return self.clients.openWindow(targetUrl);
      }),
  );
});
