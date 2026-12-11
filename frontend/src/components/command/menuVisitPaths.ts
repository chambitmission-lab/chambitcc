import { NAV_CATALOG } from '../layout/navCatalog'

// "많이 찾는" 순위에 세는 화면 — ⌘K 페이지 색인(commandIndex)과 같은 목록이다.
// 색인은 팔레트 청크에 있어, 시작 번들엔 경로만 가볍게 둔다. 둘이 어긋나면 menuVisitPaths.test.ts 가 알린다.
// 홈은 누구나 지나가는 곳이라, 로그인·회원가입은 메뉴가 아니라서 세지 않는다.

/** 메뉴 카탈로그에 없는 팔레트 전용 화면(commandIndex 의 EXTRA_PAGES) */
export const EXTRA_MENU_PATHS = [
  '/bible/plans',
  '/bible/story',
  '/bible/situation',
  '/bible/photo-verse',
  '/bible/wordbook',
  '/news?tab=council',
  '/feed',
  '/thanks',
  '/growth',
  '/capsule',
  '/account',
  '/feedback',
  '/profile',
]

export const NOT_COUNTED = ['/login', '/register']

export const MENU_VISIT_PATHS: string[] = [...new Set([...NAV_CATALOG.map((e) => e.path), ...EXTRA_MENU_PATHS])]

const plain = new Set(MENU_VISIT_PATHS.filter((p) => !p.includes('?')))
const withQuery = MENU_VISIT_PATHS.filter((p) => p.includes('?')).map((p) => {
  const [pathname, query] = p.split('?')
  return { key: p, pathname, params: [...new URLSearchParams(query)] }
})

/**
 * 지금 주소가 어느 메뉴인지 — 메뉴 화면 자체일 때만(하위 화면·상세는 메뉴에 들어간 게 아니다).
 * 탭 딥링크(/news?tab=bulletin)는 그 탭의 메뉴로, 나머지 쿼리(/sermon?id=3)는 그 화면의 메뉴로 센다.
 */
export const menuKeyFor = (pathname: string, search: string): string | null => {
  const query = new URLSearchParams(search)
  const tab = withQuery.find((e) => e.pathname === pathname && e.params.every(([k, v]) => query.get(k) === v))
  if (tab) return tab.key
  return plain.has(pathname) ? pathname : null
}
