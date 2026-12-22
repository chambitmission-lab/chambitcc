// Service Worker for Push Notifications

// base path 설정 (프로덕션/개발 환경 자동 감지)
// GitHub Pages: https://chambitmission-lab.github.io/chambitcc/
const ORIGIN = self.location.origin;
const SW_PATH = self.location.pathname; // /chambitcc/sw.js
const BASE_PATH = SW_PATH.replace(/sw\.js$/, ''); // /chambitcc/


// 절대 URL 생성 함수
const getAbsoluteUrl = (path) => {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  
  // 슬래시로 시작하면 제거
  const cleanPath = path.replace(/^\/+/, '');
  
  // BASE_PATH가 /로 끝나지 않으면 추가
  const basePath = BASE_PATH.endsWith('/') ? BASE_PATH : BASE_PATH + '/';
  
  return `${ORIGIN}${basePath}${cleanPath}`;
};

// 앱이 Cache Storage에 적어둔 API base를 읽는다 (예: https://api.example.com/api/v1).
// pushsubscriptionchange(구독 회전)에서 백엔드 재등록에 사용한다.
// SW 스크립트 URL을 건드리지 않으므로 기존 구독이 보존된다.
const SW_CONFIG_CACHE = 'chambit-sw-config';
const SW_API_BASE_KEY = '/__sw_api_base';

const getApiBase = async () => {
  try {
    const cache = await caches.open(SW_CONFIG_CACHE);
    const res = await cache.match(SW_API_BASE_KEY);
    if (!res) return null;
    return (await res.text()) || null;
  } catch (e) {
    return null;
  }
};

// Base64(또는 PEM) 공개 키를 Uint8Array로 변환 (VAPID 키용)
// 프론트엔드 utils/pushNotification.ts의 로직과 동일하게 유지한다.
const urlBase64ToUint8Array = (base64String) => {
  let base64 = base64String
    .replace(/-----BEGIN PUBLIC KEY-----/g, '')
    .replace(/-----END PUBLIC KEY-----/g, '')
    .replace(/\\n/g, '')
    .replace(/\n/g, '')
    .replace(/\r/g, '')
    .replace(/\s/g, '');

  base64 = base64.replace(/-/g, '+').replace(/_/g, '/');
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  base64 = base64 + padding;

  const rawData = self.atob(base64);
  const derKey = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    derKey[i] = rawData.charCodeAt(i);
  }

  // DER-encoded SPKI(91바이트)면 헤더 26바이트를 제거해 raw 65바이트만 사용
  if (derKey.length === 91) {
    return derKey.slice(26);
  }
  return derKey;
};

const arrayBufferToBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return self.btoa(binary);
};

