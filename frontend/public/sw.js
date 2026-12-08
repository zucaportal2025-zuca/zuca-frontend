// ================== ZUCA SERVICE WORKER ==================
const CACHE_NAME = 'zuca-v2-0-0';
const SYNC_TAG = 'sync-checkins';

// ================== INSTALL ==================
self.addEventListener('install', (event) => {
  console.log('[SW] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      const allUrls = [
        '/',
        '/index.html',
        '/site.webmanifest',
        ...self.__WB_MANIFEST.map((e) => e.url),
      ];
      
      for (const url of allUrls) {
        try {
          const response = await fetch(url);
          if (response.ok) {
            await cache.put(url, response);
          }
        } catch (err) {
          console.warn(`[SW] Failed to cache: ${url}`, err);
        }
      }
      console.log('[SW] Caching complete');
    })
  );
  self.skipWaiting();
});

// ================== ACTIVATE ==================
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[SW] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// ================== BACKGROUND SYNC ==================
self.addEventListener('sync', (event) => {
  console.log('[SW] Background sync triggered:', event.tag);
  
  if (event.tag === SYNC_TAG) {
    event.waitUntil(syncPendingCheckins());
  }
});

async function syncPendingCheckins() {
  console.log('[SW] Starting background sync...');
  
  try {
    const db = await openDB();
    const pending = await getPendingCheckinsFromDB(db);
    
    if (pending.length === 0) {
      console.log('[SW] No pending check-ins to sync');
      return;
    }
    
    console.log(`[SW] Syncing ${pending.length} pending check-ins...`);
    
    const token = await getTokenFromCache();
    if (!token) {
      console.log('[SW] No auth token available');
      return;
    }
    
    let synced = 0;
    
    for (const checkin of pending) {
      try {
        const response = await fetch('https://zuca-backend-iw9p.onrender.com/api/attendance/self-checkin', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            sheetId: checkin.sheetId,
            deviceId: checkin.deviceId,
            deviceName: `${checkin.deviceName} (Background Sync)`
          })
        });
        
        if (response.ok) {
          await removePendingCheckinFromDB(db, checkin.id);
          synced++;
          console.log(`[SW] ✅ Synced: ${checkin.sheetId}`);
        }
      } catch (error) {
        console.error(`[SW] Failed to sync ${checkin.sheetId}:`, error);
      }
    }
    
    console.log(`[SW] Background sync complete: ${synced} synced`);
    
    const clients = await self.clients.matchAll();
    clients.forEach(client => {
      client.postMessage({
        type: 'SYNC_COMPLETE',
        synced: synced
      });
    });
    
    if (synced > 0) {
      await showSyncNotification(synced, pending.length);
    }
    
  } catch (error) {
    console.error('[SW] Background sync failed:', error);
  }
}

