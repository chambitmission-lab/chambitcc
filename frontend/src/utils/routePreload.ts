import type { ComponentType } from 'react'
import type { TodayChurch } from '../api/todayChurch'
import { tokenStore } from './tokenStore'
import { IS_BETA, isHiddenPath } from '../config/site.mjs'
import { preloadBudget, scheduleAfterFirstScreen } from './idlePreload'
import { warmRouteThemeAssets } from './themeAssets'
import { withChurchHistory } from '../api/churchHistory'
import { withMissionRoster } from '../api/missionRoster'
import { warmLampMap } from '../pages/Mission/lampMapLoader'
import { withRequestPriority } from '../api/utils/request'
import { loadHome } from './homeChunk'
import { isNewsChristmasSeason } from './newsChristmas'
import { isGroupsChristmasSeason, loadGroupsXmas } from './groupsChristmas'

type RouteLoader = () => Promise<{ default: ComponentType }>

const loadMission = withMissionRoster(() => import('../pages/Mission/Mission'))

// 기도방 상세 — /groups 카드 터치·호버 때 미리 받는다 (lazy 와 같은 함수 공유)
export const groupDetailLoader: RouteLoader = () => import('../pages/Groups/GroupDetail')
// 일정 상세 — /events 히어로·어젠다 카드 터치·호버 때 미리 받는다 (lazy 와 같은 함수 공유)
export const eventDetailLoader: RouteLoader = () => import('../pages/Events/EventDetail')
// 우리반 하위 화면 — 반 홈 '바로가기'·하위 레일 호버·터치 때 미리 받는다 (lazy 와 같은 함수 공유)
export const classReportLoader: RouteLoader = () => import('../pages/ClassRoom/ClassReport')
export const classAttendanceLoader: RouteLoader = () => import('../pages/ClassRoom/ClassAttendance')
export const classAlbumLoader: RouteLoader = () => import('../pages/ClassRoom/ClassAlbum')
// 처음 만나는 성경 화 읽기 — 지도 카드 터치·호버 때 미리 받는다 (lazy 와 같은 함수 공유)
export const storyEpisodeLoader: RouteLoader = () => import('../pages/Bible/Story/StoryEpisode')
// 동행 상세 — /companion 짝 카드·홈 발자국 버튼이 뜨는 순간 미리 받는다 (lazy 와 같은 함수 공유)
export const companionDetailLoader: RouteLoader = () => import('../pages/Companion/CompanionDetail')

// 홈 카드·성경 도크·메뉴 꼬리 링크로만 들어오는 화면 — 메뉴 카탈로그엔 없어 테이블에서 빠져 있었다.
// 라우터가 전환을 startTransition 으로 돌려 청크가 올 때까지 이전 화면에 멈춰 보이던 곳들.
// 메뉴 스윕(preloadMenuRoutes)엔 넣지 않고 deepLinkRouteLoaders 로만 잡는다 — 라우트 lazy 와 같은 함수를 쓴다
export const thanksLoader: RouteLoader = () => import('../pages/Thanks/Thanks')
export const prayerTopicsLoader: RouteLoader = () => import('../pages/Prayer/WeeklyPrayerTopics')
export const meditationLoader: RouteLoader = () => import('../pages/Bible/Meditation/MeditationPage')
export const verseAlarmLoader: RouteLoader = () => import('../pages/Bible/VerseAlarm/VerseAlarmPage')
export const genealogyLoader: RouteLoader = () => import('../pages/Bible/Genealogy/Genealogy')
// 층별 안내 예전 화면 — 새 화면 시범 운영 띠로만 들어온다(메뉴 스윕엔 넣지 않는다)
export const floorsClassicLoader: RouteLoader = () => import('../pages/Floors/classic/FloorsClassic')
// 약속과 성취 지도 — 읽기 화면 약속 시트의 꼬리 링크로만 들어온다 (메뉴 스윕엔 넣지 않는다)
export const promiseMapLoader: RouteLoader = () => import('../pages/Bible/Messiah/PromiseMap')
// 성경 라디오 — 홈 배너·/bible 허브 타일로 들어온다 (메뉴 스윕엔 넣지 않는다)
export const radioLoader: RouteLoader = () => import('../pages/Bible/Radio/RadioPage')
// 성경 속 그 자리(3D) — 읽기 화면 카드·스토리 지도로 들어온다. three.js 가 딸려 와 메뉴 스윕엔 넣지 않는다
export const dioramaLoader: RouteLoader = () => import('../pages/Bible/Diorama/DioramaPage')
// 예수님의 비유 도감 — /bible 허브 타일·카드로 들어온다
export const parablesLoader: RouteLoader = () => import('../pages/Bible/Parables/ParablesPage')
export const pastorHomeLoader: RouteLoader = () => import('../pages/Pastor/PastorHome')
// 한 해 기도제목 카드 쓰기 — 홈 배너 목적지. routes/churchRoutes 의 lazy 가 같은 함수를 쓴다
export const prayerCardLoader: RouteLoader = () => import('../pages/PrayerCard/PrayerCardPage')
// 기도멍(비 오는 창가) — /prayer-focus 첫 화면 '그냥 머물기' 버튼으로만 들어온다 (메뉴 스윕엔 넣지 않는다)
export const prayerRestLoader: RouteLoader = () => import('../pages/PrayerRest')

