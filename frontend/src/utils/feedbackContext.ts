// 의견 보내기 — "어디서 그랬는지"를 성도에게 묻지 않도록 보던 화면·기기 정보를 자동으로 붙인다.
import type { Translation } from '../locales'
import { NAV_CATALOG, navEntryMatches } from '../components/layout/navCatalog'

const FEEDBACK_PATH = '/feedback'

/** 메뉴·계정 화면에서 의견 보내기로 갈 주소 — 보던 화면을 from 에 실어 간다 */
export const feedbackHref = (pathname: string, search = ''): string => {
  if (pathname === FEEDBACK_PATH) return FEEDBACK_PATH
  return `${FEEDBACK_PATH}?from=${encodeURIComponent(`${pathname}${search}`)}`
}

/** from 값 검증 — 앱 안 경로만 받는다(외부 주소·스크립트 문자열 차단) */
export const safeFromPath = (raw: string | null): string | null => {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return null
  return raw.slice(0, 300)
}

export const collectFeedbackContext = (fromPath: string | null) => ({
  page_path: fromPath,
  user_agent: navigator.userAgent.slice(0, 400),
  viewport: `${window.innerWidth}x${window.innerHeight}`,
  app_version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__.slice(0, 40) : null,
})

/** 경로 → 사람이 읽는 화면 이름 (관리자 데스크용). 모르는 경로는 null */
export const feedbackPageLabel = (path: string | null, t: (k: keyof Translation) => string): string | null => {
  if (!path) return null
  const [pathname, query = ''] = path.split('?')
  if (pathname === '/') return t('home')
  if (pathname.startsWith('/admin')) return '관리자 화면'
  if (pathname.startsWith('/pastor')) return '목회자 화면'
  const search = query ? `?${query}` : ''
  // 쿼리 딥링크(/news?tab=bulletin)가 일반 경로(/news)보다 먼저 맞도록 긴 경로부터
  const hit = [...NAV_CATALOG]
    .sort((a, b) => b.path.length - a.path.length)
    .find((e) => navEntryMatches(e, pathname, search))
  return hit ? t(hit.labelKey) : null
}

/** 의견을 받는 기간 — 이 날까지는 메뉴에서 눈에 띄는 띠로 보인다(그 뒤엔 일반 항목) */
export const FEEDBACK_CAMPAIGN_UNTIL = new Date('2027-01-11T00:00:00+09:00')
export const isFeedbackCampaign = (now = new Date()) => now < FEEDBACK_CAMPAIGN_UNTIL
