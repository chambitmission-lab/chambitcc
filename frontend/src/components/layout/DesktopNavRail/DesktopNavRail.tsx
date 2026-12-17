import { useEffect, useState } from 'react'
// 내비 글리프도 같은 Phosphor 세트 — 비활성은 굵은 선(bold), 활성은 면이 차오르는 duotone
import {
  BookOpenText,
  House,
  ImageSquare,
  Path,
  Timer,
  UserCircle,
  UsersThree,
} from '../../icons/phosphor'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../hooks/useAuth'
import { useTheme } from '../../../contexts/ThemeContext'
import { prewarmThemeToggle, pairSrc, RAIL_BOTTOM } from '../../../utils/themeAssets'
import { useThemeArt } from '../../../hooks/useThemeArt'
import { useLanguage } from '../../../contexts/LanguageContext'
import { BIBLE_HUB_RESUME_LIMIT, useResumeReading } from '../../../hooks/useBibleReading'
import { useGrowthSummary } from '../../../hooks/useGrowth'
import { preloadRoute, isRoutePreloaded } from '../../../utils/routePreload'
import SharePostcards from '../../share/SharePostcards'
import SharePostcardButton from '../../share/SharePostcardButton'
import { prewarmPostcardFont, type PostcardKey } from '../../share/sharePostcardsShared'

// PC 전용 좌측 내비 레일 (lg+) — 모바일 하단 도크(BottomNavigation)의 데스크톱 대응물.
// 홈 전용 컴포넌트였다가 전역 레이아웃으로 승격: 모든 페이지에서 App.tsx가 렌더링한다.
// lg에선 아이콘만, xl부터 라벨이 함께 보인다 (인스타그램 데스크톱 문법).
// 자주 가는 핵심 목적지만 담고, 예배·설교·일정 등 안내 페이지는 헤더 인라인 메뉴(DesktopNav)가 담당한다.

// 레일 표시 여부 훅은 ./useDesktopRailVisible 로 분리 — 이 파일은 PC 에서만 lazy 로 받는다.
import { useDesktopRailVisible } from './useDesktopRailVisible'
import RailWeatherFx from './railWeather/RailWeatherFx'
import RailSun from './railWeather/RailSun'
import RailClouds from './railWeather/RailClouds'
import RailTree from './railWeather/RailTree'
import InkTrail from '../../bible/InkTrail'
import { usePendingNav } from '../../bible/usePendingNav'
import './DesktopNavRail.css'

/** 라벨이 보이는 폭(xl)인가 — 하단 삽화는 이 폭에서만 쓰므로, 좁은 화면 사용자에게는
    파일 자체를 물리지 않는다. 창을 넓히면 그때 받는다(리사이즈에 반응해야 하는 이유). */
const useIsXl = (): boolean => {
  const [isXl, setIsXl] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1280px)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1280px)')
    const sync = () => setIsXl(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  return isXl
}

// 하단 삽화를 끄는 화면 — 배경 그림이 화면 전체를 덮는 페이지에서는 레일의 언덕과
// 그 그림이 레일 경계에서 맞닿아 서로를 깎아 먹는다(/bible/atlas 의 성지 수채화).
// 그림이 둘이면 하나는 져야 하고, 그 화면에서는 본문이 주인공이다.
const ART_FREE_PATHS = ['/bible/atlas']

const RailSpinner = () => (
  <span className="w-6 h-6 rounded-full border-2 border-current border-t-transparent animate-spin shrink-0" />
)

/** 내비 글리프 공통 크기 — 활성만 duotone 으로 면이 차오른다.
    노안 대응으로 24 → 26(레일 글씨 크기 배율은 DesktopNavRail.css `--rl`) */
const GLYPH = 26

type RailGlyph = typeof House
type StatusTone = 'muted' | 'brand' | 'amber'

