import { useState, useRef, useEffect, useCallback, lazy, Suspense, type ComponentProps } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useIsRestoring, useQueryClient } from '@tanstack/react-query'
import { armHomeBundle, useHomeSummary } from '../../hooks/useHomeSummary'
import { useHomeRail } from '../../hooks/useHomeRail'
import { scheduleAfterFirstScreen, preloadBudget } from '../../utils/idlePreload'
import ErrorBoundary from '../../components/common/ErrorBoundary'
import { lazyModal } from '../../utils/lazyModal'
import type * as GroupModals from '../../components/prayer/GroupModals'
// 열어야만 보이는 모달·PC 전용 레일은 별도 청크 — 홈 첫 로드 번들에서 제외한다.
// 모달은 raw React.lazy 가 아니라 lazyModal 로 뗀다. React.lazy 는 import() 를 미리 불러 청크가
// 캐시돼 있어도 첫 렌더에서 한 번은 suspend 하고, 그 순간 커밋된 null 폴백 때문에 실제 내용은
// 폴백 스로틀(약 300ms) 뒤에야 그려진다 — "한 박자 쉬고 열리는" 느낌의 정체.
// lazyModal 은 .preload() 가 끝나면 Suspense 를 거치지 않고 곧장 그린다.
// 작성·상세 모달은 홈의 1·2순위 액션이라 첫 화면이 그려진 뒤 한가할 때 미리 받아 둔다(아래 idle 블록).
const PrayerComposer = lazyModal(() => import('./components/PrayerComposer'))
const PrayerDetail = lazyModal(() => import('./components/PrayerDetail'))
const HomeRightRail = lazy(() => import('./components/HomeRightRail'))
const CreateGroupModal = lazyModal<ComponentProps<typeof GroupModals.CreateGroupModal>>(() =>
  import('../../components/prayer/GroupModals').then((m) => ({ default: m.CreateGroupModal })),
)
const JoinGroupModal = lazyModal<ComponentProps<typeof GroupModals.JoinGroupModal>>(() =>
  import('../../components/prayer/GroupModals').then((m) => ({ default: m.JoinGroupModal })),
)
const AnswerModal = lazyModal(() => import('../../components/prayer/AnswerModal'))
// 베타에선 교회 카드(공지·설교 메아리·공동기도·중보 짝·설문·선거·올해의 말씀)를 그리지 않는다
import { IS_BETA } from '../../config/site.mjs'
import AnnualThemeVerse from './components/AnnualThemeVerse'
// 감사 작성 — 래퍼는 가볍고(useThanks 는 티커가 이미 씀) 시트 본체만 ThanksComposerLazy 청크
import GlobalThanksComposer from './components/GlobalThanksComposer'
import ThanksComposerLazy from './components/ThanksThread/ThanksComposerLazy'
import HomeNotice from './components/HomeNotice'
import DailyMeditationCard from './components/DailyMeditationCard'
// 타임캡슐·누군가의 기도 카드는 청크로 뗀다(카드 CSS·/intercession 공용 조각이 엔트리에 실리지 않게)
import TimeCapsuleCard from './components/TimeCapsuleCardLazy'
import IntercessionCard from './components/IntercessionCardGate'
import SurveyBanner from './components/SurveyBanner'
import PrayerCardBanner from './components/PrayerCardBanner'
import ElectionBanner from './components/ElectionBanner'
import MannaHomeBanner from './components/MannaHomeBanner'
import RadioHomeBanner from './components/RadioHomeBanner'
import TodayPlanCard from './components/TodayPlanCard'
import SermonTakeawayEcho from './components/SermonTakeawayEcho'
import LiveReadingCard from './components/LiveReadingCard'
import AnsweredPrayersBanner from './components/AnsweredPrayersBanner'
import ThanksTicker from './components/ThanksTicker'
import WeeklyPrayerBanner from './components/WeeklyPrayerBanner'
// 오늘의 감사 — 임시 비활성화. 다시 활성화하려면 아래 import와 <ThanksThread /> 주석을 해제하세요.
// import ThanksThread from './components/ThanksThread'
import SortTabs, { DesktopSortToggle } from './components/SortTabs'
import { useFeedTextScale, type FeedTextScale } from '../../utils/feedTextScale'
import DesktopComposerCard from './components/DesktopComposerCard'
import PrayerFeed from './components/PrayerFeed'
import HomeQuickStrip, { HOME_CARD_IDS } from './components/HomeQuickStrip'
import BottomNavigation from './components/BottomNavigation'
import FeedBackToTop from './components/FeedBackToTop'
import GroupFilter from '../../components/prayer/GroupFilter'
import { usePrayersInfinite, prefetchOtherSortFirstPage } from '../../hooks/usePrayersQuery'
import { usePrayerVisibility } from '../../hooks/usePrayerVisibility'
import { useBottomStickyRail } from '../../hooks/useBottomStickyRail'
import { useAuth } from '../../hooks/useAuth'
import { useLanguage } from '../../contexts/LanguageContext'
import { smoothScrollToElement } from '../../utils/scrollTo'
import { showToast } from '../../utils/toast'
import { safeStorage } from '../../utils/safeStorage'
import { preloadNavRoutes, preloadRoute, isRoutePreloaded } from '../../utils/routePreload'
import { warmPair, PRAYER_WEEK_WINDOW } from '../../utils/themeAssets'
import type { SortType, PrayerFilterType, Prayer } from '../../types/prayer'
import { confirmDialog } from '../../utils/confirmDialog'
import { prayerToastFeedback } from '../../components/prayer/prayerFeedback'
import { holdSecondaryRequests, releaseSecondaryRequests } from '../../utils/requestPriority'

