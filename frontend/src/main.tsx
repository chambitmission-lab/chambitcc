import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { queryClient } from './config/queryClient'
import { persister } from './config/persister'
import { PERSIST_SCHEMA_VERSION } from './config/persistSchema'
import { initPWAInstallPrompt, registerPushServiceWorker } from './utils/pwa'
import { autoEscapeKakaoInApp } from './utils/inappBrowser'
import { rewriteShareEntry } from './utils/shareEntry'
import { loadKakaoCallback } from './utils/kakaoCallbackChunk'
import { LanguageProvider } from './contexts/LanguageContext'
import { loadDeferredFonts } from './utils/deferredFonts'
import { warmDesktopChrome } from './components/layout/desktopChromeChunks'
import { installClientErrorReporter } from './utils/clientErrorReporter'
// 폰트 @font-face 는 index.css 보다 먼저 — 첫 CSSOM 에 폰트 선언이 있어야
// index.html 의 preload 와 곧바로 매칭된다 (Pretendard 핵심 조각·아이콘 폰트)
import './styles/pretendard.css'
import './styles/material-icons.css'
// PC 크롬(헤더·좌측 레일) 전용 G마켓 산스 — lg+ 에서만 쓰이므로 모바일은 내려받지 않는다
import './styles/gmarket-sans.css'
import './index.css'
import './styles/theme.css'
import './styles/common.css'
import App from './App.tsx'

// 화면 오류 보내기 — 성도 기기에서 난 오류를 '화면 건강'(관리자)으로 모은다. 다른 무엇보다 먼저 붙여야
// 시작 중에 난 오류도 잡힌다. 개발 서버는 HMR 이 오류를 쏟아 내므로 운영 빌드에서만.
if (import.meta.env.PROD) installClientErrorReporter()

// 공유 링크(/b/ 말씀·/w/ 주보)로 들어온 사람 — Pages Function 이 앱 셸을 바로 내려주므로
// 라우터가 읽을 수 있게 해시 주소로 바꿔 끼운다 (라우터 생성 전에, 인앱 탈출의 href 에도 반영되도록 먼저)
rewriteShareEntry()

// 카카오 동의 화면에서 돌아온 주소면 콜백 화면 청크를 지금 받기 시작한다 —
// 라우터가 그려진 뒤 lazy 가 요청하기를 기다리면 "카카오 확인 중"이 그만큼 늦게 시작된다
if (location.hash.startsWith('#/oauth/kakao')) void loadKakaoCallback()

// 카카오톡 인앱 브라우저로 진입한 경우 어떤 페이지든 외부 브라우저로 탈출
// (안드로이드: 설치된 PWA가 열리거나 크롬에서 설치 유도 / iOS: Safari로 열림)
// 공유 링크 탈출 페이지가 이미 한 번 시도한 웹뷰(폴백으로 인앱에 뜬 경우)에서는 다시 부르지 않는다
autoEscapeKakaoInApp()

// PWA 설치 프롬프트 초기화 (프로덕션에서만)
if (import.meta.env.PROD) {
  initPWAInstallPrompt()
}

// 푸시 알림용 Service Worker 등록 (개발/프로덕션 모두)
registerPushServiceWorker()

// PC 헤더 메뉴·좌측 레일 청크를 첫 렌더보다 먼저 요청한다 (PC 폭에서만)
warmDesktopChrome()

// 니치 서체(명조·손글씨·스코어보드)는 첫 화면이 끝난 뒤 붙인다
loadDeferredFonts()

// dev 전용 — 서브셋에 없는 Material Icons 이름을 콘솔로 경고 (프로덕션 번들에서 제거됨)
if (import.meta.env.DEV) {
  void import('./utils/materialIconsCheck').then((m) => m.startMaterialIconsCheck())
  void import('./utils/gmarketSansCheck').then((m) => m.startGmarketSansCheck())
}

