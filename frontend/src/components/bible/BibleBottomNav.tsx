import { startTransition, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '../../contexts/LanguageContext'
import { preloadBudget, scheduleAfterFirstScreen } from '../../utils/idlePreload'
import { preloadRoute } from '../../utils/routePreload'
import { PLAN_HERO, warmPair, warmRouteThemeAssets } from '../../utils/themeAssets'
import InkTrail from './InkTrail'
import { usePendingNav } from './usePendingNav'

/** 'alarm'(구절 알람)·'meditation'(오늘의 묵상)은 목적지로만 존재한다 —
    도크/레일 항목에는 없어 활성 표시가 붙지 않는다.
    'typing'(말씀 필사)은 PC 레일에만 있다 — 모바일은 /bible 허브 타일·나의 신앙 메뉴로 들어온다 */
export type BibleNavKey =
  | 'read'
  | 'search'
  | 'plans'
  | 'atlas'
  | 'wordbook'
  | 'genealogy'
  | 'alarm'
  | 'meditation'
  | 'typing'

// 도크 키 → 경로. 누르기 전(pointerdown)에도 같은 표로 청크·첫 데이터를 데운다(routePreload 테이블에 있는 곳만)
const NAV_PATHS: Record<Exclude<BibleNavKey, 'read' | 'search'>, string> = {
  plans: '/bible/plans',
  atlas: '/bible/atlas',
  wordbook: '/bible/wordbook',
  genealogy: '/bible/genealogy',
  alarm: '/bible/alarm',
  meditation: '/bible/meditation',
  typing: '/bible/typing',
}

const warmRoute = (key: BibleNavKey) => {
  if (key === 'read' || key === 'search') return
  void preloadRoute(NAV_PATHS[key])
}

interface BibleBottomNavProps {
  active: BibleNavKey
  /**
   * BibleStudy 안에서는 읽기/검색이 페이지 이동 없이 탭 전환된다.
   * 없으면(플랜/가계도 페이지 등) /bible 로 라우팅해서 해당 탭을 연다.
   */
  onSelectTab?: (tab: 'read' | 'search') => void
}

/**
 * 성경 섹션 전용 하단 네비게이션 (읽기 | 검색 | 플랜 | 단어장 | 가계도).
 * - 홈 BottomNavigation과 동일한 글래스 독(떠 있는 라운드 카드) 형태로 통일
 * - PWA 홈 인디케이터 영역은 safe-area 패딩으로 확보
 * - 검색 등에서 모바일 키보드가 올라오면 바를 숨긴다
 *   (Android에서 키보드 바로 위에 바가 떠서 화면을 잡아먹는 것 방지)
 * - 컨테이너는 본문과 동일한 max-w-md 중앙 정렬
 */
const BibleBottomNav = ({ active, onSelectTab }: BibleBottomNavProps) => {
  const navigate = useNavigate()
  const { language } = useLanguage()
  // 누른 즉시 잉크를 먼저 보낸다 — 새 화면 렌더(전환)는 그 뒤에 따라온다 (usePendingNav)
  const [shown, beginNav] = usePendingNav(active)
  const [keyboardOpen, setKeyboardOpen] = useState(false)

  // 네비 목적지(읽기·플랜·지도·가계도) lazy 청크 prefetch — 홈 BottomNavigation과 동일 패턴.
  // 특히 Genealogy는 87KB라 첫 탭에서 받기 시작하면 전환이 눈에 띄게 늦다.
  useEffect(() => {
    const prefetch = () => {
      import('../../pages/Bible/BibleStudy')
      import('../../pages/Bible/Plans/PlanList')
      void preloadRoute('/bible/genealogy')
      // 지도여행은 이 도크에서 가장 무거운 목적지다(청크+장소·여정 데이터 약 55KB gz).
      // 청크를 평가하는 시점에 해안선(data/landPath) 요청까지 같이 시작된다 —
      // useLandPath 가 모듈 최상단에서 받아 두기 때문이다.
      import('../../pages/Bible/Atlas/AtlasMap')
      // 필사 허브(JS 8KB + typing.css 9.5KB gz) — 도크엔 없지만 허브 타일로 들어오는 곳이라,
      // 청크를 미리 안 받으면 타일을 눌러도 청크가 올 때까지 이전 화면에 멈춰 있었다
      import('../../pages/Bible/Typing/TypingHome')
      // 단어장(JS 10KB + 시트 9KB) — 도크 목적지인데 빠져 있어 누른 뒤에야 청크 → 목록이 직렬로 왔다.
      // 로그인 상태면 첫 페이지도 같이(캐시가 비었을 때만), 'low' 우선순위라 본문 요청을 밀지 않는다
      void preloadRoute('/bible/wordbook', { idle: true })
      // 플랜·지도 히어로 삽화는 CSS 배경이라 청크를 미리 받아둬도 화면이 그려진 뒤에야
      // 요청이 나간다 — 청크와 같은 시점에 이미지까지 데운다 (themeAssets.ts).
      // 지도 배경은 폭에 따라 다른 파일이라 매니페스트가 고르게 한다.
      void warmPair(PLAN_HERO)
      void warmRouteThemeAssets('/bible/atlas')
    }
    // 첫 화면(장 본문·API)이 끝난 뒤 유휴 시간에 — 절약 모드·2G 에선 받지 않는다
    if (preloadBudget() === 'none') return
    return scheduleAfterFirstScreen(prefetch)
  }, [])

  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const handleResize = () => {
      // 키보드가 차지한 높이가 충분히 크면(오탐 방지 150px) 키보드로 간주
      setKeyboardOpen(window.innerHeight - vv.height > 150)
    }
    vv.addEventListener('resize', handleResize)
    return () => vv.removeEventListener('resize', handleResize)
  }, [])

  const labels =
    language === 'ko'
      ? { read: '읽기', search: '검색', plans: '플랜', atlas: '지도', wordbook: '단어장', genealogy: '가계도' }
      : { read: 'Read', search: 'Search', plans: 'Plans', atlas: 'Atlas', wordbook: 'Words', genealogy: 'Genealogy' }

  const items: { key: BibleNavKey; icon: string; label: string }[] = [
    { key: 'read', icon: 'menu_book', label: labels.read },
    { key: 'search', icon: 'search', label: labels.search },
    { key: 'plans', icon: 'event_available', label: labels.plans },
    { key: 'atlas', icon: 'travel_explore', label: labels.atlas },
    { key: 'wordbook', icon: 'spellcheck', label: labels.wordbook },
    { key: 'genealogy', icon: 'account_tree', label: labels.genealogy },
  ]

  const handleSelect = (key: BibleNavKey) => {
    if (key === active || key === shown) return
    beginNav(key)
    if (key === 'read' || key === 'search') {
      if (onSelectTab) {
        // 탭 전환(본문 ↔ 검색)은 무거운 동기 렌더였다 — 전환으로 돌려 잉크·눌림 표시가 먼저 그려지게 한다
        startTransition(() => onSelectTab(key))
      } else {
        navigate(key === 'search' ? '/bible?tab=search' : '/bible')
      }
      return
    }
    navigate(NAV_PATHS[key])
  }

  if (keyboardOpen) {
    return null
  }

  return (
    // lg+에선 좌측 성경 레일(BibleSideRail)의 세로 내비가 대신한다 — 도크는 모바일 전용
    <nav className="fixed inset-x-0 bottom-0 z-40 lg:hidden" aria-label="성경 메뉴" data-bible-dock>
      <div className="mx-auto max-w-md px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
        {/* Glass dock — 홈 BottomNavigation과 동일한 표면(블러 + 상단 빛줄 + soft shadow) */}
        <div className="relative backdrop-blur-xl bg-white/80 dark:bg-[#201f1f]/90 border border-black/[0.04] dark:border-white/[0.08] rounded-2xl px-3 py-2 flex items-center justify-between shadow-[0_4px_16px_rgba(0,0,0,0.08),0_8px_24px_var(--brand-soft)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.5),0_12px_28px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.06)]">
          {/* 다크모드 카드 표면 그라데이션 — 카드 시스템과 동일 */}
          <div className="hidden dark:block absolute inset-0 rounded-2xl bg-gradient-to-b from-white/[0.05] via-transparent to-white/[0.02] pointer-events-none" />
          {/* 지금 있는 메뉴 = 잉크 방울 — PC 성경 레일과 같은 모양(InkTrail). 모바일은 흘러가지 않고 바로 그 자리에 맺힌다(still) */}
          <InkTrail activeKey={shown} memoryKey="bible-dock" filterId="ink-goo-dock" size={40} still />
          {items.map(({ key, icon, label }) => {
            const isActive = key === shown
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSelect(key)}
                onPointerDown={() => warmRoute(key)}
                aria-label={label}
                aria-current={isActive ? 'page' : undefined}
                className={`relative z-10 flex items-center justify-center w-12 h-12 rounded-xl transition-[color,background-color,transform] duration-150 active:scale-90 ${
                  isActive
                    ? 'text-white [transition-delay:150ms]'
                    : 'text-gray-500 dark:text-white/70 hover:text-[var(--text-strong)] active:text-[var(--text-strong)]'
                }`}
              >
                <span className="material-icons-outlined text-[26px] leading-none">
                  {icon}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </nav>
  )
}

export default BibleBottomNav
