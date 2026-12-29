import type { Translation } from '../../locales'
import type { NavIconKey } from './NewHeader/components/NavIcons'
import { IS_BETA, isHiddenPath } from '../../config/site.mjs'

// 앱 메뉴 카탈로그 — 한 페이지의 "이름·설명·아이콘·경로"는 여기 한 곳에만 적는다.
// 헤더 드롭다운(DesktopNav)·PC 메가 메뉴/모바일 런처(NavigationMenu)·⌘K 팔레트(commandIndex)가
// 전부 이 표를 읽는다. 전엔 네 파일이 각자 목록을 들고 있어 같은 /mission 이 화면마다 다른 이름으로
// 뜨고, 팔레트엔 /education·/seats·/survey 가 빠져 있었다.
// 화면마다 "무엇을 어떤 순서로" 보일지는 각 화면이 경로 목록으로 고른다(navEntries) — 묶음과
// 순서는 화면 성격에 따라 달라도 되지만, 항목 자체는 여기서만 정의한다.

export type NavGroup = 'church' | 'word' | 'together' | 'faith'

export interface NavEntry {
  /** 경로(+쿼리) — '/news?tab=bulletin' 처럼 탭 딥링크 허용 */
  path: string
  labelKey: keyof Translation
  descKey: keyof Translation
  /** NAV_ICONS 키. null 이면 화면이 자체 폴백 아이콘을 그린다(주보·새가족 앨범) */
  icon: NavIconKey | null
  group: NavGroup
  /** 신앙 액티비티(게임·이벤트성) — 런처·메가 메뉴에서 아이콘을 브랜드 색으로 강조한다 */
  accent?: boolean
}

// 베타(config/site.mjs)에서만 메뉴에 오르는 성경 화면 — 교회 메뉴가 빠진 자리를 채운다
const BETA_ENTRIES: NavEntry[] = [
  { path: '/bible/story', labelKey: 'betaNavStory', descKey: 'betaNavDescStory', icon: 'history', group: 'word' },
  { path: '/bible/plans', labelKey: 'betaNavPlans', descKey: 'betaNavDescPlans', icon: 'events', group: 'word' },
  { path: '/bible/situation', labelKey: 'betaNavSituation', descKey: 'betaNavDescSituation', icon: 'greeting', group: 'word' },
  { path: '/bible/radio', labelKey: 'betaNavRadio', descKey: 'betaNavDescRadio', icon: 'sermon', group: 'word' },
  { path: '/bible/photo-verse', labelKey: 'betaNavCard', descKey: 'betaNavDescCard', icon: 'yegrina', group: 'word' },
  { path: '/bible/atlas', labelKey: 'betaNavAtlas', descKey: 'betaNavDescAtlas', icon: 'vision', group: 'word' },
  { path: '/bible/genealogy', labelKey: 'betaNavGenealogy', descKey: 'betaNavDescGenealogy', icon: 'organization', group: 'word' },
  { path: '/bible/parables', labelKey: 'betaNavParables', descKey: 'betaNavDescParables', icon: 'education', group: 'word' },
  { path: '/feed', labelKey: 'betaNavFeed', descKey: 'betaNavDescFeed', icon: 'intercession', group: 'together' },
  { path: '/thanks', labelKey: 'betaNavThanks', descKey: 'betaNavDescThanks', icon: 'serve', group: 'together' },
]

const ALL_ENTRIES: NavEntry[] = [
  // 교회 안내
  { path: '/about', labelKey: 'about', descKey: 'navDescAbout', icon: 'about', group: 'church' },
  { path: '/greeting', labelKey: 'greeting', descKey: 'navDescGreeting', icon: 'greeting', group: 'church' },
  { path: '/vision', labelKey: 'vision', descKey: 'navDescVision', icon: 'vision', group: 'church' },
  { path: '/visit', labelKey: 'visit', descKey: 'navDescVisit', icon: 'visit', group: 'church' },
  { path: '/floors', labelKey: 'floors', descKey: 'navDescFloors', icon: 'floors', group: 'church' },
  { path: '/history', labelKey: 'history', descKey: 'navDescHistory', icon: 'history', group: 'church' },
  { path: '/people', labelKey: 'people', descKey: 'navDescPeople', icon: 'people', group: 'church' },
  { path: '/yegrina', labelKey: 'yegrina', descKey: 'navDescYegrina', icon: 'yegrina', group: 'church' },
  { path: '/organization', labelKey: 'organization', descKey: 'navDescOrganization', icon: 'organization', group: 'church' },
  // 예배·말씀
  { path: '/worship', labelKey: 'worship', descKey: 'navDescWorship', icon: 'worship', group: 'word' },
  { path: '/education', labelKey: 'education', descKey: 'navDescEducation', icon: 'education', group: 'word' },
  { path: '/sermon', labelKey: 'sermon', descKey: 'navDescSermon', icon: 'sermon', group: 'word' },
  { path: '/bible', labelKey: 'bible', descKey: 'navDescBible', icon: 'bible', group: 'word' },
  { path: '/ministry', labelKey: 'ministry', descKey: 'navDescMinistry', icon: 'ministry', group: 'word' },
  { path: '/news?tab=bulletin', labelKey: 'bulletin', descKey: 'navDescBulletin', icon: null, group: 'word' },
  // 함께
  { path: '/events', labelKey: 'events', descKey: 'navDescEvents', icon: 'events', group: 'together' },
  { path: '/seats', labelKey: 'seats', descKey: 'navDescSeats', icon: 'seats', group: 'together' },
  { path: '/serve', labelKey: 'serve', descKey: 'navDescServe', icon: 'serve', group: 'together' },
  { path: '/mission', labelKey: 'mission', descKey: 'navDescMission', icon: 'missionStatus', group: 'together' },
  { path: '/culture', labelKey: 'culture', descKey: 'navDescCulture', icon: 'culture', group: 'together' },
  { path: '/survey', labelKey: 'survey', descKey: 'navDescSurvey', icon: 'survey', group: 'together' },
  { path: '/news', labelKey: 'news', descKey: 'navDescNews', icon: 'news', group: 'together' },
  { path: '/news?tab=new-family', labelKey: 'navNewFamilyAlbum', descKey: 'navDescNewFamily', icon: null, group: 'together' },
  // 나의 신앙
  { path: '/today', labelKey: 'todayChurch', descKey: 'navDescTodayChurch', icon: 'todayChurch', group: 'faith' },
  { path: '/companion', labelKey: 'companion', descKey: 'navDescCompanion', icon: 'companion', group: 'faith' },
  { path: '/groups', labelKey: 'myGroups', descKey: 'navDescMyGroups', icon: 'myGroups', group: 'faith' },
  { path: '/classes', labelKey: 'classNote', descKey: 'navDescClassNote', icon: 'classNote', group: 'faith' },
  { path: '/garden', labelKey: 'garden', descKey: 'navDescGarden', icon: 'garden', group: 'faith', accent: true },
  { path: '/bluemarble', labelKey: 'bluemarble', descKey: 'navDescBluemarble', icon: 'bluemarble', group: 'faith', accent: true },
  { path: '/bible/typing', labelKey: 'bibleTyping', descKey: 'navDescBibleTyping', icon: 'bibleTyping', group: 'faith', accent: true },
  { path: '/handwriting', labelKey: 'handwritingContest', descKey: 'navDescHandwritingContest', icon: 'handwritingContest', group: 'faith', accent: true },
  { path: '/answered-prayers', labelKey: 'answeredPrayers', descKey: 'navDescAnsweredPrayers', icon: 'answeredPrayers', group: 'faith', accent: true },
  { path: '/intercession', labelKey: 'intercession', descKey: 'navDescIntercession', icon: 'intercession', group: 'faith', accent: true },
]