// Strict Mode는 개발/프로덕션 모두에서 활성화
// 권한 중복 요청 문제는 AudioRecorder 컴포넌트에서 ref로 해결
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister,
          // 캐시 데이터 형태가 바뀔 때만 손으로 올리는 스키마 버전 — 빌드 시각을 쓰면
          // 배포마다 전 사용자가 콜드 스타트였다 (src/config/persistSchema.ts 참고)
          buster: PERSIST_SCHEMA_VERSION,
          // persist-client 기본 maxAge 는 24시간 — 그보다 오래 안 열면 캐시를 통째로 버려
          // 하루 만에 켠 앱이 매번 콜드 스타트였다. gcTime(7일)과 맞춘다.
          // 오래된 데이터는 refetchOnMount(staleTime 5분)가 뒤에서 조용히 갱신한다.
          maxAge: 1000 * 60 * 60 * 24 * 7,
          dehydrateOptions: {
            shouldDehydrateQuery: (query) => {
              // 기본 조건: 성공한 쿼리만 persist
              if (query.state.status !== 'success') return false
              // 무한 스크롤 쿼리는 데이터가 크므로 persist 제외.
              // 단, 감사 한 줄(thanks)은 예외 — 홈 "함께 나누는 은혜" 티커가 이 무한 쿼리를
              // /thanks 페이지와 공유하는데, 여기서 통째로 빼면 앱을 켤 때마다 이 행만 콜드로
              // 남아 옆의 두 행(persist 복원)보다 늦게 채워졌다. /thanks 에서 깊이 내려간
              // 뒤에도 저장되도록 페이지 수와 무관하게 허용하고, 첫 페이지(8KB 남짓)만
              // 남기는 일은 아래 serializeData 가 한다.
              const key = query.queryKey
              const isThanks = Array.isArray(key) && key[0] === 'thanks'
              // 설교 목록도 예외 — 10건 gzip 1.3KB 남짓인데 제외하면 앱을 켤 때마다 /sermon 이
              // 콜드(스켈레톤)로 시작했다. 첫 페이지만 남기는 일은 아래 serializeData 가 한다.
              const isSermons = Array.isArray(key) && key[0] === 'sermons' && key[1] === 'infinite'
              const keepFirstPage = isThanks || isSermons
              if (Array.isArray(key) && key.includes('infinite') && !keepFirstPage) return false
              // 발자취 게임 상태는 서버 권위 데이터이므로 persist 제외
              // (stale pending_quiz가 캐시되면 진입 시 잘못된 퀴즈가 뜸)
              // 단, 통계(stats)는 복원한다 — /profile이 레벨 계산에 쓰는데,
              // 제외하면 앱을 켤 때마다 이 요청을 기다리며 전체 스피너가 떴다
              // 120칸 타일(tiles)도 복원한다 — 고정 데이터라 다음 실행에서 지도를 바로 그릴 수 있다
              if (Array.isArray(key) && key[0] === 'bluemarble' && key[1] !== 'stats' && key[1] !== 'tiles') return false
              // 실황 날씨는 persist 제외 — 저장하면 다음 실행 때 며칠 전 기온이 먼저 뜬다
              if (Array.isArray(key) && key[0] === 'weather') return false
              // 관리 도구 '할 일' 배지도 제외 — 복원된 옛 배지('이번 주 미등록')가 먼저 떴다 바뀌면 헷갈린다
              if (Array.isArray(key) && key[0] === 'adminMenuStatus') return false
              // 켜져 있는 외부 로그인(카카오)도 제외 — 서버 설정이라 저장해 두면 키를 넣은 뒤에도
              // 옛 "없음"이 복원돼 로그인 화면에 카카오 버튼이 나오지 않았다
              if (Array.isArray(key) && key[0] === 'auth' && key[1] === 'social-providers') return false
              // 함께 읽기 실시간 현황도 제외 — 복원되면 지난 세션의 '나'가 유령처럼
              // "1명이 함께 읽는 중"으로 떠 있다가 응답이 오면 사라지며 화면이 흔들린다
              if (Array.isArray(key) && key[0] === 'readingTogether' && (key[1] === 'presence' || key[1] === 'live')) return false
              // 오디오북 캐시 URL(R2 직접 주소)도 제외 — 본문이 수정되면 파일이 바뀌는데,
              // 며칠 전 URL 이 복원되면 재생 버튼이 404 부터 맞고 스트리밍으로 되돌아가야 한다
              if (Array.isArray(key) && key[0] === 'bibleTts') return false
              // 성경 본문(장·검색)은 persist 제외 — 장 하나가 6~29KB 라 며칠 읽으면 캐시가
              // 수 MB 로 불어 매 persist·부팅 복원을 무겁게 만든다. 오프라인 읽기는
              // 서비스워커의 API 캐시(network-first)가 이미 담당한다.
              if (Array.isArray(key) && key[0] === 'bible' && (key[1] === 'chapter' || key[1] === 'search')) return false
              // ⌘K 팔레트 검색 결과도 제외 — 디바운스된 검색어마다 항목이 생겨 7일간 쌓이고,
              // 사용자가 무엇을 찾았는지가 기기에 남는다. 열려 있는 동안만 메모리에 두면 충분.
              if (Array.isArray(key) && key[0] === 'cmdk') return false
              // 66권 권 개관 일괄(책 목록 호버 미리보기, BookIntroPeek)도 제외 — 개관 본문까지 실려
              // 150KB 남짓이라 매 persist 쓰기가 무거워진다. /bible 진입 뒤 유휴 시간에 다시 받는다
              if (Array.isArray(key) && key[0] === 'bibleBookIntro' && key[1] === 'all') return false
              // 달력에 직접 적은 내 일정도 제외 — 사적인 메모가 함께 쓰는 기기의 localStorage 에 남으면 안 된다
              if (Array.isArray(key) && key[0] === 'personal-events') return false
              // 예그리나 글도 제외 — 관리자에게만 보이는 비공개 글과 찾은 낱말이 기기에 남고, 읽을수록 쌓인다
              // (달력·방 목록은 작고 첫 화면을 바로 그려 주므로 남긴다)
              if (Array.isArray(key) && key[0] === 'yegrina' && (key[1] === 'posts' || key[1] === 'post')) return false
              // 목회자 영역은 persist 제외 — 맡긴 기도·심방 메모·연락처가 localStorage 에 남으면 안 된다
              // (공용 PC 에서 로그아웃 뒤에도 남는다). 목회자는 소수라 콜드 스타트 비용도 작다.
              if (Array.isArray(key) && typeof key[0] === 'string' && key[0].startsWith('pastor-')) return false
              // 같은 돌봄 레이더의 관리자 화면 키도 같은 이유로 제외 (CareRadar.tsx)
              if (Array.isArray(key) && key[0] === 'admin-care-radar') return false
              // pageParams가 있는 infinite query도 제외 (커뮤니티, 기도, 댓글 등)
              if (query.state.data && typeof query.state.data === 'object' && 'pageParams' in query.state.data) {
                const pageParams = (query.state.data as { pageParams?: unknown }).pageParams
                // 첫 페이지만 있으면 persist 허용, 2페이지 이상이면 제외 (thanks 는 위 참고)
                if (Array.isArray(pageParams) && pageParams.length > 1 && !keepFirstPage) return false
              }
              return true
            },
            // 여기까지 온 무한 쿼리 데이터 중 2페이지 이상인 것은 thanks·sermons 뿐(나머지는 위에서 걸렀다).
            // 저장은 첫 페이지만 — 티커는 첫 페이지만 쓰고, /thanks 는 스크롤하면 다시 받는다.
            serializeData: (data: unknown) => {
              if (data && typeof data === 'object' && 'pages' in data && 'pageParams' in data) {
                const d = data as { pages: unknown[]; pageParams: unknown[] }
                if (Array.isArray(d.pages) && Array.isArray(d.pageParams) && d.pages.length > 1) {
                  return { ...d, pages: d.pages.slice(0, 1), pageParams: d.pageParams.slice(0, 1) }
                }
              }
              return data
            },
          },
        }}
      >
        <App />
      </PersistQueryClientProvider>
    </LanguageProvider>
  </StrictMode>,
)