// 푸시 서비스가 구독 endpoint를 회전/만료시키면 발생.
// 새 endpoint로 재구독한 뒤 백엔드의 기존(old) 레코드를 갱신해
// 사용자 구독이 조용히 끊기는 것을 막는다(인증 토큰 없이 old_endpoint로 식별).
self.addEventListener('pushsubscriptionchange', (event) => {
  console.log('🔄 pushsubscriptionchange 발생');

  event.waitUntil((async () => {
    try {
      const apiBase = await getApiBase();
      if (!apiBase) {
        console.warn('API base가 없어 구독 회전을 건너뜁니다.');
        return;
      }

      const oldEndpoint = event.oldSubscription && event.oldSubscription.endpoint;
      if (!oldEndpoint) {
        // 옛 endpoint를 모르면 백엔드에서 사용자를 식별할 수 없다.
        // 다음 로그인/토글 시 재구독으로 복구되므로 조용히 종료.
        console.warn('oldSubscription endpoint가 없어 회전을 건너뜁니다.');
        return;
      }

      // 브라우저가 새 구독을 제공하면 그대로 쓰고, 없으면 직접 재구독
      let newSub = event.newSubscription;
      if (!newSub) {
        const res = await fetch(`${apiBase}/push/vapid-public-key`);
        if (!res.ok) throw new Error('VAPID 키 조회 실패');
        const { publicKey } = await res.json();
        const applicationServerKey = urlBase64ToUint8Array(publicKey);
        newSub = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey
        });
      }

      const p256dh = newSub.getKey('p256dh');
      const auth = newSub.getKey('auth');
      if (!p256dh || !auth) throw new Error('새 구독 키를 가져올 수 없습니다.');

      const rotateRes = await fetch(`${apiBase}/push/rotate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          old_endpoint: oldEndpoint,
          endpoint: newSub.endpoint,
          keys: {
            p256dh: arrayBufferToBase64(p256dh),
            auth: arrayBufferToBase64(auth)
          }
        })
      });

      if (rotateRes.ok) {
        console.log('✅ 구독 회전 완료 (백엔드 갱신)');
      } else {
        console.warn('구독 회전 백엔드 갱신 실패:', rotateRes.status);
      }
    } catch (error) {
      console.error('❌ pushsubscriptionchange 처리 실패:', error);
    }
  })());
});

// 푸시 알림 수신
self.addEventListener('push', (event) => {
  console.log('📬 푸시 알림 수신:', event);
  
  // icon: 투명 배경 글리프(알림 카드용) — 안드로이드가 원형 크롭해도 잘리지 않게
  // 192px 캔버스 안 136px 박스로 여백을 둔다.
  // badge: 전체 로고 흰색 실루엣(안드로이드 상태바는 알파 마스크만 렌더링하므로
  // 컬러 아이콘을 주면 회색 덩어리가 된다. 불꽃만 넣으면 로고가 잘려 보인다는 피드백으로 전체 로고 사용).
  // image(큰 이미지)는 기본값을 두지 않는다 — 페이로드가 명시할 때만 표시.
  const defaultData = {
    title: '알림',
    body: '새로운 알림이 도착했습니다.',
    icon: getAbsoluteUrl('notification-icon-192.png?v=2'),
    badge: getAbsoluteUrl('notification-badge-96.png?v=3'),
    url: BASE_PATH
  };

  // 데이터 파싱 및 알림 표시를 Promise로 처리
  const notificationPromise = (async () => {
    let data = { ...defaultData };

    // 데이터가 있으면 파싱
    if (event.data) {
      try {
        const parsedData = event.data.json();
        console.log('📦 파싱된 데이터:', parsedData);
        // 백엔드는 icon/badge 미지정 시 null을 담아 보내는데, 그대로 스프레드하면
        // null이 기본 아이콘을 덮어써 아이콘 없는 알림이 된다. null/undefined는 버린다.
        const cleaned = Object.fromEntries(
          Object.entries(parsedData).filter(([, v]) => v !== null && v !== undefined)
        );
        data = { ...defaultData, ...cleaned };
      } catch (e) {
        console.error('❌ 데이터 파싱 실패:', e);
        try {
          const textData = event.data.text();
          console.log('� 원본 텍스트:', textData);
          data.body = textData || data.body;
        } catch (textError) {
          console.error('❌ 텍스트 파싱도 실패:', textError);
        }
      }
    }

    // 아이콘을 절대 URL로 변환
    if (data.icon) {
      const originalIcon = data.icon;
      data.icon = getAbsoluteUrl(data.icon);
      console.log('�️ 아이콘 변환:', originalIcon, '→', data.icon);
    }
    
    // badge도 절대 URL로 변환
    if (data.badge) {
      data.badge = getAbsoluteUrl(data.badge);
    }
    
    // image도 절대 URL로 변환 (안드로이드 큰 이미지)
    if (data.image) {
      const originalImage = data.image;
      data.image = getAbsoluteUrl(data.image);
      console.log('�️ 이미지 변환:', originalImage, '→', data.imaige);
    }
    
    // URL 경로 수정
    if (data.url && !data.url.startsWith('http') && !data.url.startsWith(BASE_PATH)) {
      const originalUrl = data.url;
      data.url = `${BASE_PATH}${data.url.replace(/^\//, '')}`;
      console.log('🔧 URL 경로 수정:', originalUrl, '→', data.url);
    }

    console.log('🔔 알림 표시 시도:', data);

    // 알림 표시
    try {
      const notificationOptions = {
        body: data.body,
        icon: data.icon,
        badge: data.badge || data.icon,
        image: data.image, // 안드로이드에서 큰 이미지로 표시
        tag: data.tag || `notification-${Date.now()}`,
        data: { url: data.url || BASE_PATH },
        requireInteraction: true, // 사용자가 직접 닫을 때까지 유지 (헤드업 알림)
        vibrate: [200, 100, 200, 100, 200], // 더 강한 진동
        silent: false,
        dir: 'auto',
        lang: 'ko',
        // 안드로이드 최적화
        renotify: true,
        timestamp: Date.now(),
        // 헤드업 알림을 위한 추가 옵션
        actions: [] // 빈 배열이라도 있으면 우선순위 상승
      };
      
      console.log('📋 알림 옵션:', notificationOptions);
      
      const result = await self.registration.showNotification(data.title, notificationOptions);
      console.log('✅ 알림 표시 성공');
      return result;
    } catch (error) {
      console.error('❌ 알림 표시 실패:', error);
      console.error('에러 상세:', error.message, error.stack);
      
      // 실패해도 기본 알림이라도 표시 시도
      try {
        console.log('🔄 기본 알림으로 재시도...');
        return await self.registration.showNotification('알림', {
          body: data.body || '새로운 알림이 도착했습니다.',
          icon: getAbsoluteUrl('notification-icon-192.png?v=2'),
          badge: getAbsoluteUrl('notification-badge-96.png?v=3')
        });
      } catch (retryError) {
        console.error('❌ 재시도도 실패:', retryError);
        throw retryError;
      }
    }
  })();

  event.waitUntil(notificationPromise.catch(err => {
    console.error('❌ Promise 처리 실패:', err);
  }));
});

// 알림 클릭 처리
self.addEventListener('notificationclick', (event) => {
  console.log('👆 알림 클릭:', event);
  event.notification.close();

  // 상대 경로('/#/news')는 절대 URL 로 — 창 주소(절대)와 비교하고 openWindow 에 넘기려면 필요하다.
  // (예전엔 상대 경로 그대로 비교해 절대 일치하지 않았고, 앱이 떠 있어도 항상 새 창을 하나 더 열었다)
  const rawUrl = event.notification.data?.url || BASE_PATH;
  const urlToOpen = new URL(rawUrl, ORIGIN).href;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windowClients) => {
      // 1) 이미 정확히 그 주소에 있는 창 → 포커스만
      for (const client of windowClients) {
        if (client.url === urlToOpen && 'focus' in client) {
          return client.focus();
        }
      }
      // 2) 같은 출처의 앱 창이 있으면 그 창을 목표 주소로 옮기고 포커스 (새 창 남발 방지)
      for (const client of windowClients) {
        if (client.url.startsWith(ORIGIN) && 'navigate' in client) {
          try {
            const navigated = await client.navigate(urlToOpen);
            if (navigated && 'focus' in navigated) return navigated.focus();
            if ('focus' in client) return client.focus();
          } catch (e) {
            console.warn('창 이동 실패, 새 창으로 대체:', e);
          }
        }
      }
      // 3) 없으면 새 창
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});

// 알림 닫기 처리
self.addEventListener('notificationclose', (event) => {
  console.log('🔕 알림 닫힘:', event.notification.tag);
});

// ─────────────────────────────────────────────────────────────
// App Shell 캐싱 — 오프라인 콜드 스타트 지원
//
// index.html 은 Network First(온라인이면 항상 서버 최신 → appVersion.ts 의
// version.json 업데이트 감지 흐름이 그대로 유효), 오프라인일 때만 캐시 폴백.
// /assets/* 번들은 파일명에 콘텐츠 해시가 있어 내용이 절대 변하지 않으므로
// Cache First 가 안전하고, 재방문 로딩도 빨라진다.
// version.json / sw.js 는 업데이트 감지의 근거라서 절대 캐시하지 않는다.
// ─────────────────────────────────────────────────────────────
const APP_SHELL_CACHE = 'chambit-app-shell-v1';
const ASSETS_CACHE = 'chambit-assets-v1';

// ── 번들 캐시 세대(generation) ──────────────────────────────
// 옛 번들 정리를 "캐시한 지 30일"로 했더니 하루 여러 번 배포하는 이 앱에선 30일치 배포가
// 전부 살아남아 JS 청크가 1만 개 넘게 쌓였다(2026-09 실측 11,192개).
// 대신 index.html 이 참조하는 엔트리 번들 목록의 서명을 "현재 세대"로 삼고,
// 번들을 캐시에 넣을 때 그때의 세대를 헤더로 찍어 둔다. 재배포되면 엔트리 해시가 바뀌어 세대가 바뀌고
// (Rollup 은 lazy 청크 하나만 바뀌어도 그걸 import 하는 쪽까지 해시가 번진다),
// 이전 세대 번들은 세대가 바뀐 뒤 ASSET_GEN_GRACE 가 지나면 지운다 — 아직 열려 있는 옛 탭이
// lazy 청크를 늦게 요청할 수 있어 즉시 지우지 않는다.
// 세대 헤더가 없는 항목(이 코드 이전에 캐시된 것)은 응답 Date 기준으로 같은 유예를 적용한다.
const ASSET_GEN_HEADER = 'x-sw-asset-gen';
const ASSET_GEN_GRACE = 1000 * 60 * 60 * 24 * 3; // 3일
const SW_ASSET_GEN_KEY = '/__sw_asset_gen';
let assetGen = null;        // { gen: string, since: number } — SW 프로세스 메모리 (재시작 시 config 캐시에서 복원)

const extractAssetUrls = (html) => {
  const matches = html.match(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g) || [];
  return [...new Set(matches.map((m) => m.replace(/^(?:src|href)="/, '').replace(/"$/, '')))];
};

// 엔트리 번들 목록 → 짧은 서명 (djb2). 순서 무관하게 정렬해서 만든다.
const signAssetUrls = (urls) => {
  const text = [...urls].sort().join('|');
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + '-' + urls.length;
};

const loadAssetGen = async () => {
  if (assetGen) return assetGen;
  try {
    const cache = await caches.open(SW_CONFIG_CACHE);
    const res = await cache.match(SW_ASSET_GEN_KEY);
    if (res) {
      const parsed = JSON.parse(await res.text());
      if (parsed && typeof parsed.gen === 'string') assetGen = parsed;
    }
  } catch (e) { /* 모르면 정리를 미룬다 */ }
  return assetGen;
};

// index.html 을 새로 받을 때마다 호출 — 세대가 바뀌었으면 기록하고 유예 시계를 시작한다
const noteAssetGen = async (html) => {
  const urls = extractAssetUrls(html);
  if (urls.length === 0) return;
  const gen = signAssetUrls(urls);
  const prev = await loadAssetGen();
  if (prev && prev.gen === gen) return;
  assetGen = { gen, since: Date.now() };
  try {
    const cache = await caches.open(SW_CONFIG_CACHE);
    await cache.put(SW_ASSET_GEN_KEY, new Response(JSON.stringify(assetGen), { headers: { 'Content-Type': 'application/json' } }));
  } catch (e) { /* 메모리 값으로라도 동작한다 */ }
};

// /assets/ 자리에 온 HTML — 배포 직후 엣지에 아직 없는 청크를 Pages 가 SPA 폴백(index.html, 200)으로
// 돌려준 것이다. 이걸 JS 로 캐시하면 그 화면은 새로고침해도 MIME 오류로 계속 깨진다.
const isHtmlResponse = (response) =>
  (response.headers.get('content-type') || '').includes('text/html');

// 번들 응답에 현재 세대를 찍어서 캐시에 넣는다 (같은 출처 응답만 오므로 헤더 복사가 가능하다)
const putAssetWithGen = async (cache, request, response) => {
  if (isHtmlResponse(response)) return;
  const gen = await loadAssetGen();
  if (!gen) {
    await cache.put(request, response);
    return;
  }
  const headers = new Headers(response.headers);
  headers.set(ASSET_GEN_HEADER, gen.gen);
  const stamped = new Response(await response.arrayBuffer(), {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
  await cache.put(request, stamped);
};

// 설치 시 index.html 과 그것이 참조하는 엔트리 번들을 미리 캐싱한다.
// (첫 방문의 자산 요청은 아직 SW 통제 밖이라 런타임 캐싱만으로는
//  두 번째 방문부터 오프라인이 가능해지는데, 프리캐시로 첫 방문부터 채운다)
const precacheAppShell = async () => {
  const res = await fetch(BASE_PATH, { cache: 'no-store' });
  if (!res || !res.ok) return;

  const shellCache = await caches.open(APP_SHELL_CACHE);
  await shellCache.put(BASE_PATH, res.clone());

  // index.html 이 참조하는 /assets/ 번들(src/href 속성)을 추출해 프리캐시
  try {
    const html = await res.text();
    await noteAssetGen(html);
    const assetUrls = extractAssetUrls(html);
    const assetsCache = await caches.open(ASSETS_CACHE);
    await Promise.all(
      assetUrls.map(async (u) => {
        try {
          const r = await fetch(u);
          if (r && r.ok) await putAssetWithGen(assetsCache, u, r);
        } catch (e) {
          // 개별 자산 실패는 무시 — 런타임 캐싱이 다음 방문에 채운다
        }
      })
    );
  } catch (e) {
    // HTML 파싱 실패해도 index 캐시는 이미 확보됨
  }

  // 설치형 PWA 아이콘·매니페스트도 오프라인 대비
  try {
    const staticFiles = ['manifest.webmanifest', 'pwa-192x192.png', 'pwa-512x512.png'].map(
      (f) => `${BASE_PATH}${f}`
    );
    await Promise.all(
      staticFiles.map(async (u) => {
        try {
          const r = await fetch(u);
          if (r && r.ok) await shellCache.put(u, r);
        } catch (e) { /* 무시 */ }
      })
    );
  } catch (e) { /* 무시 */ }
};

// 현재 세대가 아닌 번들 캐시 제거 (세대 바뀐 뒤 유예 경과분만).
// activate 는 sw.js 자체가 바뀔 때만 돌므로, 온라인 앱 시작 때도 호출한다.
// 세대를 아직 모르면(첫 설치 직후 등) 아무것도 지우지 않는다 — 추측으로 현재 번들을 지우지 않게.
const pruneOldAssets = async () => {
  const current = await loadAssetGen();
  if (!current) return;
  const now = Date.now();
  const cache = await caches.open(ASSETS_CACHE);
  const requests = await cache.keys();
  let removed = 0;
  // 항목이 수천 개일 수 있어(정리 전 첫 실행) 한 번에 다 열지 않고 묶음으로 돈다
  const BATCH = 50;
  for (let i = 0; i < requests.length; i += BATCH) {
    await Promise.all(
      requests.slice(i, i + BATCH).map(async (request) => {
        const response = await cache.match(request);
        if (!response) return;
        const gen = response.headers.get(ASSET_GEN_HEADER);
        let stale;
        if (gen) {
          // 세대가 찍힌 항목: 다른 세대이고, 세대가 바뀐 지 유예가 지났으면 제거
          stale = gen !== current.gen && now - current.since > ASSET_GEN_GRACE;
        } else {
          // 세대 없는 옛 항목: 받은 지 유예가 지났으면 제거 (현재 번들이면 다음 요청 때 다시 받아 세대가 찍힌다)
          const dateHeader = response.headers.get('date');
          stale = !dateHeader || now - new Date(dateHeader).getTime() > ASSET_GEN_GRACE;
        }
        if (stale && (await cache.delete(request))) removed += 1;
      })
    );
  }
  if (removed) console.log('🧹 옛 번들 캐시 ' + removed + '개 정리 (현재 세대 ' + current.gen + ')');
};

let lastAssetPruneAt = 0;

// Service Worker 설치
self.addEventListener('install', (event) => {
  console.log('⚙️ Service Worker 설치됨');
  event.waitUntil(
    precacheAppShell()
      .catch((e) => console.warn('App Shell 프리캐시 실패 (무시):', e))
      .then(() => self.skipWaiting())
  );
});

// Service Worker 활성화 - 오래된 캐시 정리
self.addEventListener('activate', (event) => {
  console.log('✅ Service Worker 활성화됨');
  const KNOWN_CACHES = [CACHE_NAME, HERO_CACHE_NAME, SW_CONFIG_CACHE, APP_SHELL_CACHE, ASSETS_CACHE];
  event.waitUntil(
    // 더 이상 안 쓰는 chambit-* 캐시 통째로 정리 → 바로 제어권 획득
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((n) => n.startsWith('chambit-') && !KNOWN_CACHES.includes(n))
            .map((n) => caches.delete(n))
        )
      )
      .then(() => self.clients.claim())
      .then(() =>
        // 항목 단위 정리는 claim 뒤에 — 옛 번들이 수천 개 쌓인 기기에서 첫 화면을 막지 않게
        Promise.all([pruneOldApiCache().catch(() => {}), pruneOldAssets().catch(() => {})])
      )
  );
});

// API 캐싱 전략 (Network First with Cache Fallback)
const CACHE_NAME = 'chambit-api-cache-v1';
const API_CACHE_DURATION = 1000 * 60 * 60 * 24; // 1일 (React Query persist가 장기 캐싱 담당)

// date 헤더 기준으로 하루 지난 API 응답 제거 — activate 와 온라인 앱 시작(1시간 1회) 양쪽에서 호출
const pruneOldApiCache = async () => {
  const cache = await caches.open(CACHE_NAME);
  const requests = await cache.keys();
  const now = Date.now();
  await Promise.all(
    requests.map(async (request) => {
      const response = await cache.match(request);
      const dateHeader = response && response.headers.get('date');
      if (dateHeader && now - new Date(dateHeader).getTime() > API_CACHE_DURATION) {
        await cache.delete(request);
      }
    })
  );
};

// 소개 페이지 히어로 배경 캐시 (Cache First)
//
// 이 프로젝트의 Supabase Storage 는 업로드 시 cacheControl 을 지정해도 실제 응답은
// `cache-control: no-cache` 로 나간다(sb-gateway-mode: direct). 그래서 브라우저는
// 방문할 때마다 조건부 요청을 보내고, 그 왕복(304)이 끝나야 배경을 그린다.
// 파일명에 timestamp+uuid 가 들어가 배경을 바꾸면 URL 자체가 달라지므로
// 캐시를 먼저 쓰더라도 옛 이미지가 남을 일이 없다.
const HERO_CACHE_NAME = 'chambit-about-hero-v1';

const isAboutImageRequest = (url) =>
  url.hostname.endsWith('.supabase.co') &&
  url.pathname.includes('/storage/v1/object/public/') &&
  url.pathname.includes('/about/');

// R2 이미지 → 같은 출처 /r2/* 엣지 캐시 프록시 (functions/r2/[[path]].js)
//
// 아바타·공지·소식·새가족·행사 사진이 있는 R2 공개 주소(r2.dev)는 국내에서 미국(LAX)
// 엣지로 나가고 엣지 캐시도 없다(실측 TTFB 600ms — API 는 40ms). 이 사이트(Pages)는
// 서울 엣지라, 이미지 요청만 /r2/<key> 로 돌리면 엣지 캐시에서 바로 받는다.
// DB·API 의 URL 은 r2.dev 그대로 둔다 — 여기서만 바꾸므로 백엔드 삭제 로직(key 복원)·
// 푸시 이미지·공유 미리보기는 영향이 없다. 오디오(TTS)·첨부 파일은 건드리지 않는다.
const R2_PUBLIC_HOST = 'pub-87bb083395694bdf9d778c720a600324.r2.dev';
const R2_PROXY_MARK = 'x-r2-proxy';

// 프록시가 없는 호스트(localhost·GitHub Pages)에선 /r2/* 가 index.html 이나 404 로 떨어진다.
// 표식 헤더가 없는 응답을 한 번 보면 이 SW 프로세스 동안은 원래 주소로만 보낸다.
let r2ProxyAvailable = true;

const fetchR2ImageViaProxy = (request, url) => {
  if (!r2ProxyAvailable) return fetch(request);
  return fetch(`${ORIGIN}/r2${url.pathname}${url.search}`, { credentials: 'omit' })
    .then((response) => {
      if (response.headers.has(R2_PROXY_MARK)) return response;
      r2ProxyAvailable = false;
      return fetch(request);
    })
    .catch(() => fetch(request));
};

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (event.request.method === 'GET' && isAboutImageRequest(url)) {
    event.respondWith(
      caches.open(HERO_CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cached) => {
          if (cached) return cached; // 네트워크 왕복 없이 즉시 표시

          return fetch(event.request).then((response) => {
            // <img crossorigin> 이라 응답은 type 'cors' — 실제 상태 코드를 볼 수 있다.
            // (no-cors 였다면 opaque 라 404 도 구분 못 하고 캐싱된다)
            if (response && response.ok) {
              cache.put(event.request, response.clone());
              // 배경 교체 시 URL이 바뀌므로 이전 항목은 즉시 정리 (히어로는 항상 1장)
              cache.keys().then((keys) => {
                keys.forEach((key) => {
                  if (key.url !== event.request.url) cache.delete(key);
                });
              });
            }
            return response;
          });
        })
      )
    );
    return;
  }

  if (
    event.request.method === 'GET' &&
    url.hostname === R2_PUBLIC_HOST &&
    event.request.destination === 'image'
  ) {
    event.respondWith(fetchR2ImageViaProxy(event.request, url));
    return;
  }

  // SSE(실시간 스트림)는 절대 가로채지 않는다 — clone()+cache.put이
  // 끝나지 않는 스트림을 무한 버퍼링하게 된다 (알림 스트림 등)
  const accept = event.request.headers.get('accept') || '';
  if (accept.includes('text/event-stream') || url.pathname.endsWith('/stream')) {
    return;
  }

  // 성경 오디오북(mp3)도 가로채지 않는다 — <audio> 의 Range 요청·307 리다이렉트·
  // 생성 스트리밍(chunked)은 그대로 네트워크로 보내야 하고, SW 기동 지연이 재생
  // 시작에 붙지 않는다. 오프라인일 때 JSON 폴백 응답을 오디오 요소에 넘기는 일도 막는다.
  if (url.pathname.includes('/bible/tts/')) {
    return;
  }

  // TTS 오디오 스트림도 캐싱 제외 — 장(章)마다 수 MB짜리 MP3를 clone()으로
  // 이중 버퍼링하고 Cache Storage 를 무한정 키우게 된다 (음성×장 조합만큼 누적)
  if (url.pathname.includes('/bible/tts/')) {
    return;
  }

  // version.json / sw.js 는 항상 네트워크 그대로 통과 —
  // 앱 업데이트 감지의 근거라서 SW 가 캐시로 응답하면 영원히 옛 버전에 갇힌다
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('/sw.js')) {
    return;
  }

  // ── App Shell: 네비게이션(문서) 요청 — Network First ──
  // 온라인이면 항상 서버 최신 index.html (버전 감지 흐름 유지),
  // 오프라인일 때만 캐시된 index.html 로 앱을 띄운다.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          // 홈(index.html) 응답만 오프라인 폴백으로 보관.
          // /b/* 공유 링크는 Pages Function 프리뷰 응답이라 index 로 캐싱하면 오염된다.
          if (response && response.ok && !response.redirected && url.pathname === BASE_PATH) {
            const copy = response.clone();
            caches.open(APP_SHELL_CACHE).then((cache) => cache.put(BASE_PATH, copy));
            // 배포가 바뀌었는지(엔트리 번들 서명) 기록 — 옛 번들 정리의 기준
            response.clone().text().then(noteAssetGen).catch(() => {});
          }
          // 온라인 앱 시작을 계기로 오래된 번들·API 캐시 정리 (SW 프로세스당 1시간에 1회).
          // activate 는 sw.js 내용이 바뀔 때만 돌아서, 여기 안 걸면 성경 장(6~29KB)을
          // 며칠 읽는 동안 API 캐시가 수 MB 로 불어도 아무도 비우지 않는다.
          if (Date.now() - lastAssetPruneAt > 1000 * 60 * 60) {
            lastAssetPruneAt = Date.now();
            pruneOldAssets().catch(() => {});
            pruneOldApiCache().catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches.match(BASE_PATH, { cacheName: APP_SHELL_CACHE }).then((cached) => {
            if (cached) return cached;
            return new Response(
              '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>오프라인</title><body style="display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;font-family:sans-serif;background:#131313;color:#e5e7eb;text-align:center"><div><p style="font-size:40px;margin:0 0 12px">📡</p><p style="font-size:17px;font-weight:700;margin:0 0 6px">오프라인 상태입니다</p><p style="font-size:14px;color:#9ca3af;margin:0">네트워크 연결 후 다시 열어주세요.</p></div></body></html>',
              { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
            );
          })
        )
    );
    return;
  }

  // ── 해시 번들(/assets/*) — Cache First ──
  // 파일명에 콘텐츠 해시가 있어 같은 URL 의 내용은 절대 변하지 않는다.
  // 재배포되면 index.html 이 새 해시 URL 을 참조하므로 자연스럽게 캐시 미스 → 갱신.
  if (url.origin === ORIGIN && url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.open(ASSETS_CACHE).then((cache) =>
        cache.match(event.request).then((cached) => {
          // 예전 SW 가 잘못 넣어 둔 HTML 은 버리고 다시 받는다
          if (cached && !isHtmlResponse(cached)) return cached;
          if (cached) cache.delete(event.request).catch(() => {});
          const keep = (response) => {
            if (response && response.ok) {
              putAssetWithGen(cache, event.request, response.clone()).catch(() => {});
            }
            return response;
          };
          return fetch(event.request).then((response) => {
            if (response && response.ok && !isHtmlResponse(response)) return keep(response);
            // 청크 자리에 HTML 이나 404 가 왔다(404 는 public/assets/404.html 을 둔 뒤의 모양) — 배포 직후 엣지에 아직 없던 청크를 Pages 가 SPA 폴백(index.html, 200)으로
            // 돌려준 것인데, _headers 의 /assets/* 규칙(immutable, 1년)이 그 HTML 에도 붙어 브라우저 HTTP 캐시에
            // 박힌다. 그 뒤로는 서버에 청크가 올라와도 이 기기만 계속 HTML 을 받아 그 화면이 영영 안 열렸다
            // (2026-12-22 안드로이드 크롬: 일정·좌석 "Failed to fetch dynamically imported module").
            // HTTP 캐시를 건너뛰고 서버에서 직접 다시 받는다 — 제대로 오면 SW 캐시에 넣어 다음부터는 그걸 쓴다.
            return fetch(event.request.url, { cache: 'no-store' })
              .then((fresh) => (fresh && fresh.ok && !isHtmlResponse(fresh) ? keep(fresh) : fresh))
              .catch(() => response);
          });
        })
      )
    );
    return;
  }

  // ── 그 외 같은 출처 정적 파일(아이콘·이미지·폰트·매니페스트) — Stale While Revalidate ──
  // 해시가 없는 public/ 파일들이라 캐시를 먼저 쓰되 백그라운드로 갱신한다.
  if (url.origin === ORIGIN && /\.(png|jpg|jpeg|webp|svg|ico|woff2?|ttf|webmanifest)$/.test(url.pathname)) {
    event.respondWith(
      caches.open(APP_SHELL_CACHE).then((cache) =>
        cache.match(event.request).then((cached) => {
          const network = fetch(event.request)
            .then((response) => {
              if (response && response.ok) {
                cache.put(event.request, response.clone());
              }
              return response;
            })
            .catch(() => cached || Response.error());
          return cached || network;
        })
      )
    );
    return;
  }

  // API 요청만 캐싱 (GET 요청만)
  if (event.request.method === 'GET' && url.pathname.includes('/api/')) {
    // 로그인 사용자 응답(Authorization 헤더)은 저장하지 않는다 — Cache Storage 는 URL 로만
    // 매칭하므로 같은 기기에서 계정을 바꾸면 오프라인 폴백에 앞 사람의 기도·프로필이 나온다.
    // 로그인 데이터의 오프라인 복원은 사용자별 키를 쓰는 React Query persist(IndexedDB)가 맡는다.
    // 선거 명단 투표(x-vote-pass)도 같은 이유로 저장하지 않는다 — 그쪽 실시간 스트림은 끝나지 않는
    // 응답이라 clone 해 캐시에 넣으면 메모리에 끝없이 쌓인다.
    const isAuthed =
      !!event.request.headers.get('authorization') || !!event.request.headers.get('x-vote-pass');
    event.respondWith(
      // Network First 전략: 네트워크 우선, 실패 시 캐시 사용
      fetch(event.request)
        .then(response => {
          // 성공하면 캐시에 저장하고 반환
          if (!isAuthed && response && response.status === 200) {
            const responseToCache = response.clone();
            caches.open(CACHE_NAME).then(cache => {
              cache.put(event.request, responseToCache);
            });
          }
          return response;
        })
        .catch(() => {
          // 네트워크 실패 시 API 캐시에서만 가져오기 (전역 caches.match 는 다섯 캐시를 전부 뒤진다)
          return caches.match(event.request, { cacheName: CACHE_NAME }).then(cachedResponse => {
            if (cachedResponse) {
              console.log('📦 캐시에서 응답:', url.pathname);
              return cachedResponse;
            }
            // 캐시도 없으면 오프라인 응답
            return new Response(
              JSON.stringify({ 
                error: 'offline', 
                message: '오프라인 상태입니다. 네트워크 연결을 확인해주세요.' 
              }),
              { 
                status: 503,
                headers: { 'Content-Type': 'application/json' }
              }
            );
          });
        })
    );
  }
});
