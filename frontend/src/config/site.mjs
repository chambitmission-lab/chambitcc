// ★ 사이트 모드 스위치 — 여기 한 곳만 바꾸면 전체가 바뀐다.
//
//   'beta'   : 성경 플랫폼 베타(2026-12-28 ~ 약 6개월). 참빛교회 이름·로고·교회 메뉴·교회 화면을 감춘다.
//   'church' : 원래의 참빛교회 홈페이지.
//
// 원복하는 법 — DEFAULT_MODE 를 'church' 로 바꾸고 배포한다. 백엔드(챗봇·공유 카드)도 같은 스위치가
// app/core/site_mode.py 에 있다. 지운 코드는 없다: 교회 화면·문구·그림은 전부 그대로 있고 베타일 때만 가린다.
//
// 읽는 곳: 앱(src/**), vite.config.ts(문구 치환·정적 파일 덮기), scripts/prerender-seo.mjs, functions/_lib/shareEntry.js.
// Node·브라우저·Cloudflare Functions 가 함께 읽으므로 의존성 없는 순수 ESM 으로 둔다.

const DEFAULT_MODE = 'beta'

/* global __SITE_MODE__ */
// __SITE_MODE__ 는 vite 가 빌드 때 심는다. SITE_MODE 환경변수는 테스트·점검용(SITE_MODE=church npm run build).
export const SITE_MODE =
  typeof __SITE_MODE__ !== 'undefined' ? __SITE_MODE__ : globalThis.process?.env?.SITE_MODE || DEFAULT_MODE

export const IS_BETA = SITE_MODE === 'beta'

/** 베타 이름 — 임시 이름이다. 바꾸려면 여기만 고치고, 공유 그림·아이콘은 python3 scripts/gen-beta-brand.py 로 다시 굽는다 */
export const BETA = {
  name: '말씀길',
  nameEn: 'Malsseum-gil',
  bot: '몽글이',
  botEn: 'Monggle',
  title: '말씀길 | 성경 읽기, 처음이어도 쉬운 온라인 성경',
  tagline: '처음이어도 괜찮은 성경',
  /** 약관·개인정보 처리방침·비밀번호 분실 안내의 연락처 — 로그인 없이 닿는 곳 */
  contact: 'k1988522@naver.com',
  description:
    '말씀길은 처음 읽는 사람도 쉬운 온라인 성경입니다. 신약과 구약 66권 성경 읽기, 장마다 쉬운 길잡이, 3분 성경 이야기, 상황별 성경 구절, 성경 듣기까지 가입 없이 시작하세요.',
}

/** 설치 정보·아이콘 주소에 붙이는 판 번호 — 서비스 워커가 같은 주소의 옛 파일(교회 로고)을 먼저 주므로,
 *  아이콘이나 manifest 를 바꾸면 올린다. scripts/gen-beta-brand.py 의 ICON_VERSION 과 같은 값이어야 한다 */
export const ICON_VERSION = IS_BETA ? '?v=beta1' : ''
export const APP_ICON = `/pwa-192x192.png${ICON_VERSION}`

/** 베타에서 감추는 교회 화면 — 메뉴·검색·미리받기에서 빠지고, 주소로 들어와도 홈으로 간다 */
const CHURCH_PATHS = [
  '/about', '/greeting', '/vision', '/visit', '/floors', '/organization', '/people', '/yegrina', '/serve', '/history',
  '/tv', '/education', '/mission', '/ministry', '/news', '/participate', '/online', '/culture', '/survey', '/prayer-card',
  '/seats', '/elections', '/vote', '/worship', '/sermon', '/pastor', '/today', '/classes', '/prayer-topics',
  '/handwriting', '/intercession',
]

/** 이 주소를 지금 감춰야 하는가 — 교회 모드에선 늘 false */
export const isHiddenPath = (path) => {
  if (!IS_BETA) return false
  const p = String(path).split(/[?#]/)[0].replace(/\/+$/, '') || '/'
  // 교회 달력은 감추되 /events/12 같은 상세는 기도방 모임이 쓴다
  if (p === '/events') return true
  return CHURCH_PATHS.some((c) => p === c || p.startsWith(c + '/'))
}
