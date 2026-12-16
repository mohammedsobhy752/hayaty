/* service worker: التطبيق يفتح من غير نت، والإشعارات توصل وهو مقفول.
   قاعدة الكاش: القشرة (الصفحة والأيقونات والستايل) بتتخزن، والصفحة نفسها بتيجي من
   الشبكة الأول عشان أي نشر جديد يوصل فورًا، ولو مفيش نت بترجع من الكاش.
   الـAPI وFirestore مش بيتخزّنوا ولا بيتلمسوا. */

const VER = 'hayaty-v2';
const SHELL = [
  '/',
  '/index.html',
  '/campaigns.css',
  '/campaign-render.js',
  '/print.css',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VER).then(function (c) {
      /* كل ملف لوحده: لو واحد فشل الباقي يكمل */
      return Promise.all(SHELL.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VER; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isStatic(url) {
  return /\.(css|js|png|jpg|jpeg|svg|webmanifest|woff2?)$/.test(url.pathname);
}

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  /* الـAPI: شبكة بس */
  if (url.origin === self.location.origin && url.pathname.indexOf('/api/') === 0) return;

  /* سكربتات Firebase من gstatic: كاش الأول عشان التطبيق يفتح بدون نت */
  if (url.origin !== self.location.origin) {
    if (url.hostname === 'www.gstatic.com' && /firebasejs/.test(url.pathname)) {
      e.respondWith(
        caches.open(VER).then(function (c) {
          return c.match(req).then(function (hit) {
            if (hit) return hit;
            return fetch(req).then(function (res) {
              try { c.put(req, res.clone()); } catch (err) {}
              return res;
            });
          });
        }).catch(function () { return fetch(req); })
      );
    }
    return;
  }

  /* فتح صفحة: الشبكة الأول، ولو مفيش نت الصفحة المتخزنة */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        try { caches.open(VER).then(function (c) { c.put('/index.html', res.clone()); }); } catch (err) {}
        return res;
      }).catch(function () {
        return caches.match('/index.html').then(function (hit) {
          return hit || caches.match('/') || new Response('', { status: 503, statusText: 'offline' });
        });
      })
    );
    return;
  }

  /* ستايل وأيقونات: من الكاش فورًا وبيتحدّث في الخلفية */
  if (isStatic(url)) {
    e.respondWith(
      caches.open(VER).then(function (c) {
        return c.match(req).then(function (hit) {
          const net = fetch(req).then(function (res) {
            try { c.put(req, res.clone()); } catch (err) {}
            return res;
          }).catch(function () { return hit; });
          return hit || net;
        });
      }).catch(function () { return fetch(req); })
    );
  }
});

/* ---------- الإشعارات ---------- */
try {
  importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
} catch (e) { /* من غير نت وقت التثبيت: الإشعارات بس، والكاش شغال */ }

const SW_CFG = {
  apiKey: 'AIzaSyAT-iHAOejMKYoEa40i0tADGP_q2OjQVio',
  authDomain: 'hayaty-app-7ff70.firebaseapp.com',
  projectId: 'hayaty-app-7ff70',
  messagingSenderId: '214456312334',
  appId: '1:214456312334:web:da2018dd4d6c331fe0925f'
};

if (typeof firebase !== 'undefined' && SW_CFG.messagingSenderId && SW_CFG.appId) {
  try {
    firebase.initializeApp(SW_CFG);
    const messaging = firebase.messaging();
    messaging.onBackgroundMessage(function (payload) {
      const n = (payload && payload.data) || {};
      const opts = {
        body: n.body || '',
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        tag: n.tag || 'hayaty',
        renotify: true,
        dir: 'rtl',
        lang: 'ar-EG',
        data: { url: n.url || '/' }
      };
      self.registration.showNotification(n.title || 'نظام حياتي', opts);
    });
  } catch (e) { /* من غير إعدادات: الإشعارات هتشتغل من التطبيق بس */ }
}

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      if (w.url.indexOf(self.location.origin) === 0) {
        if (w.navigate) { w.navigate(url).catch(function () {}); }
        return w.focus();
      }
    }
    return clients.openWindow(url);
  }));
});