// 관리자 화면 — 관리 메뉴(AdminMenu) 항목 호버·터치 때 받는다. 메뉴 스윕·유휴 프리로드엔 넣지 않는다
// (29개를 관리자가 아닌 사람까지 받을 이유가 없다). routes/adminRoutes.tsx 의 lazy 가 같은 함수를 쓴다
// satisfies — 각 로더의 모듈 타입을 지켜야 lazy(adminRouteLoaders['/admin/care']) 가 scope 같은 props 를 잃지 않는다
export const adminRouteLoaders = {
  '/admin': () => import('../pages/Admin/AdminDashboard'),
  '/admin/care': () => import('../pages/Admin/CareRadar'),
  '/admin/notifications': () => import('../pages/Admin/NotificationManagement'),
  '/admin/daily-verse': () => import('../pages/Admin/DailyVerseManagement'),
  '/admin/bulletins': () => import('../pages/Admin/BulletinManagement'),
  '/admin/news': () => import('../pages/Admin/NewsManagement'),
  '/admin/new-family': () => import('../pages/Admin/NewFamilyManagement'),
  '/admin/event-albums': () => import('../pages/Admin/EventAlbumManagement'),
  '/admin/push': () =>
    import('../pages/Admin/PushNotificationManagement').then((m) => ({ default: m.PushNotificationManagement })),
  '/admin/events': () => import('../pages/Admin/EventManagement'),
  '/admin/users': () => import('../pages/Admin/UserManagement'),
  '/admin/groups': () => import('../pages/Admin/GroupManagement'),
  '/admin/bible-plans': () => import('../pages/Admin/BiblePlanManagement'),
  '/admin/bible-commentaries': () => import('../pages/Admin/BibleCommentaryManagement'),
  '/admin/situations': () => import('../pages/Admin/SituationManagement'),
  '/admin/chatbot': () => import('../pages/Admin/ChatbotManagement'),
  '/admin/culture': () => import('../pages/Admin/CultureManagement'),
  '/admin/surveys': () => import('../pages/Admin/SurveyManagement'),
  '/admin/handwriting': () => import('../pages/Admin/HandwritingContestManagement'),
  '/admin/seats': () => import('../pages/Admin/SeatEventManagement'),
  '/admin/elections': () => import('../pages/Admin/ElectionManagement'),
  '/admin/intercession': () => import('../pages/Admin/IntercessionManagement'),
  '/admin/organization': () => import('../pages/Admin/OrganizationManagement'),
  '/admin/pastors': () => import('../pages/Admin/PastorManagement'),
  '/admin/people': () => import('../pages/Admin/PeopleManagement'),
  '/admin/education': () => import('../pages/Admin/EducationManagement'),
  '/admin/offering': () => import('../pages/Admin/OfferingManagement'),
  '/admin/council': () => import('../pages/Admin/CouncilManagement'),
  '/admin/feedback': () => import('../pages/Admin/FeedbackManagement'),
  '/admin/client-errors': () => import('../pages/Admin/ClientErrorManagement'),
  '/admin/photo-verse': () => import('../pages/Admin/PhotoVerseManagement'),
  '/admin/bible-radio': () => import('../pages/Admin/BibleRadioManagement'),
  '/admin/bible-diorama': () => import('../pages/Admin/BibleDioramaManagement'),
  '/admin/bible-engagement': () => import('../pages/Admin/BibleEngagementManagement'),
  '/admin/weekly-prayers': () => import('../pages/Admin/WeeklyPrayerManagement'),
  '/admin/prayer-cards': () => import('../pages/Admin/PrayerCardManagement'),
} satisfies Record<string, RouteLoader>