/** 지금 보여도 되는 메뉴만 — 베타에선 교회 화면이 빠지고 성경 화면이 들어온다 */
export const NAV_CATALOG: NavEntry[] = IS_BETA
  ? [...ALL_ENTRIES.filter((e) => !isHiddenPath(e.path)), ...BETA_ENTRIES]
  : ALL_ENTRIES

const byPath = new Map([...ALL_ENTRIES, ...BETA_ENTRIES].map((e) => [e.path, e]))

/** 경로 하나 → 카탈로그 항목. 없는 경로는 오타 — 개발 중엔 바로 알린다 */
export const navEntry = (path: string): NavEntry => {
  const entry = byPath.get(path)
  if (!entry) {
    if (import.meta.env.DEV) throw new Error(`navCatalog: 등록되지 않은 경로 ${path}`)
    // 프로덕션에선 빈 껍데기 대신 첫 항목처럼 죽지 않게 — 실제로는 DEV 에서 잡힌다
    return { path, labelKey: 'home', descKey: 'home', icon: null, group: 'church' }
  }
  return entry
}

/** 화면이 고른 순서대로 카탈로그 항목을 뽑는다 */
export const navEntries = (paths: string[]): NavEntry[] => paths.filter((p) => !isHiddenPath(p)).map(navEntry)

/** PC 4칸 묶음 — PC 메가 메뉴 목록과 ⌘K 팔레트 "전체 메뉴"가 같은 묶음·순서를 쓴다(손이 위치를 외우게) */
type MenuSection = { titleKey: keyof Translation; paths: string[] }

export const BETA_MENU_SECTIONS: MenuSection[] = [
  { titleKey: 'betaNavTopRead', paths: ['/bible', '/bible/story', '/bible/plans', '/bible/typing'] },
  { titleKey: 'betaNavTopExplore', paths: ['/bible/situation', '/bible/radio', '/bible/photo-verse', '/bible/atlas', '/bible/genealogy', '/bible/parables'] },
  { titleKey: 'betaNavTopPray', paths: ['/feed', '/groups', '/companion', '/thanks', '/answered-prayers'] },
]

export const DESKTOP_MENU_SECTIONS: MenuSection[] = IS_BETA ? [
  ...BETA_MENU_SECTIONS,
  { titleKey: 'navGroupActivity', paths: ['/garden', '/bluemarble'] },
] : [
  { titleKey: 'navTopChurch', paths: ['/about', '/greeting', '/vision', '/visit', '/floors', '/people', '/yegrina', '/organization', '/history'] },
  { titleKey: 'navTopWord', paths: ['/worship', '/bible', '/sermon', '/ministry', '/education'] },
  { titleKey: 'navTopTogether', paths: ['/news', '/events', '/seats', '/culture', '/serve', '/mission', '/survey'] },
  { titleKey: 'navGroupMyFaith', paths: ['/today', '/companion', '/groups', '/classes', '/garden', '/bluemarble', '/bible/typing', '/handwriting', '/answered-prayers', '/intercession'] },
]

// 현재 위치가 이 항목과 일치하는지 — 쿼리 딥링크는 pathname+search 로, 일반 경로는 하위 경로까지
export const navEntryMatches = (entry: Pick<NavEntry, 'path'>, pathname: string, search: string): boolean => {
  if (entry.path.includes('?')) return `${pathname}${search}`.startsWith(entry.path)
  // 베타 메뉴엔 /bible 아래 화면이 따로 있다 — '/bible' 은 읽기 화면(/bible, /bible/43/3)일 때만 켠다
  if (IS_BETA && entry.path === '/bible') return /^\/bible(\/\d+(\/|$)|$)/.test(pathname)
  return pathname === entry.path || pathname.startsWith(`${entry.path}/`)
}