/** 메뉴 한 줄 — 섹션 배열로 그려서 7개 버튼의 반복 마크업을 없앴다 */
interface RailItem {
  key: string
  label: string
  Icon: RailGlyph
  active: boolean
  onClick: () => void
  /** 호버 때 청크를 미리 받을 경로 — 스피너도 이 경로 기준 */
  path?: string
  /** 메뉴 아래 지금 상태 한 줄(xl 에서만) — 매일 돌아오게 하는 두 축(성경·신앙 여정)에만 붙인다 */
  status?: { text: string; tone: StatusTone } | null
}

const STATUS_TONE: Record<StatusTone, string> = {
  muted: 'text-[var(--text-muted)] font-medium',
  brand: 'text-brand font-bold',
  amber: 'text-[var(--amber)] font-bold',
}


// 아이콘만 보이는 폭(lg~xl 미만)에서 "이게 무슨 메뉴인지"를 알려주는 호버 툴팁.
// 색은 반전 토큰(--text-strong 배경 / --surface-container 글자)이라 라이트·다크 모두 대응.
//   right: 내비 항목 — 라벨이 나오는 xl부터는 숨긴다
//   top  : 라벨이 아예 없는 유틸 버튼 — 모든 폭에서 보인다
const RailTip = ({
  label,
  placement = 'right',
  hideAtXl = false,
}: {
  label: string
  placement?: 'right' | 'top'
  /** xl에서 버튼에 라벨이 직접 붙는 경우(테마 토글) 툴팁은 중복이라 감춘다 */
  hideAtXl?: boolean
}) => (
  <span
    role="tooltip"
    className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-lg bg-[var(--text-strong)] px-3 py-2 text-[length:calc(14px*var(--rl,1))] font-semibold text-[var(--surface-container)] shadow-lg opacity-0 transition-opacity duration-150 group-hover:opacity-100 ${
      placement === 'right'
        ? 'left-[calc(100%_+_10px)] top-1/2 -translate-y-1/2 xl:hidden'
        : `bottom-[calc(100%_+_8px)] left-1/2 -translate-x-1/2${hideAtXl ? ' xl:hidden' : ''}`
    }`}
  >
    {label}
  </span>
)

const DesktopNavRail = () => {
  const { pathname } = useLocation()
  // 누른 즉시 잉크를 먼저 보낸다(성경 메뉴와 같은 처방) — 기준을 경로로 잡아, 경로가 바뀌면 낙관 표시가 물러난다.
  // 메뉴 키('home'·'bible'…)는 '/'로 시작하지 않아 경로와 겹치지 않는다
  const [navShown, beginNav] = usePendingNav<string>(pathname)
  const pendingKey = navShown !== pathname ? navShown : null
  const navigate = useNavigate()
  const { requireAuth, requireAuthWithRedirect, isLoggedIn } = useAuth()
  // lazy 청크를 받는 중인 목적지 경로 — 해당 아이콘 자리에 스피너
  const [pendingPath, setPendingPath] = useState<string | null>(null)
  // 나누기 스피드 다이얼 — 모바일 홈 FAB과 같은 3액션(기도·감사·말씀 카드)을 팝오버로
  const [dialOpen, setDialOpen] = useState(false)
  const visible = useDesktopRailVisible()
  // PC 단축키 — N 으로 나누기 열기(X·인스타 데스크톱 문법), Esc 로 닫기.
  // 글을 쓰는 중(input·textarea·contentEditable)이거나 조합키가 붙었으면 건드리지 않는다.
  // 한글 자판이면 e.key 가 'ㅜ'로 들어오는 브라우저가 있어 물리 키(e.code)도 본다.
  useEffect(() => {
    if (!visible) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDialOpen(false)
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
      if (!(e.key === 'n' || e.key === 'N' || e.code === 'KeyN')) return
      const el = document.activeElement as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return
      // 모달·팔레트가 떠 있을 땐 그쪽 입력이 우선
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
      e.preventDefault()
      prewarmPostcardFont()
      setDialOpen((open) => !open)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visible])
  const { theme, toggleTheme } = useTheme()
  // 레일 하단 삽화 — 테마 쌍을 등록해 두면 토글 직전 선요청이 반대 테마를 챙긴다
  const isXl = useIsXl()
  const showRailArt = isXl && !ART_FREE_PATHS.some((p) => pathname.startsWith(p))
  const railArtReady = useThemeArt(RAIL_BOTTOM, showRailArt)
  // 삽화가 그려졌으면 그 속 우체통이 나누기 버튼이 된다(보이는 높이 조건은 CSS 가 판단)
  const mailbox = showRailArt && railArtReady
  const { t } = useLanguage()
  // 상태 한 줄은 글자가 보이는 xl 폭 + 로그인일 때만 받는다(좁은 바에선 보여줄 자리가 없다)
  const wantStatus = visible && isXl && isLoggedIn()
  const resumeQuery = useResumeReading(BIBLE_HUB_RESUME_LIMIT, wantStatus)
  const growthQuery = useGrowthSummary(wantStatus)

  // 청크가 아직 안 왔으면 다운로드를 기다렸다가 이동한다 (startTransition 중엔
  // Suspense fallback이 뜨지 않아 "안 눌린 것처럼" 보이는 문제 방지).
  const goLazy = async (path: string) => {
    if (pathname === path) return
    if (isRoutePreloaded(path)) {
      navigate(path)
      return
    }
    setPendingPath(path)
    try {
      await preloadRoute(path)
    } finally {
      setPendingPath(null)
    }
    navigate(path)
  }

  if (!visible) return null

  const handleHomeClick = () => {
    if (pathname !== '/') {
      navigate('/')
      return
    }
    // 이미 홈이면 최상단으로 (루트 오버플로우 구조상 가능한 스크롤 요소 모두)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
    const root = document.getElementById('root')
    if (root) root.scrollTop = 0
  }

  const handleProfileClick = () => {
    // 비로그인이면 기존 경로 그대로 (토스트 후 /login)
    if (!isLoggedIn()) {
      requireAuthWithRedirect('/profile')
      return
    }
    void goLazy('/profile')
  }

  // 나눔 액션은 홈의 컴포저가 담당 — 어느 페이지에서든 홈으로 이동하며 state로 열어달라고 전달
  const handleComposeClick = () => {
    requireAuth(() =>
      navigate('/', { state: { openComposer: true }, replace: pathname === '/' }),
    )
  }
  const handleThanksClick = () => {
    requireAuth(() =>
      navigate('/', { state: { openThanks: true }, replace: pathname === '/' }),
    )
  }

  // 엽서가 날아간 뒤 — 다이얼을 닫고 작성 창을 연다
  const sendPostcard = (key: PostcardKey) => {
    setDialOpen(false)
    if (key === 'prayer') handleComposeClick()
    else if (key === 'thanks') handleThanksClick()
    else void goLazy('/bible/photo-verse')
  }

  const isHomeActive = pathname === '/'
  const isVerseCardActive = pathname === '/bible/photo-verse'
  const isBibleActive = pathname.startsWith('/bible') && !isVerseCardActive
  const isGroupsActive = pathname.startsWith('/groups')
  const isGrowthActive = pathname === '/growth'
  const isProfileActive = pathname === '/profile'

  // 성경 — 마지막으로 읽던 장. /bible 허브와 같은 키라 어느 쪽이 먼저 받든 캐시를 나눠 쓴다
  const resume = resumeQuery.data?.latest
  const bibleStatus = resume
    ? { text: t('railStatusResume').replace('{book}', resume.book_name_ko).replace('{n}', String(resume.chapter)), tone: 'muted' as const }
    : null
  // 신앙 여정 — 오늘 이미 이었으면 앰버(스트릭 불꽃과 같은 색), 아직이면 "오늘 하면 N일째"로 살짝 민다
  const streak = growthQuery.data?.data?.streak
  const keptToday = streak ? (streak.active_today ?? false) : false
  const growthStatus =
    streak && streak.current > 0
      ? keptToday
        ? { text: t('railStatusStreak').replace('{n}', String(streak.current)), tone: 'amber' as const }
        : { text: t('railStatusStreakNext').replace('{n}', String(streak.current + 1)), tone: 'brand' as const }
      : null

  // 매일 · 함께 · 나 — 자주 가는 순서대로 묶는다. 묶음 제목은 xl 에서만 글자로,
  // 아이콘만 보이는 lg 폭에서는 얇은 구분선으로 바뀐다
  const sections: { key: string; label: string; items: RailItem[] }[] = [
    {
      key: 'daily',
      label: t('railSecDaily'),
      items: [
        // 홈 — 홈에서 다시 누르면 최상단 스크롤
        { key: 'home', label: t('home'), Icon: House, active: isHomeActive, onClick: handleHomeClick },
        {
          key: 'bible', label: t('bible'), Icon: BookOpenText, active: isBibleActive,
          path: '/bible', onClick: () => void goLazy('/bible'), status: bibleStatus,
        },
        // 집중 기도 — 하단 도크와 동일한 스톱워치 아이콘
        {
          key: 'focus', label: t('railPrayerFocus'), Icon: Timer, active: pathname === '/prayer-focus',
          path: '/prayer-focus', onClick: () => void goLazy('/prayer-focus'),
        },
      ],
    },
    {
      key: 'together',
      label: t('railSecTogether'),
      items: [
        {
          key: 'card', label: t('railVerseCard'), Icon: ImageSquare, active: isVerseCardActive,
          path: '/bible/photo-verse', onClick: () => void goLazy('/bible/photo-verse'),
        },
        // 모임 — 소그룹 체크인·릴레이·기도 나눔
        {
          key: 'groups', label: t('railGroups'), Icon: UsersThree, active: isGroupsActive,
          path: '/groups', onClick: () => void goLazy('/groups'),
        },
      ],
    },
    {
      key: 'mine',
      label: t('railSecMine'),
      items: [
        // 신앙 여정 — 스트릭·타임라인·통계 (성장 페이지)
        {
          key: 'growth', label: t('railGrowth'), Icon: Path, active: isGrowthActive,
          path: '/growth', onClick: () => void goLazy('/growth'), status: growthStatus,
        },
        { key: 'profile', label: t('profile'), Icon: UserCircle, active: isProfileActive, path: '/profile', onClick: handleProfileClick },
      ],
    },
  ]

  // 활성 = 글리프 칸의 잉크 방울 + 줄 전체의 잉크빛 붓자국(2026-12-16, InkTrail — 성경 메뉴·도크와 같은 문법) + 진한 라벨.
  // 메뉴를 옮기면 방울이 레일을 따라 흘러가고 붓자국은 새 줄에 다시 칠해진다.
  // 이전: 블루 인장 타일(.seal-marker)+수채 붓자국(2026-11-24). 흰 알약·연한 블루 면·좌측 막대는 은퇴
  const activeKey = pendingKey ?? sections.flatMap((s) => s.items).find((i) => i.active)?.key ?? 'none'
  const itemClass = (active: boolean) =>
    `group relative isolate flex items-center justify-center xl:justify-start gap-3 min-h-[50px] rounded-2xl px-0 xl:px-2 py-1.5 active:scale-[0.97] transition-[color,background-color,transform] duration-150 ${
      active
        ? 'text-[var(--text-strong)] dark:text-white'
        : 'text-gray-600 dark:text-white/70 hover:text-[var(--text-strong)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
    }`

  return (
    <aside
      // 레일은 배경과 한 몸 — 크롬(헤더 + 레일)을 캔버스와 같은 톤(--desktop-chrome)으로 깐다.
      // 세로 헤어라인도, 흰 레일 vs 회색 캔버스의 세로 이음새도 없다(둘 다 어색하다는 피드백).
      // 화면의 층은 오직 "바닥(캔버스) / 떠 있는 흰 카드" 둘뿐이다.
      // chrome-type: 헤더와 함께 G마켓 산스로 그리는 "앱의 틀" (styles/gmarket-sans.css, lg+ 에서만)
      // 헤더 '가' 배율은 <html data-text-scale> 에서 CSS 로 상속(DesktopNavRail.css --rl)
      className="desktop-rail chrome-type hidden lg:flex fixed left-0 top-14 bottom-0 z-40 w-[76px] xl:w-[248px] flex-col bg-[var(--desktop-chrome)] px-3 xl:px-4 pt-5 pb-5"
      aria-label={t('railAria')}
    >
      {/* 수채 붓자국의 거친 가장자리(.rail-brush 가 참조) */}
      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id="rail-rough" x="-5%" y="-30%" width="110%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.09" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="9" />
        </filter>
      </svg>
      <nav className="relative flex flex-col">
        <InkTrail
          activeKey={activeKey}
          memoryKey="app-rail"
          filterId="ink-goo-app-rail"
          size={40}
          anchorSelector="[data-ink-anchor]"
          rowClassName="rail-ink-row"
          still
        />
        {sections.map((sec, si) => (
          <div key={sec.key} role="group" aria-label={sec.label} className="rail-sec flex flex-col gap-0.5">
            {/* 묶음 제목(xl) / 구분선(lg). 높이 티어가 낮으면 제목을 접는다 — DesktopNavRail.css */}
            <span
              className={`rail-sec-label hidden xl:block px-3 pb-1.5 text-[length:calc(13px*var(--rl,1))] font-bold text-[var(--text-muted)] ${si === 0 ? 'pt-0' : 'pt-4'}`}
              aria-hidden
            >
              {sec.label}
            </span>
            {si > 0 && <span className="xl:hidden mx-4 my-2 h-px bg-black/[0.07] dark:bg-white/[0.08]" aria-hidden />}
            {sec.items.map(({ key, label, Icon, active: routeActive, onClick, path, status }) => {
              const active = pendingKey ? key === pendingKey : routeActive
              return (
              <button
                key={key}
                onClick={() => {
                  // 비로그인 프로필은 로그인으로 튕기므로 잉크를 보내지 않는다.
                  // 집중 기도는 레일이 사라지는 몰입 화면(useDesktopRailVisible)이라 잉크가 잠깐 맺혔다 화면째 사라질 뿐이다(2026-12-17)
                  if (!routeActive && key !== 'focus' && !(key === 'profile' && !isLoggedIn())) beginNav(key)
                  onClick()
                }}
                onMouseEnter={path ? () => void preloadRoute(path) : undefined}
                aria-label={status ? `${label}, ${status.text}` : label}
                aria-current={active ? 'page' : undefined}
                aria-busy={path ? pendingPath === path : undefined}
                className={itemClass(active)}
              >
                {/* 글리프 자리 — 모든 줄이 같은 38px 칸을 써서 활성이 바뀌어도 라벨이 흔들리지 않는다.
                    활성은 이 칸 뒤에 잉크 방울이 맺힌다(InkTrail 이 data-ink-anchor 로 찾는다) */}
                <span
                  data-ink-anchor
                  className={`relative grid h-[38px] w-[38px] shrink-0 place-items-center rounded-xl transition-colors duration-200 ${
                    active ? 'text-white delay-150' : ''
                  }`}
                >
                  {path && pendingPath === path ? (
                    <RailSpinner />
                  ) : (
                    <Icon size={active ? GLYPH - 2 : GLYPH} weight={active ? 'fill' : 'bold'} />
                  )}
                </span>
                <span className="hidden xl:flex min-w-0 flex-col text-left leading-tight">
                  <span
                    className={`text-[length:calc(17px*var(--rl,1))] whitespace-nowrap ${active ? 'font-bold' : 'font-semibold'}`}
                  >
                    {label}
                  </span>
                  {status && (
                    <span
                      className={`mt-1 truncate text-[length:calc(13px*var(--rl,1))] chrome-type-off ${STATUS_TONE[status.tone]}`}
                    >
                      {status.text}
                    </span>
                  )}
                </span>
                <RailTip label={label} />
              </button>
              )
            })}
          </div>
        ))}
      </nav>

      {/* 레일 하단 삽화 — 남는 세로를 다 가져가고 그림은 바닥에 붙는다.
          보이는 조건(xl 폭 · 높이 티어 tall)과 네 변 페이드는 DesktopNavRail.css 가 쥔다.
          장식이므로 aria-hidden — 스크린리더의 메뉴 읽기 흐름에 끼어들지 않는다 */}
      {showRailArt && (
        <div
          className={`rail-bottom-art${railArtReady ? ' is-loaded' : ''}`}
          style={{ backgroundImage: `url(${pairSrc(RAIL_BOTTOM, theme)})` }}
          aria-hidden
        >
          {/* 비·뇌우·눈·폭설일 때만 같은 그림 위에 날씨 연출을 겹친다 (맑은 날엔 아무것도 그리지 않음) */}
          {railArtReady && <RailWeatherFx src={pairSrc(RAIL_BOTTOM, theme)} theme={theme} />}
          {/* 해 — 일출~일몰을 따라 언덕 위 하늘을 건너는 옅은 빛무리(2026-11-14).
              날씨 연출과는 함께 뜨지 않는다(비·눈이면 해가 숨는다) — 캔버스 뒤에 두면 미리보기 때 가려진다 */}
          {railArtReady && <RailSun />}
          {/* 갠 날의 옅은 하늘빛 구름 — 해 앞을 천천히 지나간다(비·눈일 때는 캔버스의 먹구름이 대신한다) */}
          {railArtReady && <RailClouds />}
          {/* 사계절 나무 — 예배당 왼쪽 앞 언덕(2026-11-22 시연). 해·구름보다 앞(나무 뒤로 해가 지나간다) */}
          {railArtReady && <RailTree theme={theme} />}
        </div>
      )}

      {/* 나눔 액션 — X/인스타 데스크톱 문법의 단일 주 CTA. 누르면 모바일 홈 FAB과
          같은 3액션 스피드 다이얼(기도·감사·말씀 카드)이 팝오버로 열린다.
          두 버튼을 세로로 쌓던 이전 형태보다 위계가 분명하고 확장에도 유리하다.
          ★ 폭은 내용만큼(알약형) — 레일 폭을 꽉 채우던 풀폭은 좌측 정렬 메뉴와 따로 놀아
            위 메뉴 아이콘 열에 맞춰 왼쪽으로 붙인다(items-start). 좁은 바에서는 원형
          ★ 삽화 아래에 둔다(2026-11-14) — 메뉴 바로 밑에 있으면 노트북 높이에서 삽화 위 하늘을
            가려 구름·번개가 보일 자리가 없었다. 삽화가 없는 화면·높이에서는 삽화 칸이 사라지므로
            예전처럼 메뉴 바로 아래에 온다(간격은 DesktopNavRail.css 의 .rail-share) */}
      <div
        className={`rail-share mt-6 relative flex flex-col items-center xl:items-start${
          mailbox ? ' has-mailbox' : ''
        }`}
      >
        {dialOpen && (
          <>
            {/* 엽서가 레일 메뉴 위에 겹치므로 뒤를 바탕색으로 살짝 덮어 물러서게 한다 */}
            <div
              className="fixed inset-0 z-40 bg-[color-mix(in_srgb,var(--surface)_62%,transparent)]"
              style={{ animation: 'share-post-scrim 0.18s ease-out both' }}
              onClick={() => setDialOpen(false)}
              aria-hidden
            />
            {/* 하늘 우체국 — 메뉴 세 줄 대신 우표 붙은 엽서 세 장이 부채처럼 손에 쥐어진다.
                FAB 아이콘(하늘에 보내는 편지)의 이야기를 팝오버 전체로 넓힌 것. 고른 엽서는
                하늘로 날아간 뒤 작성 창이 열린다. 움직임은 열 때·고를 때만(유휴 반복 없음). */}
            <SharePostcards
              variant="rail"
              // 우체통에서 열면 엽서가 우체통 위로 올라온다(우체통을 가리지 않게)
              className={`absolute z-50 left-0 ${
                mailbox ? 'rail-share-dial--mailbox' : 'bottom-[calc(100%_+_14px)]'
              }`}
              onSend={sendPostcard}
              onVerseCardIntent={() => void preloadRoute('/bible/photo-verse')}
            />
          </>
        )}

        {/* 그림 속 우체통 = 나누기 버튼 (2026-11-17). 삽화가 실제로 보이는 폭·높이에서만 CSS 가
            드러내고, 그때는 아래 엽서 버튼을 숨긴다. 우체통은 그림에 그려져 있고 이건 투명한 누를 영역 */}
        {mailbox && (
          <button
            type="button"
            className="rail-mailbox group z-50"
            onClick={() => setDialOpen((open) => !open)}
            onMouseEnter={prewarmPostcardFont}
            aria-label={t('railShare')}
            aria-keyshortcuts="n"
            aria-haspopup="menu"
            aria-expanded={dialOpen}
          >
            <span className="rail-mailbox__halo" aria-hidden />
            {!dialOpen && <RailTip label={`${t('railShare')} · N`} placement="top" />}
          </button>
        )}

        {/* 엽서 묶음 버튼 — 누르면 깔린 엽서가 빠져나가 위의 엽서 부채가 된다 */}
        <SharePostcardButton
          variant="rail"
          open={dialOpen}
          label={t('railShare')}
          onClick={() => setDialOpen((open) => !open)}
          onMouseEnter={prewarmPostcardFont}
          aria-label={t('railShare')}
          aria-keyshortcuts="n"
          aria-haspopup="menu"
          aria-expanded={dialOpen}
          // xl 은 툴팁이 숨고 라벨이 직접 붙으니 단축키 힌트는 네이티브 title 로
          title={isXl ? `${t('railShare')} · N` : undefined}
          className="group z-50"
        >
          {!dialOpen && <RailTip label={`${t('railShare')} · N`} />}
        </SharePostcardButton>
      </div>

      {/* 하단 유틸리티 — 사이트 설정 성격의 액션(테마·전체 메뉴)만 남긴다.
          "내 것"인 알림과 계정은 헤더 우상단 클러스터(HeaderAccountCluster)가 담당한다.
          메뉴 패널은 NewHeader가 소유하므로 커스텀 이벤트로 열기만 요청한다 */}
      <div className="mt-auto pt-4 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col xl:flex-row items-center xl:justify-between gap-1 xl:gap-1">
        {/* 테마 토글 — 달 아이콘만으로는 "야간 모드"인지 모르시는 분이 많아
            라벨이 들어갈 자리가 있는 xl 폭에서는 글자를 함께 보여준다 */}
        <button
          onClick={toggleTheme}
          onPointerEnter={prewarmThemeToggle}
          onFocus={prewarmThemeToggle}
          aria-label={t('themeToggleAria')}
          className="group relative w-12 h-12 xl:w-auto xl:px-3 xl:gap-2 rounded-xl flex items-center justify-center text-gray-600 dark:text-white/75 hover:text-brand hover:bg-[var(--brand-soft)] active:scale-[0.94] transition-[color,background-color,transform] duration-150"
        >
          <span className="material-icons-outlined text-[26px] leading-none inline-flex items-center justify-center w-[26px] h-[26px] overflow-hidden shrink-0">
            {theme === 'dark' ? 'light_mode' : 'dark_mode'}
          </span>
          <span className="hidden xl:inline text-[length:calc(15px*var(--rl,1))] font-semibold whitespace-nowrap">
            {theme === 'dark' ? t('railThemeDay') : t('railThemeNight')}
          </span>
          <RailTip
            label={theme === 'dark' ? t('railThemeToLight') : t('railThemeToDark')}
            placement="top"
            hideAtXl
          />
        </button>

        <button
          onClick={() => window.dispatchEvent(new CustomEvent('chambit:open-menu'))}
          onPointerEnter={() => window.dispatchEvent(new CustomEvent('chambit:warm-menu'))}
          aria-label={t('allMenu')}
          className="group relative w-12 h-12 rounded-xl flex items-center justify-center text-gray-600 dark:text-white/75 hover:text-brand hover:bg-[var(--brand-soft)] active:scale-[0.94] transition-[color,background-color,transform] duration-150"
        >
          <span className="material-icons-outlined text-[26px] leading-none inline-flex items-center justify-center w-[26px] h-[26px] overflow-hidden">
            more_vert
          </span>
          <RailTip label={t('allMenu')} placement="top" />
        </button>
      </div>
    </aside>
  )
}

export default DesktopNavRail