// 햄버거 메뉴에서 진입하는 lazy 페이지들의 동적 import를 한곳에 모음.
// App.tsx의 lazy()와 같은 함수를 공유해야 프리로드한 청크가 그대로 재사용된다.
export const menuRouteLoaders: Record<string, RouteLoader> = {
  '/about': () => import('../pages/About/About'),
  '/greeting': () => import('../pages/Greeting/Greeting'),
  '/vision': () => import('../pages/Vision/Vision'),
  '/visit': () => import('../pages/Visit/Visit'),
  '/floors': () => import('../pages/Floors/Floors'),
  '/organization': () => import('../pages/Organization/Organization'),
  '/people': () => import('../pages/People/People'),
  '/yegrina': () => import('../pages/Yegrina/Yegrina'),
  '/serve': () => import('../pages/Serve/Serve'),
  // 발자취 기록(백엔드 JSON)을 먼저 채우고 연다 — 화면 모듈이 로드 시점에 기록을 가공한다
  '/history': withChurchHistory(() => import('../pages/History/History')),
  '/worship': () => import('../pages/Worship/Worship'),
  '/education': () => import('../pages/Education/Education'),
  '/events': () => import('../pages/Events/EventCalendar'),
  '/culture': () => import('../pages/Culture/Culture'),
  '/sermon': () => import('../pages/Sermon/Sermon'),
  '/bible': () => import('../pages/Bible/BibleStudy'),
  '/ministry': () => import('../pages/Ministry/Ministry'),
  // 성탄 기간엔 장식 청크(+트리·선물 그림)를 화면 청크와 나란히 받는다 — 화면이 로드된 뒤에야 불러 줄을 서던 것.
  // 장식까지 받고 열어야 목록과 장식이 한 번에 뜬다. 다만 느린 망에서 화면을 붙잡지 않게 1.2초만 기다린다
  '/groups': () => {
    const page = import('../pages/Groups/MyGroups')
    if (!isGroupsChristmasSeason()) return page
    const decor = Promise.race([loadGroupsXmas(), new Promise<null>((r) => setTimeout(() => r(null), 1200))])
    return Promise.all([page, decor]).then(([m]) => m)
  },
  '/companion': () => import('../pages/Companion/CompanionList'),
  // 선교사 명단(섬기는 사람들 DB)을 먼저 채우고 연다 — 화면이 명단을 동기로 읽는다
  // 등불 지도 청크(세계 지도 데이터)는 명단·화면 청크를 기다리지 않고 나란히 받는다 — 화면이 뜬 뒤에야
  // 요청이 나가 지도 칸만 늦게 채워지던 것
  '/mission': () => {
    warmLampMap()
    return loadMission()
  },
  // 성탄 기간엔 장식 청크를 화면 청크와 나란히 — 예전엔 화면이 뜬 뒤에야 받아 장식이 한 박자 늦게 얹혔다
  '/news': () => {
    if (isNewsChristmasSeason()) void import('../pages/News/christmas/NewsChristmas').catch(() => undefined)
    return import('../pages/News/News')
  },
  '/garden': () =>
    import('../pages/Garden/Garden').then((m) => ({ default: m.Garden })),
  '/bluemarble': () => import('../pages/Bluemarble/Bluemarble'),
  // 나의 신앙 메뉴·성경 좌측 레일 "필사"
  '/bible/typing': () => import('../pages/Bible/Typing/TypingHome'),
  // 나의 신앙 메뉴·필사 허브 배너 "손글씨 필사대회"
  '/handwriting': () => import('../pages/HandwritingContest/ContestPage'),
  // 성경 하단 도크·좌측 레일 "플랜" — 라우트 lazy 와 같은 로더라 프리로드한 청크를 그대로 쓴다
  '/bible/plans': () => import('../pages/Bible/Plans/PlanList'),
  '/answered-prayers': () => import('../pages/Prayer/AnsweredPrayers'),
  '/intercession': () => import('../pages/Intercession/Intercession'),
  '/account': () => import('../pages/Account/AccountSettings'),
  '/feedback': () => import('../pages/Feedback/Feedback'),
  '/profile': () => import('../pages/Profile/Profile'),
  '/prayer-focus': () => import('../pages/PrayerFocus'),
  // PC 좌측 레일 "신앙 여정"
  '/growth': () => import('../pages/Growth/Growth'),
  // 홈 히어로 '오늘의 교회' 봉투 목적지 — 봉투가 뜨는 순간 데운다
  '/today': () => import('../pages/TodayChurch/TodayChurch'),
  // 홈 FAB 스피드 다이얼·/bible 허브 도구 타일 "말씀 사진 카드" 목적지
  '/bible/photo-verse': () => import('../pages/Bible/PhotoVerse/PhotoVerse'),
  // /bible 허브 도구 카드·홈 우측 레일 칩 목적지 — 허브가 뜨면 유휴 시간에 미리 받는다
  '/bible/situation': () => import('../pages/Bible/SituationBible'),
  // /bible 허브 도구 타일 "처음 만나는 성경"·"성경 지도여행" — 테이블에 없어 타일을 누른 뒤에야
  // 청크(스토리 gz 43KB·지도 gz 49KB)가 내려왔다. 라우터가 전환을 startTransition 으로 돌려
  // 청크가 올 때까지 허브 화면에 멈춘 듯 보이던 원인. 라우트 lazy 와 같은 로더를 쓴다
  '/bible/story': () => import('../pages/Bible/Story/StoryMap'),
  '/bible/atlas': () => import('../pages/Bible/Atlas/AtlasMap'),
  '/classes': () => import('../pages/ClassRoom/ClassList'),
  '/survey': () => import('../pages/Survey/SurveyList'),
  '/seats': () => import('../pages/Seats/SeatEventList'),
  // 성경 하단 도크·좌측 레일 "단어장" — 테이블에 없어 누른 뒤에야 청크가 내려왔다
  '/bible/wordbook': () => import('../pages/Bible/Wordbook/WordbookPage'),
}

