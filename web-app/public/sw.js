const CACHE_NAME = 'nutriai-os-shell-v3';
const SHELL_ASSETS = ['/', '/manifest.json'];
const ALLOWED_NOTIFICATION_ROUTES = new Set([
  '/',
  '/nutrition',
  '/workout',
  '/progress',
  '/coach',
  '/settings',
]);

function sanitizeNotificationTargetUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '/';
  const trimmed = rawUrl.trim();
  if (!/^\/(?![/\\])/.test(trimmed)) {
    return '/';
  }
  const cleanPath = trimmed.split('?')[0].split('#')[0];
  return ALLOWED_NOTIFICATION_ROUTES.has(cleanPath) ? cleanPath : '/';
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never cache API calls or non-GET requests to protect authenticated user data
  if (request.method !== 'GET' || url.pathname.startsWith('/api/')) {
    return;
  }

  // Network-first for navigation requests with cached shell fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/')),
    );
    return;
  }

  // Stale-while-revalidate for static assets
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok && url.origin === self.location.origin) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    }),
  );
});

self.addEventListener('push', (event) => {
  let parsed = {};
  if (event.data) {
    try {
      parsed = event.data.json();
    } catch {
      parsed = {};
    }
  }

  const title =
    typeof parsed.title === 'string' && parsed.title.trim()
      ? parsed.title.trim().slice(0, 80)
      : 'NutriAI OS Reminder';
  const body =
    typeof parsed.body === 'string' && parsed.body.trim()
      ? parsed.body.trim().slice(0, 200)
      : 'Open NutriAI OS for your daily check-in.';
  const tag =
    typeof parsed.tag === 'string' && parsed.tag.trim()
      ? parsed.tag.trim().slice(0, 48)
      : 'nutriai-reminder';
  const safeUrl = sanitizeNotificationTargetUrl(parsed.url);
  const isWakeAlarm = tag === 'nutriai-wake-alarm';
  const isSleepAlarm = isWakeAlarm || tag === 'nutriai-sleep-bedtime';

  const options = {
    body,
    tag,
    icon: '/icons/icon-192.png',
    data: { url: safeUrl },
    ...(isWakeAlarm ? { requireInteraction: true } : {}),
    ...(isSleepAlarm
      ? {
          actions: [
            { action: 'snooze', title: 'Snooze' },
            { action: 'log-sleep', title: 'Log Sleep' },
            { action: 'dismiss', title: 'Dismiss' },
          ],
        }
      : {}),
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const action = typeof event.action === 'string' ? event.action.trim() : '';

  if (action === 'dismiss') {
    return;
  }

  let targetPath = sanitizeNotificationTargetUrl(
    event.notification && event.notification.data
      ? event.notification.data.url
      : '/',
  );

  if (action === 'log-sleep') {
    targetPath = '/progress?tab=recovery&logSleep=1';
  }

  const fullTargetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (
            client.url &&
            client.url.startsWith(self.location.origin) &&
            'focus' in client
          ) {
            if (action === 'snooze' && 'postMessage' in client) {
              client.postMessage({ type: 'NUTRIAI_ALARM_SNOOZE' });
            } else if ('navigate' in client) {
              client.navigate(fullTargetUrl).catch(() => undefined);
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(fullTargetUrl);
        }
        return undefined;
      }),
  );
});
