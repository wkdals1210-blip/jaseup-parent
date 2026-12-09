/* 학부모 앱 서비스워커: 푸시 알림 받기(Firebase) + 앱 화면 오프라인 보관
 * 파일을 고친 뒤에는 아래 CACHE 이름의 숫자를 올려야 휴대폰이 새 파일을 받습니다. */
var CACHE = 'jaseup-parent-1.7.2';
var SHELL = ['./', 'index.html', 'app.js', 'style.css', 'config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/badge-72.png'];

importScripts('config.js');
importScripts('https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js', 'https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js');

// 학교 서버가 보낸 알림(notification 형식)은 Firebase가 알아서 띄우고, 누르면 앱을 엶
try {
  var cfg = (self.JASEUP_CONFIG || {}).firebase || {};
  if (cfg.apiKey && cfg.messagingSenderId) { firebase.initializeApp(cfg); firebase.messaging(); }
} catch (e) { console.error('firebase init', e); }

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).catch(function () {}).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('jaseup-parent-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
// 같은 주소의 화면 파일만: 먼저 인터넷에서 받고, 안 되면 보관본 사용 (학교 서버 호출은 건드리지 않음)
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () { return caches.match(req, { ignoreSearch: true }).then(function (r) { return r || caches.match('index.html'); }); }));
});
// 앱이 직접 띄운 알림(앱을 보고 있을 때 받은 알림)을 누르면 앱으로
self.addEventListener('notificationclick', function (e) {
  var d = e.notification.data || {};
  if (d.FCM_MSG) return; // Firebase가 띄운 알림은 Firebase가 처리
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) if ('focus' in list[i]) return list[i].focus();
    return self.clients.openWindow(d.url || './');
  }));
});