// 청크와 함께 데워 둘 페이지 데이터. 청크만 먼저 받으면 진입 시 껍데기(히어로)는 즉시
// 뜨는데 본문은 API 왕복만큼 늦게 따라와 "두 박자"로 그려진다 — 같은 타이밍에 응답과
// 첫 화면 이미지를 미리 받아 둔다. 청크가 처음 로드될 때 한 번만 호출된다.
// 테마별 히어로 삽화(CSS 배경)는 여기 적지 않는다 — themeAssets.ts 의 라우트 매니페스트가
// 청크 로드 직후 일괄로 데운다(현재 테마 즉시, 반대 테마는 유휴 시간에).
//
// 각 항목은 `run` 으로 실제 선요청 함수를 감싸 부른다 — 유휴 프리로드(preloadNavRoutes 등)는 run 이
// withRequestPriority('low') 라 그 안의 요청이 일반 대기열이 빈 뒤에야 나가고, 호버·터치(preloadRoute 기본)는
// 그대로 보통 요청이다. 2026-10-28 실측: 홈 콜드 마운트에서 프로필·신앙 여정 선요청(서버 1초짜리 집계 4~5개)이
// 알림·레일보다 앞줄에 서서 첫 화면을 1초 넘게 밀었다.
type Run = <T>(fn: () => T) => T
const routeDataPrefetchers: Record<string, (run: Run) => Promise<void>> = {
  '/greeting': (run) => import('../pages/Greeting/prefetch').then((m) => run(() => m.prefetch())),
  // 하단 네비 1순위 목적지 — 책 목록(+로그인 시 진행률·이어읽기)을 청크와 같이 데운다
  '/bible': (run) => import('../pages/Bible/prefetch').then((m) => run(() => m.prefetchBibleHub())),
  // 하단 네비 목적지 — 캐시가 아예 없을 때만(coldOnly) 받아 둔다. 무거운 집계 API 라
  // 앱을 켤 때마다 부르진 않고, 재로그인·배포 직후 같은 콜드 진입의 전체 로딩만 없앤다
  '/profile': (run) =>
    import('../pages/Profile/prefetch').then((m) => run(() => m.prefetchProfile(undefined, true))),
  // 교육과 훈련 트리(공개, 8KB gzip) — 청크·히어로는 미리 받는데 트리가 빠져 있어 진입 시
  // 히어로 → 스켈레톤 → 본문의 두 박자가 남았다. 같이 쓰는 useAboutContent 는 로컬
  // placeholder 캐시가 있어 화면을 막지 않는다.
  '/education': (run) =>
    Promise.all([import('../hooks/useEducation'), import('../config/queryClient')]).then(
      ([m, q]) => run(() => m.prefetchEducationTree(q.queryClient)),
    ),
  // 기도방 목록 — 내 방(/my)·둘러보기(/discover)·커버 한 단어 서체를 청크와 같이 데운다.
  // 둘러보기는 홈 묶음에 없어 진입할 때마다 콜드였다
  '/groups': (run) =>
    Promise.all([import('../pages/Groups/prefetch'), import('./auth')]).then(([m, a]) => {
      if (a.isAuthenticated()) run(() => m.prefetchGroupsList())
    }),
  // 카테고리 목록 + 오늘의 위로 말씀 구절 — 청크만 받아 두면 진입 시 API 두 왕복이 직렬로 남는다
  // 칭호 도감 — 프로필 칭호 필·메뉴 목적지. GET /titles 는 평가까지 도는 무거운 요청이라 coldOnly
  '/garden': (run) =>
    Promise.all([import('../hooks/useTitles'), import('../config/queryClient'), import('./auth')]).then(
      ([m, q, a]) => {
        if (a.isAuthenticated()) run(() => m.prefetchTitles(q.queryClient, true))
      },
    ),
  // 바이블 퀘스트 — 화면 전체가 /state 응답을 기다리므로 청크와 나란히 상태·칸·토끼를 띄운다
  '/bluemarble': (run) =>
    Promise.all([import('../hooks/useBluemarble'), import('../config/queryClient'), import('./auth')]).then(
      ([m, q, a]) => {
        if (a.isAuthenticated()) run(() => m.prefetchQuest(q.queryClient))
      },
    ),
  // 주간 스토리 — 프로필 스토리 카드 목적지 (키는 deepLinkRouteLoaders 의 key)
  'weekly-story': (run) =>
    Promise.all([import('../hooks/useWeeklyStory'), import('../config/queryClient'), import('./auth')]).then(
      ([m, q, a]) => {
        if (a.isAuthenticated()) run(() => m.prefetchWeeklyStory(q.queryClient, true))
      },
    ),
  // 신앙 여정 — 프로필 여정 카드·PC 레일 목적지. 캐시가 없을 때만(coldOnly)
  '/growth': (run) =>
    Promise.all([import('../hooks/useGrowth'), import('../config/queryClient'), import('./auth')]).then(
      ([m, q, a]) => {
        if (a.isAuthenticated()) run(() => m.prefetchGrowth(q.queryClient, true))
      },
    ),
  // 오늘의 교회 — 데이터는 홈 묶음이 이미 심었다. 남는 건 손글씨(Nanum Pen) 서체: 한글 웹폰트는
  // unicode-range 조각이라 스타일시트만 붙여선 안 받고, 글자가 그려진 뒤에야 조각을 받아 진입 시
  // 폴백 서체 → 손글씨로 한 박자 늦게 바뀌었다. 기록 글자로 조각까지 미리 받아 둔다.
  '/today': (run) =>
    Promise.all([
      import('../pages/TodayChurch/memoryCopy'),
      import('../config/queryClient'),
      import('../pages/TodayChurch/memoryPathArt'),
      import('../hooks/queryKeys'),
      import('../pages/TodayChurch/polaroidArt'),
    ]).then(([m, q, path, keys, pol]) => {
      // 히어로 그림(지금 테마 한 장)도 같이 — <img> 라 화면이 그려진 뒤에야 요청이 나가던 것
      // 교회 탭 폴라로이드(어제의 장르 사진 한 장)도 — 인라인 배경이라 탭이 그려진 뒤에야 요청이 나가던 것
      if (preloadBudget() === 'full') {
        const data = q.queryClient.getQueryData<TodayChurch>(keys.todayChurchKeys.today())
        void path.warmMemoryHero(data)
        void pol.warmPolaroid(data)
      }
      return run(() => m.warmMemoryFonts(q.queryClient))
    }),
  '/bible/situation': (run) =>
    Promise.all([import('../hooks/useSituation'), import('../config/queryClient')]).then(
      ([m, q]) => run(() => m.prefetchSituation(q.queryClient)),
    ),
  // 지도여행 — 여권 도장(방문 기록)은 화면이 마운트된 뒤에야 받아 지도 → 도장 순으로 두 박자였다.
  // 스토리 진행은 허브가 이미 같은 키로 들고 있어(useStoryProgress) 따로 데우지 않는다
  '/bible/atlas': (run) =>
    Promise.all([import('../pages/Bible/Atlas/atlasProgress'), import('../config/queryClient'), import('./auth')]).then(
      ([m, q, a]) => {
        if (a.isAuthenticated()) run(() => m.prefetchAtlasProgress(q.queryClient))
      },
    ),
  // 말씀 필사 허브 — 메뉴 호버·성경 허브 타일 pointerdown 때 묶음을 청크와 같이. 캐시가 아예 없을 때만(coldOnly)
  '/bible/typing': (run) =>
    Promise.all([import('../hooks/useBibleTyping'), import('../config/queryClient')]).then(
      ([m, q]) => run(() => m.prefetchTypingHome(q.queryClient, true)),
    ),
  // 읽기 플랜 — 목록·오늘의 읽기 묶음. 캐시가 아예 없을 때만(coldOnly)
  '/bible/plans': (run) =>
    Promise.all([import('../hooks/useBiblePlan'), import('../config/queryClient')]).then(
      ([m, q]) => run(() => m.prefetchPlanOverview(q.queryClient, true)),
    ),
  // 손글씨 필사대회 — 목록 + 첫 대회 상세(공개 API). 캐시가 아예 없을 때만(coldOnly)
  '/handwriting': (run) =>
    Promise.all([import('../hooks/useHandwritingContest'), import('../config/queryClient')]).then(
      ([m, q]) => run(() => m.prefetchContestPage(q.queryClient, true)),
    ),
  // 내 단어장 — 첫 페이지(30개, 구절 본문 포함)를 청크와 같이. 로그인 전엔 훅도 꺼져 있어 받지 않는다
  '/bible/wordbook': (run) =>
    Promise.all([import('../hooks/useBibleWordNote'), import('../config/queryClient')]).then(
      ([m, q]) => run(() => m.prefetchWordbook(q.queryClient, true)),
    ),
  // 좌석 예약 — 행사 목록(공개 API, 로그인 시 내 좌석 포함)을 청크와 같이. 캐시가 없을 때만
  '/seats': (run) =>
    Promise.all([import('../hooks/useSeatEvents'), import('../config/queryClient')]).then(
      ([m, q]) => run(() => m.prefetchSeatEvents(q.queryClient, true)),
    ),
  // 설교 — 목록 첫 페이지 + 최신 설교 인용절. 청크만 받아 두면 진입 시 목록 → 인용절 두 왕복이 직렬로 남았다
  '/sermon': (run) => import('../pages/Sermon/prefetch').then((m) => run(() => m.prefetchSermonPage())),
  // 일정 달력 — 목록(한 번에 200건)과 히어로 사진. 사진은 100KB 안팎이라 절약 모드·느린 망의 예열에선 뺀다
  '/events': (run) =>
    import('../pages/Events/prefetch').then((m) =>
      run(() => m.prefetchEventsRoute(undefined, { photo: preloadBudget() === 'full' })),
    ),
}

