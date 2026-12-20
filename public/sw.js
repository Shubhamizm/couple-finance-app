const CACHE_NAME = 'us-finance-cache-v3';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './favicon.svg',
  './favicon.png',
  './apple-touch-icon.png',
  './icon-512.png',
  './logo.png',
  './logo_dark.png',
  './sw.js'
];

// Install Event
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    }).then(() => self.skipWaiting())
  );
});

// Activate Event
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch Event (Network-First for navigation, Cache-First for static assets)
self.addEventListener('fetch', (e) => {
  // Only intercept GET requests. Non-GET requests (like POST, PUT, DELETE)
  // should pass through to the network directly, as the Cache API doesn't support them.
  if (e.request.method !== 'GET') {
    return;
  }

  // Avoid interception of dev server calls, browser extensions, or Supabase API requests
  if (
    e.request.url.startsWith('http://localhost') || 
    e.request.url.includes('chrome-extension') ||
    e.request.url.includes('supabase.co')
  ) {
    return;
  }
  
  // 1. Navigation requests (like the main HTML page) - Network First, Cache Fallback
  if (e.request.mode === 'navigate' || e.request.url.endsWith('/') || e.request.url.endsWith('index.html')) {
    e.respondWith(
      fetch(e.request)
        .then((networkResponse) => {
          if (networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(e.request, clone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // If offline, serve the cached index.html
          return caches.match(e.request).then((cachedResponse) => {
            return cachedResponse || caches.match('./index.html') || caches.match('./');
          });
        })
    );
    return;
  }

  // 2. Static hashed assets and images - Cache First, Network Fallback
  e.respondWith(
    caches.match(e.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(e.request).then((networkResponse) => {
        if (networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(e.request, clone);
          });
        }
        return networkResponse;
      });
    })
  );
});

// Push Event Listener (Runs in background even if app is closed)
self.addEventListener('push', (e) => {
  if (!e.data) return;

  let data;
  try {
    data = e.data.json();
  } catch (err) {
    // If not JSON, treat it as plain text
    data = { title: 'Honeyly Update', body: e.data.text() };
  }

  const title = data.title || 'Honeyly Update';
  const options = {
    body: data.body || '',
    icon: './favicon.png',
    badge: './favicon.png',
    data: { url: data.url || data.data?.url || './' },
    vibrate: [100, 50, 100],
    tag: data.tag || 'honeyly-alert',
    renotify: true
  };

  e.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Notification Click Event Listener (Opens or focuses the app)
self.addEventListener('notificationclick', (e) => {
  e.notification.close();

  // Resolve target URL to an absolute URL
  const targetUrl = new URL(e.notification.data?.url || './', self.location.href).href;

  const handleNotificationClick = async () => {
    // 1. Store the target redirect URL in the cache to bypass iOS PWA URL-stripping bugs
    try {
      const cache = await caches.open('honeyly-pending-redirect');
      await cache.put('/pending-redirect', new Response(targetUrl));
    } catch (err) {
      console.error('Failed to write redirect cache in SW:', err);
    }

    // 2. Open or focus open windows
    const clientList = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    
    // Check if window is already open and focus it
    for (const client of clientList) {
      const clientUrl = new URL(client.url, self.location.href);
      const targetParsed = new URL(targetUrl, self.location.href);
      if (clientUrl.pathname === targetParsed.pathname && 'focus' in client) {
        if ('navigate' in client) {
          await client.navigate(targetUrl);
        }
        // Notify client via postMessage to handle immediate updates
        if ('postMessage' in client) {
          client.postMessage({ type: 'honeyly-redirect', url: targetUrl });
        }
        return client.focus();
      }
    }
    
    // Otherwise open a new window
    if (clients.openWindow) {
      return clients.openWindow(targetUrl);
    }
  };

  e.waitUntil(handleNotificationClick());
});