// ================== INDEXEDDB HELPERS FOR SW ==================
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('zuca_offline', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function getPendingCheckinsFromDB(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('pendingCheckins', 'readonly');
    const store = tx.objectStore('pendingCheckins');
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

function removePendingCheckinFromDB(db, id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('pendingCheckins', 'readwrite');
    const store = tx.objectStore('pendingCheckins');
    const request = store.delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function getTokenFromCache() {
  const cache = await caches.open(CACHE_NAME);
  const response = await cache.match('/auth-token');
  if (response) {
    const data = await response.json();
    return data.token;
  }
  return null;
}

async function showSyncNotification(synced, total) {
  await self.registration.showNotification('✅ ZUCA Attendance Synced', {
    body: `${synced} of ${total} offline check-in(s) have been synced.`,
    icon: '/icons/android-chrome-192x192.png',
    badge: '/favicon.ico',
    vibrate: [200, 100, 200],
    data: { url: '/member/attendance' }
  });
}

// ================== FETCH (Offline Support) ==================
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then((response) => {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put('/index.html', responseClone);
          });
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const cachedResponse = await cache.match('/index.html');
          if (cachedResponse) {
            return cachedResponse;
          }
          const cachedRoot = await cache.match('/');
          if (cachedRoot) {
            return cachedRoot;
          }
          return new Response(
            '<html><body><h1>Offline</h1><p>App not cached yet. Please visit online first.</p></body></html>',
            { status: 200, headers: { 'Content-Type': 'text/html' } }
          );
        })
    );
    return;
  }

  if (url.pathname.includes('/api/login') && event.request.method === 'POST') {
    event.respondWith(
      fetch(event.request).then(async (response) => {
        try {
          const clone = response.clone();
          const data = await clone.json();
          if (data.token) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put('/auth-token', new Response(JSON.stringify({ token: data.token })));
          }
        } catch (err) {
          console.log('[SW] Could not cache auth token (not JSON response)');
        }
        return response;
      })
    );
    return;
  }
  
  if (url.pathname.includes('/api/attendance/active') || 
      url.pathname.includes('/api/attendance/sheet/')) {
    
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        try {
          const response = await fetch(event.request);
          cache.put(event.request, response.clone());
          return response;
        } catch (error) {
          const cachedResponse = await cache.match(event.request);
          if (cachedResponse) {
            console.log('[SW] Serving cached attendance data');
            return cachedResponse;
          }
          return new Response(JSON.stringify({ 
            success: false, 
            error: 'You are offline. Please check your connection.',
            offline: true 
          }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          });
        }
      })
    );
    return;
  }
  
  if (event.request.method === 'GET' && 
      (url.pathname.includes('.js') || 
       url.pathname.includes('.css') || 
       url.pathname.includes('.png') || 
       url.pathname.includes('.jpg') ||
       url.pathname.includes('.jpeg') || 
       url.pathname.includes('.svg') || 
       url.pathname.includes('.webp') || 
       url.pathname.includes('.ico'))) {
    
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        return cachedResponse || fetch(event.request).then((response) => {
          return caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, response.clone());
            return response;
          });
        });
      })
    );
    return;
  }
});

// ================== PUSH NOTIFICATIONS ==================
self.addEventListener('push', (event) => {
  console.log('[SW] 🔔 Push received');
  
  let title = 'ZUCA Portal';
  let options = {
    body: 'New notification',
    icon: '/icons/android-chrome-192x192.png',
    badge: '/favicon.ico',
    vibrate: [200, 100, 200],
    requireInteraction: true,
    silent: false,
    data: { url: '/' }
  };
  
  if (event.data) {
    try {
      const payload = event.data.json();
      title = payload.title || title;
      options.body = payload.body || options.body;
      options.data = {
        ...(payload.data || {}),
        url: payload.data?.url || payload.url || '/'
      };
    } catch (err) {
      options.body = event.data.text() || options.body;
    }
  }
  
  event.waitUntil(self.registration.showNotification(title, options));
});

// ================== NOTIFICATION CLICK ==================
const NOTIFICATION_URLS = {
  'announcement': '/announcements',
  'game_invite': '/games',
  'contribution': '/contributions',
  'pledge_approved': '/contributions',
  'payment_added': '/contributions',
  'payment_success': '/contributions',
  'payment_received': '/contributions',
  'payment_failed': '/contributions',
  'jumuia_payment': '/contributions',
  'program': '/mass-programs',
  'schedule': '/schedules',
  'event_reminder': '/mass-programs',
  'meeting_minutes_published': '/minutes',
  'meeting_minutes_comment': '/minutes',
  'chat_mention': '/chat',
  'message': '/messenger',
  'executive_appointment': '/executive',
  'executive_removed': '/executive',
  'new_media': '/gallery',
  'media_comment': '/gallery',
  'user_login': '/dashboard',
  'role_change': '/dashboard',
  'treasurer_note': '/treasurer/notes',
  'treasurer_report': '/treasurer/reports',
  'jumuia_announcement': '/announcements',
  'jumuia_contribution': '/contributions',
  'test': '/dashboard',
  'default': '/dashboard'
};

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const url = event.notification.data?.url || "/dashboard";

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true
    });

    const client = windows.find(c =>
      c.url.startsWith(self.location.origin) &&
      !c.url.endsWith("/sw.js")
    );

    if (client) {
      await client.focus();
      client.postMessage({
        type: "OPEN_URL",
        url
      });
      return;
    }

    return self.clients.openWindow(url);
  })());
});

// ================== PUSH SUBSCRIPTION CHANGE ==================
self.addEventListener('pushsubscriptionchange', (event) => {
  console.log('[SW] Push subscription changed');
});