const runNow: Run = (fn) => fn()
const runLow: Run = (fn) => withRequestPriority('low', fn)

export interface PreloadRouteOptions {
  /** 유휴 프리로드 — 데이터 선요청을 'low' 로 보낸다(화면 요청이 다 나간 뒤 조용해져야 출발). 호버·터치는 false */
  idle?: boolean
}

// 하단 네비 목적지 — 사용자가 가장 먼저 누르는 곳이라 메뉴 페이지들보다 먼저 받아둔다
export const NAV_ROUTES = ['/bible', '/prayer-focus', '/profile']

// 비로그인 방문자가 랜딩에서 실제로 갈 수 있는 공개 페이지. 로그인 전용 페이지
// (소그룹·계정·프로필·기도·성장·정원·캡슐 등)는 첫 방문자 대다수가 쓰지 않고
// 이탈하므로 미리 받지 않는다 — Vercel 대역폭과 모바일 데이터 낭비를 막는다.
const PUBLIC_MENU_ROUTES = ['/about', '/greeting', '/visit', '/people', '/worship', '/education', '/sermon', '/events', '/news', '/bible']

// 알림 '바로가기'·푸시로 들어오는 딥링크 경로. :id가 붙어 메뉴 테이블에 못 넣는데,
// 라우터(v7)가 화면 전환을 startTransition으로 돌리기 때문에 청크가 도착할 때까지
// 이전 화면(홈)을 그대로 붙잡고 있는다 → 모바일에선 "홈에 갔다가 상세로" 두 번
// 이동한 것처럼 보인다. 링크가 화면에 뜨는 순간 미리 받아두면 탭 즉시 전환된다.
// (loaded/inflight 키는 경로가 아니라 아래 key — /capsule/1 과 /capsule/2 는 같은 청크)
const deepLinkRouteLoaders: { key: string; match: RegExp; load: RouteLoader }[] = [
  { key: 'capsule/new', match: /^\/capsule\/new$/, load: () => import('../pages/Capsule/CapsuleCreate') },
  { key: 'capsule/invite', match: /^\/capsule\/invite\//, load: () => import('../pages/Capsule/CapsuleInvite') },
  { key: 'capsule/detail', match: /^\/capsule\/[^/]+$/, load: () => import('../pages/Capsule/CapsuleOpen') },
  { key: 'capsule', match: /^\/capsule$/, load: () => import('../pages/Capsule/CapsuleList') },
  { key: 'classes/join', match: /^\/classes\/join\//, load: () => import('../pages/ClassRoom/JoinClass') },
  { key: 'classes/detail', match: /^\/classes\/[^/]+$/, load: () => import('../pages/ClassRoom/ClassHome') },
  // 반 홈 '바로가기' 목적지 — 표에 없어 청크 프리로드가 무효였다. 라우터가 전환을 startTransition 으로
  // 돌려 청크가 올 때까지 반 홈에 멈춰 보이던 곳 (데이터는 pages/ClassRoom/classSubPage 가 같은 순간 데운다)
  { key: 'classes/report', match: /^\/classes\/[^/]+\/report$/, load: classReportLoader },
  { key: 'classes/attendance', match: /^\/classes\/[^/]+\/attendance$/, load: classAttendanceLoader },
  { key: 'classes/album', match: /^\/classes\/[^/]+\/album$/, load: classAlbumLoader },
  // 프로필 스토리 카드 목적지 — 메뉴 테이블에 없어 청크 프리로드 대상이 아니었다
  { key: 'weekly-story', match: /^\/weekly-story$/, load: () => import('../pages/WeeklyStory/WeeklyStory') },
  // 발자취 시범 화면 — 기존 /history 상단 배너로만 들어오므로 메뉴 프리로드에 넣지 않는다
  { key: 'floors/classic', match: /^\/floors\/classic$/, load: floorsClassicLoader },
  { key: 'survey/detail', match: /^\/survey\/[^/]+$/, load: () => import('../pages/Survey/SurveyDetail') },
  // 기도제목 카드 — 연말·연초 홈 배너로만 들어온다(메뉴에 없다)
  { key: 'prayer-card', match: /^\/prayer-card$/, load: prayerCardLoader },
  { key: 'pastor/prayer-cards', match: /^\/pastor\/prayer-cards$/, load: () => import('../pages/Pastor/PastorPrayerCards') },
  { key: 'seats/detail', match: /^\/seats\/[^/]+$/, load: () => import('../pages/Seats/SeatEventDetail') },
  // 일정 상세 — 표에 없어 청크 프리로드가 무효였다. 라우터가 전환을 startTransition 으로 돌려
  // 청크가 올 때까지 목록 화면에 멈춰 보이던 곳 (푸시·알림 딥링크도 여기로 들어온다)
  { key: 'events/detail', match: /^\/events\/[^/]+$/, load: eventDetailLoader },
  // 선거는 메뉴에 없다(선거인에게만 열림) — 홈 배너·링크로만 들어오므로 메뉴 프리로드에 넣지 않는다
  { key: 'elections', match: /^\/elections$/, load: () => import('../pages/Election/ElectionList') },
  { key: 'elections/detail', match: /^\/elections\/[^/]+$/, load: () => import('../pages/Election/ElectionDetail') },
  // 홈 카드 목적지 — 감사 티커·공동 기도제목 배너·묵상 카드(알람·이어서 묵상)·PC 레일 벤토
  { key: 'thanks', match: /^\/thanks$/, load: thanksLoader },
  { key: 'prayer-rest', match: /^\/prayer-rest$/, load: prayerRestLoader },
  { key: 'prayer-topics', match: /^\/prayer-topics$/, load: prayerTopicsLoader },
  { key: 'bible/meditation', match: /^\/bible\/meditation$/, load: meditationLoader },
  { key: 'bible/alarm', match: /^\/bible\/alarm$/, load: verseAlarmLoader },
  // 성경 도크·레일 "가계도" — 도크의 warmRoute 가 부르는데 테이블에 없어 무효였다
  { key: 'bible/genealogy', match: /^\/bible\/genealogy$/, load: genealogyLoader },
  { key: 'bible/promises', match: /^\/bible\/promises$/, load: promiseMapLoader },
  { key: 'bible/parables', match: /^\/bible\/parables$/, load: parablesLoader },
  { key: 'bible/radio', match: /^\/bible\/radio$/, load: radioLoader },
  { key: 'bible/diorama', match: /^\/bible\/diorama$/, load: dioramaLoader },
  // 스토리 화 읽기 — 지도 카드·허브 '돌아가기' 칩이 부른다. 본문·절 선요청은 Story/storyWarm 이 한다
  { key: 'bible/story/episode', match: /^\/bible\/story\/[^/]+$/, load: storyEpisodeLoader },
  // 동행 상세 — 표에 없어 짝 카드를 누른 뒤에야 청크가 내려왔다(그동안 목록에 멈춰 보임).
  // 상세 데이터는 hooks/useCompanion 의 warmCompanion 이 같은 순간 데운다
  { key: 'companion/detail', match: /^\/companion\/[^/]+$/, load: companionDetailLoader },
  // 목회자 홈 — 햄버거 메뉴 꼬리 링크(목회자에게만). 영역 안 섹션은 pages/Pastor/prefetch 가 데운다
  { key: 'pastor', match: /^\/pastor$/, load: pastorHomeLoader },
  // 비로그인 랜딩 "먼저 둘러볼게요" — 홈 피드 청크는 토큰이 있을 때만 미리 받아 두므로 버튼 호버·터치 때 데운다
  { key: 'feed', match: /^\/feed$/, load: loadHome },
]

// 진행 중인 로드는 promise 자체를 캐싱한다. Set으로 "시작했음"만 기록하면
// 아직 안 끝난 로드에 await 해도 즉시 resolve돼서 청크 없이 이동하게 된다.
const inflight = new Map<string, Promise<void>>()
const loaded = new Set<string>()

/** 경로 → (캐시 키, 청크 로더). 쿼리·해시·끝 슬래시는 떼고 본다 */
const resolveLoader = (path: string): { key: string; load: RouteLoader } | null => {
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, '') || '/'

  const menu = menuRouteLoaders[clean]
  if (menu) return { key: clean, load: menu }

  const admin = (adminRouteLoaders as Record<string, RouteLoader | undefined>)[clean]
  if (admin) return { key: clean, load: admin }

  const deep = deepLinkRouteLoaders.find((r) => r.match.test(clean))
  return deep ? { key: deep.key, load: deep.load } : null
}

// 이미 받아둔 청크인지 동기로 확인 — 스피너를 한 프레임도 깜빡이지 않게 하는 데 쓴다
export const isRoutePreloaded = (path: string): boolean => {
  const resolved = resolveLoader(path)
  return resolved ? loaded.has(resolved.key) : false
}

// 실패(오프라인 등) 시 캐시에서 제거해 다음 기회에 재시도할 수 있게 한다
export const preloadRoute = (path: string, options: PreloadRouteOptions = {}): Promise<void> => {
  // 베타에서 감춘 교회 화면은 받아 둘 까닭이 없다
  const resolved = isHiddenPath(path) ? null : resolveLoader(path)
  if (!resolved) return Promise.resolve()
  const run = options.idle ? runLow : runNow

  const cached = inflight.get(resolved.key)
  if (cached) {
    // 청크는 한 번 받으면 끝이지만 데이터는 아니다 — 같은 탭에서 다시 로그인하면 캐시가 통째로
    // 비워지는데(queryClient.clear), 여기서 그냥 돌아가면 선요청이 영영 다시 돌지 않는다.
    // 선요청은 전부 staleTime 가드가 있어 캐시가 신선하면 요청 없이 끝난다.
    if (loaded.has(resolved.key)) void routeDataPrefetchers[resolved.key]?.(run).catch(() => undefined)
    return cached
  }

  const promise = resolved
    .load()
    .then(() => {
      loaded.add(resolved.key)
      // 데이터 선요청 실패는 청크 프리로드 성공과 무관하다 — 진입 시 훅이 다시 받는다
      void routeDataPrefetchers[resolved.key]?.(run).catch(() => undefined)
      // 히어로 삽화는 CSS 배경이라 청크를 받아 둬도 화면이 그려진 뒤에야 요청이 나간다 —
      // 청크와 같은 시점에 현재 테마 파일을 데운다. 3G 이하 예산에선 청크만 받는다.
      if (preloadBudget() === 'full') void warmRouteThemeAssets(path).catch(() => undefined)
    })
    .catch(() => {
      inflight.delete(resolved.key)
    })
  inflight.set(resolved.key, promise)
  return promise
}

// /capsule "새 캡슐 봉인하기" 버튼(목록 히어로·PC 레일) — 호버·누르는 순간 청크와 1단계 삽화(매니페스트)를 같이.
// 유휴 프리로드가 이미 받았으면 즉시 돌아온다
export const warmCapsuleCreate = (): void => {
  void preloadRoute('/capsule/new')
}

// 하단 네비 3개는 동시에 받는다 (순차로 돌리면 마지막 것이 몇 초씩 밀린다).
// 첫 화면 리소스(히어로·아이콘 폰트·홈 API)와 대역폭을 다투지 않게 `load` 뒤에 시작하되,
// 콜드 스타트 직후 누른 첫 탭이 먹히도록 settle 여유는 두지 않는다.
export const preloadNavRoutes = (): Promise<void> => {
  if (preloadBudget() === 'none') return Promise.resolve()
  return new Promise((resolve) => {
    scheduleAfterFirstScreen(
      () => void Promise.all(NAV_ROUTES.map((path) => preloadRoute(path, { idle: true }))).then(() => resolve()),
      { settleMs: 0, idleTimeoutMs: 1500 },
    )
  })
}

// 메뉴가 열리는 순간·헤더 메뉴에 마우스가 올라온 순간 호출 — 네트워크를 몰아치지 않게 순차로 받는다.
// 청크를 전부 받은 뒤엔 즉시 돌아온다: 안 그러면 헤더 위를 지나갈 때마다 36개를 다시 훑으며
// preloadRoute 가 staleTime 지난 데이터 선요청(/bible·/greeting·/bible/situation)을 재발사했다.
// 특정 화면의 데이터를 데우는 건 그 항목을 호버할 때 preloadRoute(path) 하나만 한다.
//
// 청크 하나를 받을 때마다 유휴 틱을 한 번 기다린다 — 청크는 SW 캐시에서 0ms 에 오지만 모듈 평가는
// 메인 스레드 작업이라, 연달아 붙으면 메뉴 pop-in·호버 말풍선·관리 패널 렌더를 밀었다
// (2026-11-02 실측: 열자마자 JS 92개·CSS 28개·이미지 55개가 2초 안에 쏟아지며 84ms 롱태스크).
// 스윕은 한 번에 하나만 돈다 — 헤더 호버와 메뉴 열기가 겹쳐 두 루프가 번갈아 돌지 않게.
const nextIdle = (): Promise<void> =>
  new Promise((resolve) => {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(() => resolve(), { timeout: 1000 })
    } else {
      window.setTimeout(resolve, 50)
    }
  })

