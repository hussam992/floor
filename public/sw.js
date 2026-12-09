// Service Worker — يُسرّع التحميل ويسمح بتثبيت اللعبة. الاتصال اللحظي (Socket.IO) لا يُخزَّن أبداً.
const V = 'alard-v4-alpha6-stage3-voice4', SHELL = ['/', '/index.html', '/mp.js?v=voice4', '/answers.js?v=voice4', '/voice-input.js?v=voice4', '/answer-narrator.js?v=voice4', '/nearby-audio.js?v=voice4', '/chars.js', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || (u.pathname.startsWith('/socket.io') || u.pathname.startsWith('/api/') || u.pathname.startsWith('/questions'))) return;
  const put = res => { if (res && res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; };
  if (/^\/(img|avatars|icons)\//.test(u.pathname)) {                                   
    e.respondWith(caches.match(r).then(m => { const net = fetch(r).then(put).catch(() => m); return m || net; }));   // تظهر فوراً من الذاكرة وتتحدّث في الخلفية (فتصل الصور المُبدَّلة)
  } else {                                                                              // الصفحة والأسئلة: الشبكة أولاً (لتصل التحديثات) ثم الذاكرة
    e.respondWith(fetch(r).then(put).catch(() => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('/index.html') : Response.error()))));
  }
});