const PRAYER_SORT_KEY = 'home-prayer-sort'

// PC 피드 컬럼 폭 — 글씨를 키우면 한 줄에 담기는 글자가 줄어(480px·17px ≈ 24자) 줄바꿈이 잦아진다.
// 배율만큼 컬럼도 넓혀 한 줄 글자 수를 비슷하게 지킨다. 위 공지 배너 폭도 같은 차이만큼 맞춘다
// (컬럼 합계 + lg:px-6 — 피드 480 + 사이드바 368 + 레일 312, gap 32).
// 1024~1439px 에서 넓힌 폭이 화면보다 크면 피드가 min-w-0 으로 줄어들 뿐 넘치지 않는다.
const FEED_MAX_W: Record<FeedTextScale, string> = {
  base: 'lg:max-w-[480px]',
  large: 'lg:max-w-[552px]',
  xlarge: 'lg:max-w-[624px]',
}
const NOTICE_MAX_W: Record<FeedTextScale, string> = {
  base: 'lg:max-w-[928px]',
  large: 'lg:max-w-[1000px]',
  xlarge: 'lg:max-w-[1072px]',
}
const NOTICE_MAX_W_WIDE: Record<FeedTextScale, string> = {
  base: 'lg:max-w-[1272px]',
  large: 'lg:max-w-[1344px]',
  xlarge: 'lg:max-w-[1416px]',
}
// 우측 레일이 서는 화면 폭 — 좌측 내비 레일(248) + 위 컬럼 합계가 들어갈 만큼
const RAIL_QUERY: Record<FeedTextScale, string> = {
  base: '(min-width: 1440px)',
  large: '(min-width: 1600px)',
  xlarge: '(min-width: 1680px)',
}