let menuChunksWarm = false
let menuSweep: Promise<void> | null = null
export const preloadMenuRoutes = (): Promise<void> => {
  if (menuChunksWarm) return Promise.resolve()
  if (!menuSweep) {
    menuSweep = runMenuSweep().finally(() => {
      menuSweep = null
    })
  }
  return menuSweep
}

const runMenuSweep = async (): Promise<void> => {
  // 비로그인: 공개 페이지만 순차로 (로그인하면 HomeGate 가 다시 마운트되며 전체 프리로드)
  if (!tokenStore.getAccess()) {
    for (const path of PUBLIC_MENU_ROUTES) {
      await nextIdle()
      await preloadRoute(path, { idle: true })
    }
    return
  }
  // 네비 목적지를 먼저 확보한 뒤 나머지 메뉴 페이지를 채운다
  await preloadNavRoutes()
  const all = [...NAV_ROUTES, ...Object.keys(menuRouteLoaders)].filter((path) => !isHiddenPath(path))
  for (const path of all) {
    await nextIdle()
    await preloadRoute(path, { idle: true })
  }
  // 실패(오프라인)한 청크가 있으면 다음 기회에 다시 돈다
  menuChunksWarm = all.every((path) => loaded.has(path))
}

// 로그인 직후 유휴 시간에 미리 받아둘 "다음에 갈 확률이 높은" 곳만 — 하단 네비 3개 +
// 홈에서 한 탭 거리인 화면. 25개 메뉴 청크(~1MB)를 통째로 받으면 홈 API 요청과
// 대역폭을 다투고 모바일 데이터를 태운다. 나머지는 메뉴를 여는 순간(preloadMenuRoutes)
// 이나 링크 호버/터치 때 받는다.
// 홈 카드에서 바로 가는 감사·공동 기도제목·묵상·구절 알람도 한 탭 거리다 (합쳐 gz 30KB 안팎)
const IDLE_PRELOAD_ROUTES = [
  ...NAV_ROUTES, '/sermon', '/events', '/news', '/groups', '/growth',
  '/thanks', '/prayer-topics', '/bible/meditation', '/bible/alarm',
]

