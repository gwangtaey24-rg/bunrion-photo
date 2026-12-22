// 분리온 서비스 워커: 휴대폰에 '앱으로 설치'할 수 있게 해 주는 작은 도우미.
// - 화면 파일(html, js, css, 아이콘)만 저장해 두고, 인터넷이 잠깐 끊겨도 앱 화면이 열리게 한다.
// - /api 요청(품목, 제보, 로그인)은 절대 저장하지 않고 항상 서버에서 새로 받는다.
//   (제보 상태나 로그인 정보가 옛날 것으로 보이면 안 되기 때문)

const CACHE = 'bunrion-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(['/', '/manifest.webmanifest', '/icons/icon-192.png'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // 버전이 바뀌면 예전 저장본을 지운다
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // 화면 이동(주소 입력, 새로고침): 먼저 인터넷에서 받고, 안 되면 저장해 둔 첫 화면을 보여 준다
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/')));
    return;
  }

  // 나머지 화면 파일: 인터넷에서 받으면서 저장해 두고, 안 되면 저장본을 쓴다
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return res;
      })
      .catch(() => caches.match(request).then((hit) => hit ?? Response.error())),
  );
});
