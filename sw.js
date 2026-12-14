/* service worker: بيستقبل إشعارات FCM ويفتح التطبيق على الصفحة الصح.
   مفيش كاش خالص: كل حاجة بتيجي من الشبكة عشان أي نشر جديد يوصل فورًا. */
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

const SW_CFG = {
  apiKey: 'AIzaSyAT-iHAOejMKYoEa40i0tADGP_q2OjQVio',
  authDomain: 'hayaty-app-7ff70.firebaseapp.com',
  projectId: 'hayaty-app-7ff70',
  messagingSenderId: '214456312334',
  appId: '1:214456312334:web:da2018dd4d6c331fe0925f'
};

if (SW_CFG.messagingSenderId && SW_CFG.appId) {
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

/* مش بنعمل كاش ولا بنلمس الردود: الشبكة زي ما هي */
self.addEventListener('fetch', function () {});