const NewHome = () => {
  // PC 기도 피드 글씨 크기 — 피드 컬럼 폭도 함께 따라간다
  const feedScale = useFeedTextScale()
  const location = useLocation()
  const navigate = useNavigate()
  const { requireAuth, requireAuthWithRedirect, isLoggedIn } = useAuth()
  const { t } = useLanguage()
  const [showComposer, setShowComposer] = useState(false)
  // 다른 화면에서 넘겨준 기도 초안 (상황별 성구 '이 마음으로 기도하기')
  const [composerPrefill, setComposerPrefill] = useState<string | undefined>()
  // FAB 스피드 다이얼·전역 레일 → 감사 한 줄 작성 (티커와 같은 캐시라 등록 즉시 반영)
  const [showThanksComposer, setShowThanksComposer] = useState(false)
  const [selectedPrayerId, setSelectedPrayerId] = useState<number | null>(null)
  const [openReplies, setOpenReplies] = useState(false) // 댓글 자동 열기 상태
  // 정렬은 마지막 선택을 이 기기에 기억한다(개인 편의) — 다시 들어와도 고른 순서 그대로
  const [sort, setSortState] = useState<SortType>(() => {
    const v = safeStorage.get(PRAYER_SORT_KEY)
    return v === 'popular' || v === 'latest' ? v : 'popular'
  })
  const setSort = useCallback((next: SortType) => {
    setSortState(next)
    safeStorage.set(PRAYER_SORT_KEY, next) // 저장 실패는 무시 — 이번 방문엔 그대로 적용
  }, [])
  // 기도방 홈에서 "이 방의 기도 보러 가기"로 진입하면 ?group=ID 로 필터를 미리 선택
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(() => {
    const g = new URLSearchParams(location.search).get('group')
    const parsed = g ? Number(g) : NaN
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null
  })
  const [selectedFilter, setSelectedFilter] = useState<PrayerFilterType>('all')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showJoinModal, setShowJoinModal] = useState(false)
  const [showAnswerModal, setShowAnswerModal] = useState(false)
  const [selectedPrayerForAnswer, setSelectedPrayerForAnswer] = useState<Prayer | null>(null)
  // 하단 네비에서 lazy 청크를 받는 중인 경로 — 해당 아이콘에 스피너를 띄운다
  const [navPending, setNavPending] = useState<string | null>(null)
  const prayerHook = usePrayersInfinite(sort, selectedGroupId, selectedFilter, undefined, prayerToastFeedback)  // ✅ selectedFilter 전달
  const queryClient = useQueryClient()

  // 기도 목록 우선 출발 게이트 — 캐시 없이(콜드) 뜨는 첫 마운트에만 건다.
  // 반드시 렌더 단계에서: 자식 위젯들의 useQuery 는 effect 에서 fetch 를 시작하는데 effect 는
  // 자식→부모 순이라, 부모 effect 에서 걸면 이미 다 나간 뒤다. persist 복원 중에는 어떤 쿼리도
  // 출발하지 않으므로 복원이 끝난 첫 렌더에서 한 번만 판정한다(멱등이라 StrictMode 이중 렌더도 무해).
  const isRestoring = useIsRestoring()
  const priorityArmedRef = useRef(false)
  if (!isRestoring && !priorityArmedRef.current) {
    priorityArmedRef.current = true
    if (prayerHook.loading) holdSecondaryRequests()
    // 홈 묶음(useHomeSummary)이 없거나 오래됐으면 위젯들의 단건 요청을 묶음이 심어 줄 때까지 멈춘다 —
    // 같은 이유로 렌더 단계에서. 위젯 10여 개의 요청이 묶음 하나로 줄어든다.
    armHomeBundle(queryClient)
  }
  useEffect(() => releaseSecondaryRequests, [])
  useHomeSummary()
  const mainRef = useRef<HTMLDivElement>(null)
  const feedRef = useRef<HTMLDivElement>(null)
  // PC "맨 위로" 알약을 가로 가운데 맞추는 기준 — 피드 컬럼
  const feedColumnRef = useRef<HTMLDivElement>(null)
  // 사이드 컬럼 bottom-sticky — 헤더(56px)+상단 여백에 맞춘 기존 top-[4.5rem]=72px 기준
  const sidebarStickyRef = useBottomStickyRail(72)
  const rightRailStickyRef = useBottomStickyRail(72)

  // 우측 위젯 레일은 CSS로 숨기는 대신 조건부 마운트 — display:none이어도 React가
  // 마운트되면 레일의 쿼리(주간 통계·상황별 성구·오늘 일정)가 모바일에서도 나가므로,
  // 레일이 실제로 보이는 폭(기본 1440px+)에서만 렌더한다.
  // 피드 글씨를 키우면 피드 컬럼이 넓어져야 하는데, 레일까지 세우면 그 폭을 레일이 먹어 피드가
  // 400px 안팎으로 눌린다 — 글씨가 클수록 레일이 서는 기준 폭을 올린다(RAIL_QUERY).
  const railQuery = RAIL_QUERY[feedScale]
  const [railWide, setRailWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(railQuery).matches
  )
  useEffect(() => {
    const mq = window.matchMedia(railQuery)
    setRailWide(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setRailWide(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [railQuery])
  // 레일 맨 위 '이번주 기도' 카드의 창가 삽화 — 레일 청크와 나란히 받는다. 위젯이 마운트돼서야
  // 요청하면 청크 왕복만큼 늦게 떠서 하늘색 빈 칸이 먼저 보인다. 반대 테마는 warmPair 가 유휴 시간에.
  useEffect(() => {
    if (railWide && !IS_BETA) void warmPair(PRAYER_WEEK_WINDOW)
  }, [railWide])
  // 레일 위젯 데이터 묶음(/home/rail) — 레일 청크를 기다리지 않고 여기서 'high' 로 먼저 보낸다.
  // 레일이 마운트되면 위젯 훅들은 심어진 캐시를 그대로 쓴다(hooks/useHomeRail).
  useHomeRail(railWide)

  // 기도 작성·상세·감사 시트 청크 선로드 — 첫 화면이 그려진 뒤 한가할 때 받아 두어 첫 탭이 즉시 열리게 한다.
  // 감사 시트는 FAB 다이얼·티커가 공유. preload 가 끝난 lazyModal 은 Suspense 없이 곧장 그린다
  useEffect(() => {
    const run = () => {
      void PrayerComposer.preload()
      void PrayerDetail.preload()
      void ThanksComposerLazy.preload()
    }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 4000 })
      return () => window.cancelIdleCallback(id)
    }
    const t = window.setTimeout(run, 1500)
    return () => window.clearTimeout(t)
  }, [])

  // 기도방 홈에서 ?group= 으로 진입하면 기도 피드로 자동 스크롤,
  // &compose=1 이면 (첫 기도제목) 작성 모달까지 바로 연다
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (!params.get('group')) return
    const timer = setTimeout(() => {
      feedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      if (params.get('compose') === '1') {
        requireAuth(() => setShowComposer(true))
      }
    }, 150)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 핸들러 안정화용 ref — prayerHook은 매 렌더 새 객체라 useCallback deps에 못 넣음
  const prayerHookRef = useRef(prayerHook)
  prayerHookRef.current = prayerHook

  // 하단 네비 목적지(성경/집중기도/프로필) lazy 청크 prefetch — 첫 탭에서 다운로드를 시작하면
  // react-router v7의 startTransition 탓에 청크가 올 때까지 화면이 안 바뀌어 "안 눌린 것처럼" 느껴짐.
  // 첫 화면 리소스가 끝나는 `load` 직후에 시작한다(preloadNavRoutes 내부). 비로그인은 집중기도·
  // 프로필 탭이 로그인으로 가므로 받지 않는다 — 성경은 유휴 프리로드(GUEST_IDLE_ROUTES)가 맡는다.
  useEffect(() => {
    if (isLoggedIn()) void preloadNavRoutes()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 반대쪽 정렬(관심순↔최신순) 첫 페이지 미리 받기 — 목록이 그려진 뒤 첫 화면 요청이 가라앉고
  // 유휴해지면 한 번. 전환을 누를 때 스켈레톤 없이 즉시 바뀐다(hooks/usePrayersQuery 참고).
  // 절약 모드·2G 는 건너뛴다. 정렬·그룹·필터가 바뀌면 그 조합의 반대쪽을 다시 예약한다.
  const prayerListReady = !prayerHook.loading && !prayerHook.error
  useEffect(() => {
    if (!prayerListReady || preloadBudget() === 'none') return
    return scheduleAfterFirstScreen(
      () => { void prefetchOtherSortFirstPage(queryClient, sort, selectedGroupId, selectedFilter) },
      { settleMs: 1500 },
    )
  }, [prayerListReady, queryClient, sort, selectedGroupId, selectedFilter])

  // 로그인 상태 변경 시 필터 초기화
  useEffect(() => {
    if (!isLoggedIn() && selectedFilter !== 'all') {
      setSelectedFilter('all')
      setSelectedGroupId(null)
    }
  }, [isLoggedIn, selectedFilter])

  // 프로필/응답의 전당에서 넘어온 기도 ID, 전역 레일(다른 페이지)에서 넘어온
  // "기도제목 나누기/감사 한 줄" 열기 요청 처리
  useEffect(() => {
    const state = location.state as {
      openPrayerId?: number
      openReplies?: boolean
      openComposer?: boolean
      composerPrefill?: string
      openThanks?: boolean
    } | null
    if (!state) return
    if (state.openPrayerId) {
      setSelectedPrayerId(state.openPrayerId)
      setOpenReplies(!!state.openReplies)
    }
    if (state.openComposer) {
      setComposerPrefill(state.composerPrefill)
      setShowComposer(true)
    }
    if (state.openThanks) setShowThanksComposer(true)
    if (state.openPrayerId || state.openComposer || state.openThanks) {
      // state 초기화 (뒤로가기 시 다시 열리지 않도록) — 라우터 히스토리 state(idx/key)를
      // 건드리지 않도록 raw replaceState 대신 navigate로 정리한다
      navigate(location.pathname, { replace: true })
    }
  }, [location, navigate])

  const handleComposerOpen = () => {
    requireAuth(() => setShowComposer(true))
  }

  const handleThanksOpen = () => {
    requireAuth(() => setShowThanksComposer(true))
  }

  // 청크가 아직 안 왔으면 다운로드를 기다렸다가 이동한다.
  // 기다리는 동안 눌린 아이콘에 스피너를 띄워 "안 눌렸다"는 오해를 없앤다
  // (startTransition 중에는 Suspense fallback이 뜨지 않아 화면이 그대로 멈춘 것처럼 보임).
  const goLazy = useCallback(async (path: string) => {
    if (isRoutePreloaded(path)) {
      navigate(path)
      return
    }
    setNavPending(path)
    try {
      await preloadRoute(path)
    } finally {
      setNavPending(null)
    }
    navigate(path)
  }, [navigate])

  const handleProfileClick = () => {
    // 비로그인이면 기존 경로 그대로 (토스트 후 /login)
    if (!isLoggedIn()) {
      requireAuthWithRedirect('/profile')
      return
    }
    void goLazy('/profile')
  }

  const handlePrayerToggle = useCallback(async (prayerId: number) => {
    try {
      await prayerHookRef.current.handlePrayerToggle(prayerId)
    } catch (error) {
      showToast(error instanceof Error ? error.message : t('prayerFailed'), 'error')
    }
  }, [t])

  const handlePrayerClick = useCallback((prayerId: number, shouldOpenReplies = false) => {
    setSelectedPrayerId(prayerId)
    setOpenReplies(shouldOpenReplies)
  }, [])

  const handleAnswerToggle = useCallback((prayerId: number) => {
    const prayer = prayerHookRef.current.prayers.find(p => p.id === prayerId)
    if (prayer) {
      setSelectedPrayerForAnswer(prayer)
      setShowAnswerModal(true)
    }
  }, [])

  // 나만 보기 → 전체 공개 전환 (되돌리기 조건이 있어 한 번 더 묻는다)
  const { setVisibility } = usePrayerVisibility({
    onSuccess: () => showToast(t('prayerMadePublic'), 'success'),
    onError: (error) => showToast(error.message, 'error'),
  })
  const handleMakePublic = useCallback(async (prayerId: number) => {
    const ok = await confirmDialog({
      title: t('makePrayerPublicTitle'),
      message: t('makePrayerPublicMessage'),
      description: t('makePrayerPublicDescription'),
      confirmText: t('makePrayerPublicConfirm'),
      cancelText: t('cancel'),
      icon: 'public',
    })
    if (!ok) return
    try {
      await setVisibility(prayerId, false)
    } catch {
      // onError 토스트
    }
  }, [setVisibility, t])

  // 응답된 기도의 간증 수정 진입점
  const handleEditAnswer = useCallback((prayerId: number) => {
    const prayer = prayerHookRef.current.prayers.find(p => p.id === prayerId)
    if (prayer) {
      setSelectedPrayerForAnswer(prayer)
      setShowAnswerModal(true)
    }
  }, [])

  // 응답 등록 취소
  const handleCancelAnswer = useCallback(async (prayerId: number) => {
    const ok = await confirmDialog({
      title: '응답 등록 취소',
      message: '응답 등록을 취소하시겠습니까?',
      description: '등록한 간증이 함께 삭제됩니다.',
      confirmText: '취소하기',
      cancelText: '닫기',
      icon: 'undo',
    })
    if (!ok) return
    try {
      await prayerHookRef.current.cancelPrayerAnswer(prayerId)
    } catch {
      // mutation onError에서 toast 처리됨
    }
  }, [])

  const handleAnswerSubmit = async (testimony: string) => {
    if (!selectedPrayerForAnswer) return
    try {
      // 이미 응답된 기도면 수정, 아니면 신규 등록
      if (selectedPrayerForAnswer.is_answered) {
        await prayerHook.updatePrayerAnswer(selectedPrayerForAnswer.id, testimony)
      } else {
        await prayerHook.answerPrayer(selectedPrayerForAnswer.id, testimony)
      }
      // 성공 시 모달 닫기 (실패 시에는 사용자가 다시 시도할 수 있도록 열어둠)
      setShowAnswerModal(false)
      setSelectedPrayerForAnswer(null)
    } catch {
      // mutation onError에서 toast 처리됨
    }
  }

  const handleScrollToTop = () => {
    // 모든 가능한 스크롤 요소를 맨 위로
    window.scrollTo({ top: 0, behavior: 'smooth' })
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
    
    // mainRef가 있다면 그것도 스크롤
    if (mainRef.current) {
      mainRef.current.scrollTop = 0
    }
  }

  const handleFocusModeClick = () => {
    void goLazy('/prayer-focus')
  }

  const handleBibleClick = () => {
    void goLazy('/bible')
  }

  // 초기 로딩/에러는 PrayerFeed 영역 안에서만 표시 — 상단 카드(올해의 말씀, 묵상, 감사)는
  // 독립 쿼리이므로 기도 목록 fetch와 무관하게 즉시 렌더되어야 LCP 손해가 없다.
  const showOfflineWithoutCache =
    !!prayerHook.error && prayerHook.prayers.length === 0

  return (
    <ErrorBoundary>
      <div className="bg-[var(--app-canvas)] text-gray-900 dark:text-gray-100 transition-colors duration-200">
        {/* PC 좌측 내비 레일은 전역 레이아웃(App.tsx의 DesktopNavRail)이 담당한다 */}

        {/* 모바일: 폰 폭(max-w-md) 중앙 정렬 / lg+: 전체 폭 캔버스. 폰 프레임 보더·그림자는
            448~1024px 구간에서 헤더 밑에 세로 라인이 끊겨 보이고 바깥 바탕과 톤이 갈려 제거했다 */}
        {/* 배경은 --app-canvas — 라이트에서 배경이 흰색이면 흰 카드가 배경에 잠겨
            카드 경계가 사라진다. 캔버스를 한 톤 낮춰 카드가 떠 보이게 한다 */}
        <div className="max-w-md mx-auto bg-[var(--app-canvas)] relative lg:max-w-none">

          {/* lg+: 레일 오프셋은 전역 main(App.tsx)이 처리 — 피드+사이드바를 남은 공간 중앙에 배치.
              home-wide-zoom: 2200px+ 대형 모니터에서 이 main 만 zoom 해 빈 좌우 여백을 채운다(common.css).
              모달은 이 main 밖에 있어 확대되지 않는다 */}
          <main ref={mainRef} className="home-wide-zoom home-lift pb-dock-safe lg:pb-12">
            {/* 오프라인 배너 - 캐시된 데이터를 보여주면서 알림 */}
            {prayerHook.error && prayerHook.prayers.length > 0 && (
              <div className="bg-yellow-50 dark:bg-yellow-900/20 border-b border-yellow-200 dark:border-yellow-800 px-4 py-2">
                <div className="flex items-center gap-2 text-sm text-yellow-800 dark:text-yellow-200">
                  <span>📡</span>
                  <span>오프라인 모드 - 저장된 데이터를 표시하고 있습니다</span>
                </div>
              </div>
            )}
            
            {/* 관리자 팝업 공지 — 진입 시 전면 팝업, 닫으면 이 자리에 배너로 남는다.
                PC에선 아래 컬럼 그룹(피드 480 + 사이드바 368 + 레일 312, gap 32)과
                같은 폭으로 묶어야 배너 혼자 화면 끝까지 늘어나지 않는다.
                max-w는 border-box라 컬럼 합계 + lg:px-6(24×2)을 더한 값 */}
            <div
              className={`lg:mx-auto lg:px-6 ${(railWide ? NOTICE_MAX_W_WIDE : NOTICE_MAX_W)[feedScale]}`}
            >
              {!IS_BETA && <HomeNotice />}
            </div>

            {/* lg+: 헤더 밑 안개 — 카드들이 헤더 선에서 일직선으로 잘리지 않고 캔버스색으로 스며들며 사라지게 한다.
                높이 0 sticky 라 배치에 영향이 없고, 16px 은 고정된 사이드 컬럼 윗선(top 72px)에 딱 닿는 길이다.
                z-20: 카드 위, 필터 툴바(z-30) 아래 — 툴바는 안개에 덮이지 않는다 */}
            <div aria-hidden className="hidden lg:block sticky top-14 z-20 h-0 pointer-events-none">
              <div className="h-4 bg-[linear-gradient(to_bottom,var(--app-canvas),color-mix(in_srgb,var(--app-canvas)_55%,transparent)_45%,transparent)]" />
            </div>

            {/* lg+: 인스타그램식 2컬럼 — 기도 피드(좌) + 오늘/공동체 카드 사이드바(우, sticky).
                모바일에선 이 래퍼가 그냥 세로 스택이라 기존 순서(카드들 → 피드) 그대로다 */}
            <div className="lg:flex lg:items-start lg:justify-center lg:gap-8 lg:px-6 lg:pt-6">

            {/* 사이드바 — 모바일에서 피드 위에 쌓이던 카드들을 데스크톱에선 우측 위젯 컬럼으로.
                max-h+내부 스크롤로 자르면 하단 카드가 잘려 보여서, 자연 높이 그대로 흐르다
                바닥이 화면에 닿으면 고정되는 bottom-sticky(top은 훅이 인라인 계산)로 바꿨다 */}
            <div
              ref={sidebarStickyRef}
              className="lg:order-2 lg:w-[368px] lg:shrink-0 lg:sticky lg:self-start lg:pb-4"
            >

            {/* 오늘의 묵상 카드 — 시간대별 히어로가 홈의 첫인사 역할 */}
            {/* 카드 래퍼 id 는 모바일 요약 스트립(HomeQuickStrip)의 바로가기 목적지 */}
            <div id={HOME_CARD_IDS.meditation}>
              <DailyMeditationCard onWriteMeditation={handleComposerOpen} />
            </div>

            {/* 오늘의 읽기 — 진행 중인 구독형 읽기 플랜(bible_plans) */}
            <div id={HOME_CARD_IDS.plan}>
              <TodayPlanCard />
            </div>

            {/* 주일에 붙잡은 말씀 — 지난 주일 설교에서 내가 적은 한 줄(월~토만) */}
            {!IS_BETA && <SermonTakeawayEcho />}

            {/* 지금 함께 읽는 말씀 — 성도들이 지금 모여 있는 장(실시간) 또는 오늘 가장 많이
                읽힌 장. 아무도 없으면 렌더하지 않는다 */}
            <div id={HOME_CARD_IDS.live}>
              <LiveReadingCard />
            </div>

            {/* 성경 라디오 — 새로 연 라디오 알림(기간 한정·닫을 수 있다). 반응을 보려고 카드 묶음 앞쪽에 둔다 */}
            <RadioHomeBanner />

            {/* 공동체 소식 — 감사 한 줄 + 응답의 전당을 하나의 그룹 리스트 카드로 묶어
                "관련 항목 한 덩어리"로 스캔되게 한다 (토스식 grouped list) */}
            <section id={HOME_CARD_IDS.grace} className="px-4 pt-3 pb-1.5">
              <p className="px-1 mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold tracking-[0.05em] text-[var(--text-muted)]">
                {/* 올해의 말씀 장식과 같은 금색 반짝임 — 두 섹션을 은은하게 잇는다 */}
                <svg width="10" height="10" viewBox="0 0 10 10" className="text-[#d9a514] shrink-0" aria-hidden>
                  <path d="M5 0 L6.1 3.9 L10 5 L6.1 6.1 L5 10 L3.9 6.1 L0 5 L3.9 3.9 Z" fill="currentColor" />
                </svg>
                {t('homeGraceTitle')}
              </p>
              <div className="feed-card rounded-2xl overflow-hidden divide-y divide-[var(--card-border)]">
                <ThanksTicker />
                {!IS_BETA && <WeeklyPrayerBanner />}
                <AnsweredPrayersBanner />
              </div>
            </section>

            {/* 누군가의 기도 — 교회 전체 익명 중보 짝. 운영이 열렸을 때만, 쉬는 중이면 숨긴다 */}
            {!IS_BETA && <IntercessionCard />}

            {/* 한 해 기도제목 카드 — 관리자가 켠 기간(연말·연초)에 아직 안 낸 성도에게만 뜬다 */}
            {!IS_BETA && <PrayerCardBanner />}

            {/* 진행 중인 설문 — 아직 참여하지 않은 성도에게만 뜬다 */}
            {!IS_BETA && <SurveyBanner />}

            {/* 선거 — 선거인 명부에 있고 지금 투표할 수 있는 성도에게만 뜬다 */}
            {!IS_BETA && <ElectionBanner />}

            {/* 만나 내리기 — 라이브 한 판(진행 중·2시간 안) 또는 월~수요일 지난주 광야 챔피언 */}
            <MannaHomeBanner />

            {/* 타임캡슐 — 밤하늘 봉인 편지 히어로 (내 캡슐 상태 반영 동적 문구) */}
            <div id={HOME_CARD_IDS.capsule}>
              <TimeCapsuleCard />
            </div>

            {/* 올해의 말씀 — 교회 연간 비전. 카드 묶음의 맨 끝에 둔다: 접고 펼 때 높이가 크게 바뀌는
                카드라, 중간에 있으면 아래 카드들이 전부 오르내려 어수선했다. 끝자리면 밀리는 카드가 없다 */}
            <div id={HOME_CARD_IDS.verse}>
              {!IS_BETA && <AnnualThemeVerse />}
            </div>

            {/* 오늘의 감사 (Small Thanks Thread) — 임시 비활성화 */}
            {/* <ThanksThread /> */}

            </div>{/* /사이드바 */}

            {/* 우측 위젯 레일 — 3컬럼이 들어갈 만큼 넓은 화면(railWide — 기본 1440px+, 글씨를 키우면 더 넓게)에서만 마운트.
                기도 현황·기도 태그·알림 배너·오늘 일정·말씀 카드로 남는 좌우 여백을 채운다 */}
            {railWide && (
              <div
                ref={rightRailStickyRef}
                className="hidden lg:block lg:order-3 w-[312px] shrink-0 sticky self-start pb-4"
              >
                <Suspense fallback={null}>
                  <HomeRightRail />
                </Suspense>
              </div>
            )}{/* /우측 레일 */}

            {/* 피드 컬럼 — 데스크톱에선 접속 즉시 기도 피드가 보인다 */}
            <div ref={feedColumnRef} className={`lg:order-1 lg:w-full ${FEED_MAX_W[feedScale]} lg:min-w-0`}>

            {/* PC 전용 인라인 작성바 — 키보드가 있는 환경에선 작성 진입을 피드 최상단에 */}
            {/* pt-3: 옆 컬럼 첫 카드(.meditation-section margin-top 12px)와 윗선을 맞춘다 */}
            <div className="hidden lg:block px-4 pt-3">
              <DesktopComposerCard
                onCompose={handleComposerOpen}
                onThanks={handleThanksOpen}
                onVerseCard={() => void goLazy('/bible/photo-verse')}
              />
            </div>

            {/* 소그룹 필터 — scroll-mt는 고정 헤더에 안 가리게 하는 오프셋 */}
            {/* lg+: 세그먼트 탭 + 정렬 토글을 한 줄 툴바로 묶어 헤더(56px) 아래에 고정.
                z-30은 SortTabs와 같은 이유(드롭다운 딤막 z-40 아래), overflow-visible은 팝오버가 잘리지 않게.
                바탕을 통짜 색 띠로 깔면 카드가 허공에서 잘려 보여서, 툴바 자체를 피드 카드와 같은 면(떠 있는 카드)으로
                만들고 기도 카드가 그 밑으로 지나가게 한다. 고정 위치는 헤더 바로 밑 4px(top-12 + pt-3) — 틈이 넓으면
                그 사이로 카드 글줄이 비친다. 남은 틈과 툴바 윗모서리 둥근 귀퉁이는 툴바 폭만큼의 캔버스색 가림막(::before)
                으로 덮는다. 가림막을 컬럼 전체 폭으로 깔면 옆 여백의 카드 그림자까지 지워져 네모난 면이 비치니 폭을 넓히지 말 것.
                backdrop-filter 는 금지 — GroupFilter 의 fixed 바깥클릭 막이 이 상자 안에 갇힌다 */}
            <div
              ref={feedRef}
              className="px-4 py-3 overflow-x-auto scrollbar-hide scroll-mt-16 lg:overflow-visible lg:sticky lg:top-12 lg:z-30 lg:pb-0 lg:mb-3 lg:pointer-events-none lg:[&>*]:pointer-events-auto"
            >
              <div className="lg:relative lg:before:content-[''] lg:before:absolute lg:before:inset-x-0 lg:before:-top-3 lg:before:h-7 lg:before:-z-10 lg:before:bg-[var(--app-canvas)] lg:flex lg:items-center lg:gap-1.5 lg:p-1.5 lg:rounded-2xl lg:bg-[var(--surface-container)] lg:border lg:border-[var(--card-border)] lg:shadow-[0_10px_24px_-12px_rgba(15,23,42,0.28)] dark:lg:shadow-[0_12px_28px_-10px_rgba(0,0,0,0.7)]">
              <div className="lg:flex-1 lg:min-w-0">
              <GroupFilter
                selectedGroupId={selectedGroupId}
                selectedFilter={selectedFilter}
                onGroupChange={setSelectedGroupId}
                onFilterChange={setSelectedFilter}
                onCreateGroup={() => setShowCreateModal(true)}
                onJoinGroup={() => setShowJoinModal(true)}
              />
              </div>
              <DesktopSortToggle currentSort={sort} onSortChange={setSort} />
              </div>
            </div>
            
            <SortTabs currentSort={sort} onSortChange={setSort} />

            {/* PC 글씨 크기는 정렬 메뉴(DesktopSortToggle) 안 + 헤더 '가' — 피드 위 별도 줄은 두지 않는다 */}
            {showOfflineWithoutCache ? (
              <div className="px-4 py-12 text-center">
                <span className="text-5xl mb-3 block">📡</span>
                <p className="text-ink-strong font-semibold mb-1">
                  오프라인 상태입니다
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  네트워크 연결을 확인해주세요
                </p>
                <button
                  onClick={() => prayerHook.refresh()}
                  className="px-5 py-2 brand-gradient text-sm font-bold rounded-full hover:shadow-lg transition-all"
                >
                  다시 시도
                </button>
              </div>
            ) : (
              <PrayerFeed
                prayers={prayerHook.prayers}
                loading={prayerHook.loading}
                hasMore={prayerHook.hasMore}
                isFetchingMore={prayerHook.isFetchingMore}
                onLoadMore={prayerHook.loadMore}
                onPrayerToggle={handlePrayerToggle}
                onAnswerToggle={handleAnswerToggle}
                onEditAnswer={handleEditAnswer}
                onCancelAnswer={handleCancelAnswer}
                onMakePublic={handleMakePublic}
                onPrayerClick={handlePrayerClick}
                emptyText={
                  selectedFilter === 'pastoral'
                    ? { title: t('pastoralInboxEmptyTitle'), desc: t('pastoralInboxEmptyDesc') }
                    : undefined
                }
              />
            )}

            </div>{/* /피드 컬럼 */}
            </div>{/* /lg 2컬럼 래퍼 */}
          </main>

          {/* 모바일 요약 스트립 — 피드 구간에서 위로 스크롤하면 헤더 밑에 카드 바로가기 칩이 내려온다.
              PC(lg+)는 사이드바가 양방향 sticky 라 렌더하지 않는다 */}
          <HomeQuickStrip feedAnchorRef={feedRef} />

          {/* 모달들 — 전부 lazyModal 청크(각자 Suspense 를 품고 있어 바깥 경계는 두지 않는다) */}
          {/* Prayer Composer Modal */}
          {showComposer && (
            <PrayerComposer
              sort={sort}
              groupId={selectedGroupId}  // ✅ selectedGroupId 전달
              filter={selectedFilter}
              initialContent={composerPrefill}
              onClose={() => {
                setShowComposer(false)
                setComposerPrefill(undefined)
              }}
              onSuccess={(prayer) => {
                // Optimistic Update가 자동으로 처리됨
                // 성경 구절 모달이 있을 수 있으므로 PrayerComposer가 자체적으로 닫힘 처리
                // 비밀기도는 전체 피드에 없으므로 '내 기도' 탭으로 옮겨 방금 쓴 글을 보여준다
                if (prayer.is_private) {
                  setSelectedGroupId(null)
                  setSelectedFilter('my_prayers')
                }
                // 피드를 한참 내려본 뒤 FAB 로 썼으면 새 카드는 맨 위에 꽂히는데 스크롤은 그 자리라
                // "올라간 게 맞나?" 싶다 — 피드 머리가 화면 위로 지나가 있을 때만 거기로 올린다
                const feedEl = feedRef.current
                if (feedEl && feedEl.getBoundingClientRect().top < 0) {
                  smoothScrollToElement(feedEl, { offset: 72 })
                }
              }}
            />
          )}

          {/* Prayer Detail Modal */}
          {selectedPrayerId && (
            <PrayerDetail
              prayerId={selectedPrayerId}
              initialData={prayerHook.prayers.find(p => p.id === selectedPrayerId)}
              onMakePublic={handleMakePublic}
              onClose={() => {
                setSelectedPrayerId(null)
                setOpenReplies(false)
              }}
              onDelete={() => {
                setSelectedPrayerId(null)
                setOpenReplies(false)
                // Optimistic Update가 자동으로 처리됨
              }}
              initialOpenReplies={openReplies}
            />
          )}

          {/* 그룹 모달 — 컴포넌트 자체가 !isOpen 이면 null 이라 조건부 마운트와 동작이 같다 */}
          {showCreateModal && (
            <CreateGroupModal
              isOpen={showCreateModal}
              onClose={() => setShowCreateModal(false)}
            />
          )}
          {showJoinModal && (
            <JoinGroupModal
              isOpen={showJoinModal}
              onClose={() => setShowJoinModal(false)}
            />
          )}

          {/* 응답 모달 */}
          {showAnswerModal && (
          <AnswerModal
            isOpen={showAnswerModal}
            onClose={() => {
              setShowAnswerModal(false)
              setSelectedPrayerForAnswer(null)
            }}
            onSubmit={handleAnswerSubmit}
            prayerTitle={selectedPrayerForAnswer?.title || ''}
            initialTestimony={
              selectedPrayerForAnswer?.is_answered
                ? selectedPrayerForAnswer?.testimony
                : undefined
            }
            isSubmitting={prayerHook.isAnswering}
          />
          )}
        </div>

        {/* FAB 스피드 다이얼 → 감사 한 줄 작성 */}
        {showThanksComposer && (
          <GlobalThanksComposer onClose={() => setShowThanksComposer(false)} />
        )}

        {/* PC 전용 "맨 위로" 알약 — 무한 스크롤로 내려간 뒤 상단으로 돌아오는 장치.
            모바일은 하단 네비의 홈 탭(onScrollToTop)이 같은 역할을 한다 */}
        <FeedBackToTop feedColumnRef={feedColumnRef} onScrollToTop={handleScrollToTop} />

        {/* Bottom Navigation - Fixed at bottom, centered with max-w-md (lg+에선 좌측 레일이 대신한다) */}
        <div className="bottom-dock-anchor fixed bottom-0 left-0 right-0 z-[100] pointer-events-none lg:hidden">
          <div className="max-w-md mx-auto pointer-events-auto">
            <BottomNavigation
              onProfileClick={handleProfileClick}
              onComposeClick={handleComposerOpen}
              onThanksClick={handleThanksOpen}
              onVerseCardClick={() => void goLazy('/bible/photo-verse')}
              onScrollToTop={handleScrollToTop}
              onFocusModeClick={handleFocusModeClick}
              onBibleClick={handleBibleClick}
              pendingPath={navPending}
            />
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}

export default NewHome