// 비로그인 방문자가 랜딩에서 실제로 누르는 곳만 — 공개 메뉴 9개(성경 청크만 gz 120KB 등
// 합계 JS 1.5MB)를 첫 방문마다 받는 건 랜딩 히어로·API 와 대역폭을 다투는 낭비였다.
// 나머지 공개 페이지는 메뉴를 여는 순간(preloadMenuRoutes) 받는다.
const GUEST_IDLE_ROUTES = IS_BETA ? ['/bible/story', '/bible', '/bible/situation'] : ['/about', '/worship', '/sermon', '/visit', '/bible']

// 명단 투표(/vote)로 들어온 휴대폰은 투표만 하고 나간다 — 수백 대가 LTE 로 같은 순간 들어오는데
// 다른 화면의 청크·삽화·데이터(성경 책 목록·설교 목록)를 미리 받으면 기지국 대역과 백엔드를 투표와 다툰다.
// HashRouter 라 경로는 hash 에 있다.
const onVoteRoute = (): boolean => /^#\/vote(\/|\?|$)/.test(window.location.hash)

const preloadLikelyRoutes = async (): Promise<void> => {
  if (onVoteRoute()) return
  const budget = preloadBudget()
  if (budget === 'none') return

  if (!tokenStore.getAccess()) {
    for (const path of budget === 'essential' ? [IS_BETA ? '/bible/story' : '/about'] : GUEST_IDLE_ROUTES) {
      await preloadRoute(path, { idle: true })
    }
    return
  }
  await preloadNavRoutes()
  if (budget === 'essential') return
  for (const path of IDLE_PRELOAD_ROUTES) {
    await preloadRoute(path, { idle: true })
  }
}

// 첫 화면이 완전히 그려진 뒤(load + 여유 시간) 브라우저 유휴 시간에 미리 받아두기.
// 예전엔 requestIdleCallback 이 첫 페인트 직후(≈300ms)에 불려 LCP 이미지·아이콘 폰트와
// 다퉜다 — dynamic import() 는 High 우선순위라 "유휴"여도 대역폭은 양보하지 않는다.
export const schedulePreloadOnIdle = (): void => {
  scheduleAfterFirstScreen(() => void preloadLikelyRoutes())
}
