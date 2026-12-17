import { startTransition, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '../../contexts/LanguageContext'
import type { BibleNavKey } from './BibleBottomNav'
import { preloadBudget, scheduleAfterFirstScreen } from '../../utils/idlePreload'
import { preloadRoute } from '../../utils/routePreload'
import { useFeedTextScale } from '../../utils/feedTextScale'
import { safeStorage } from '../../utils/safeStorage'
import { usePageZoomRequest } from '../../utils/textScaleRoutes'
import { PLAN_HERO, alarmArtPair, warmPair, warmRouteThemeAssets } from '../../utils/themeAssets'
import InkTrail from './InkTrail'
import { usePendingNav } from './usePendingNav'
import './BibleSideRail.css'

// 레일 키 → 경로. 누르기 전(pointerdown)에도 같은 표로 청크·첫 데이터를 데운다(routePreload 테이블에 있는 곳만)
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

interface BibleSideRailProps {
  active: BibleNavKey
  /** BibleStudy 안에서는 읽기/검색이 페이지 이동 없이 탭 전환된다 (BibleBottomNav와 동일 규약) */
  onSelectTab?: (tab: 'read' | 'search') => void
  /** 레일 아래쪽 내용 — 읽기 화면의 장 개요(ChapterOutlineRail). 없으면 내비만 있는 좁은 레일 */
  children?: ReactNode
}

const COLLAPSED_KEY = 'bible-rail-collapsed'


const readCollapsed = (): boolean => safeStorage.get(COLLAPSED_KEY) === '1'

/**
 * PC 전용(lg+) 성경 섹션 좌측 레일 — 모바일 하단 도크(BibleBottomNav)의 데스크톱 대응물.
 * 위에는 읽기·검색·플랜·지도여행·필사·단어장·가계도 세로 내비, 아래에는 화면별 내용(읽기 화면의 장 개요)이 붙는다.
 * 예전엔 같은 목적지를 헤더 아래 가로 탭(BibleSectionTabs)으로 두었는데, 전역 헤더 밑에
 * 메뉴가 한 층 더 생겨 어색했고 본문 위 스택도 한 층 늘어나 레일로 옮겼다.
 *
 * - 접기: 아이콘만 남는 활동 바(56px)로 줄어든다. 기기별 저장.
 * - 이 앱은 #root/body overflow 구조 탓에 position: sticky가 먹지 않는다.
 *   폭만 차지하는 슬롯을 flex에 두고, 실제 레일은 fixed로 띄워 슬롯의 left를 따라간다.
 * - 1024px 미만에선 layout.css가 통째로 숨긴다(도크가 담당).
 */
const BibleSideRail = ({ active, onSelectTab, children }: BibleSideRailProps) => {
  const navigate = useNavigate()
  const { language } = useLanguage()
  // 누른 즉시 잉크를 먼저 보낸다 — 새 화면 렌더(전환)는 그 뒤에 따라온다 (usePendingNav)
  const [shown, beginNav] = usePendingNav(active)
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const slotRef = useRef<HTMLDivElement>(null)
  const [slotLeft, setSlotLeft] = useState<number | null>(null)

  // 레일 목적지 lazy 청크 prefetch — 하단 도크(BibleBottomNav)와 동일 패턴.
  // 플랜 히어로 삽화는 CSS 배경이라 청크를 미리 받아둬도 화면이 그려진 뒤에야
  // 요청이 나간다 — 청크와 같은 시점에 이미지까지 데운다 (themeAssets.ts)
  useEffect(() => {
    const prefetch = () => {
      import('../../pages/Bible/BibleStudy')
      import('../../pages/Bible/Plans/PlanList')
      void preloadRoute('/bible/genealogy')
      import('../../pages/Bible/Atlas/AtlasMap')
      // 필사 허브(JS 8KB + typing.css 9.5KB gz) — 레일 목적지인데 빠져 있어 첫 진입마다 청크를 기다렸다
      import('../../pages/Bible/Typing/TypingHome')
      // 단어장 — 레일 목적지인데 빠져 있어 누른 뒤에야 청크 → 목록이 직렬로 왔다 (첫 페이지도 같이, 캐시가 비었을 때만)
      void preloadRoute('/bible/wordbook', { idle: true })
      void warmPair(PLAN_HERO)
      // 지도여행 배경도 CSS 배경이다 — 폭에 따라 파일이 달라 매니페스트가 고르게 한다
      void warmRouteThemeAssets('/bible/atlas')
      // 알람 히어로 삽화도 같은 사정이다. 폭에 따라 쓰는 에셋이 달라서(원본 장면 /
      // 모바일 띠) alarmArtPair 가 화면 폭을 보고 고른다.
      // 모바일 하단 도크에는 넣지 않았다 — 알람은 도크 목적지가 아니라, 방문하지도
      // 않을 사용자에게 미리 받게 할 이유가 없다(페이지가 직접 데운다).
      void warmPair(alarmArtPair())
    }
    // 첫 화면(장 본문·API)이 끝난 뒤 유휴 시간에 — 절약 모드·2G 에선 받지 않는다
    if (preloadBudget() === 'none') return
    return scheduleAfterFirstScreen(prefetch)
  }, [])

  const labels =
    language === 'ko'
      ? { read: '읽기', search: '검색', plans: '플랜', atlas: '지도여행', typing: '필사', wordbook: '단어장', genealogy: '가계도', menu: '성경' }
      : { read: 'Read', search: 'Search', plans: 'Plans', atlas: 'Atlas', typing: 'Typing', wordbook: 'Words', genealogy: 'Genealogy', menu: 'Bible' }

  const items: { key: BibleNavKey; icon: string; label: string }[] = [
    { key: 'read', icon: 'menu_book', label: labels.read },
    { key: 'search', icon: 'search', label: labels.search },
    { key: 'plans', icon: 'event_available', label: labels.plans },
    { key: 'atlas', icon: 'travel_explore', label: labels.atlas },
    { key: 'typing', icon: 'edit_note', label: labels.typing },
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

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      safeStorage.set(COLLAPSED_KEY, next ? '1' : '0')
      return next
    })
  }

  // 슬롯의 화면상 left를 따라간다 — 전역 레일 폭(lg/xl)·창 크기·접힘에 따라 바뀐다.
  // PC 글씨 크기 zoom 화면(/bible/plans 등, common.css `[data-app-scale]`)에선 rect 는 확대된 화면 좌표인데
  // style.left 는 zoom 안에서 다시 곱해진다 — --az 로 나누지 않으면 레일이 본문 카드 위로 밀려 겹친다
  const measure = useCallback(() => {
    const slot = slotRef.current
    if (!slot) return
    const az = parseFloat(getComputedStyle(slot).getPropertyValue('--az')) || 1
    const left = slot.getBoundingClientRect().left / az
    setSlotLeft((prev) => (prev === left ? prev : left))
  }, [])

  useEffect(() => {
    let raf = 0
    const onChange = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        measure()
      })
    }
    onChange()
    document.addEventListener('scroll', onChange, { capture: true, passive: true })
    window.addEventListener('resize', onChange)
    return () => {
      document.removeEventListener('scroll', onChange, { capture: true })
      window.removeEventListener('resize', onChange)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [measure])

  // 접힘/펼침·내용 유무로 슬롯 폭이 바뀌면 다음 프레임에 다시 잰다.
  // zoom 이 켜지고 꺼질 때도 — /bible 허브는 마운트 뒤 requestPageZoom 으로 zoom 을 켜고,
  // 2200px+ 대형 모니터에선 기본 글씨에서도 켜져 textScale 이 그대로라 이것만으론 다시 재지 않는다
  const hasBody = !!children
  const textScale = useFeedTextScale()
  const pageZoom = usePageZoomRequest()
  useEffect(() => {
    const raf = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(raf)
  }, [collapsed, hasBody, textScale, pageZoom, measure])

  const variant = collapsed ? 'corl--collapsed' : hasBody ? '' : 'corl--nav'
  const slotVariant = collapsed ? 'corl-slot--collapsed' : hasBody ? '' : 'corl-slot--nav'

  return (
    <div className={`corl-slot ${slotVariant}`} ref={slotRef}>
      <nav
        className={`corl ${variant}`}
        aria-label="성경 메뉴"
        style={slotLeft != null ? { left: slotLeft } : undefined}
      >
        <div className="corl-nav-head">
          {!collapsed && <span className="corl-label corl-nav-label">{labels.menu}</span>}
          <button
            type="button"
            className="corl-collapse"
            onClick={toggleCollapsed}
            aria-label={collapsed ? '메뉴 펼치기' : '메뉴 접기'}
            title={collapsed ? '메뉴 펼치기' : '메뉴 접기'}
          >
            <span className="material-icons-round">{collapsed ? 'chevron_right' : 'chevron_left'}</span>
          </button>
        </div>

        <svg width="0" height="0" className="corl-ink-defs" aria-hidden>
          <filter id="corl-rough" x="-5%" y="-30%" width="110%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035 0.09" numOctaves="2" seed="7" />
            <feDisplacementMap in="SourceGraphic" scale="8" />
          </filter>
        </svg>
        <ul className="corl-nav">
          {/* 지금 있는 메뉴 = 잉크 방울(2026-12-16 확정 E안 — 알약 면·펜 동그라미는 써 보고 반려). 모바일 도크와 공용 */}
          {/* 펼친 레일은 전역 레일(DesktopNavRail .rail-ink-row)처럼 지금 줄 전체에 잉크빛 붓자국을 깐다 — 방울만 있으면
              아이콘에 얼룩이 묻은 것처럼 보였다(2026-12-17 피드백). 필터(#corl-rough)는 아래 svg */}
          <InkTrail
            as="li"
            activeKey={shown}
            layoutKey={collapsed}
            memoryKey="bible-rail"
            filterId="ink-goo-rail"
            size={32}
            rowClassName={collapsed ? undefined : 'corl-ink-row'}
            still
          />
          {items.map(({ key, icon, label }) => {
            const isActive = key === shown
            return (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => handleSelect(key)}
                  onPointerEnter={() => warmRoute(key)}
                  onPointerDown={() => warmRoute(key)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={label}
                  title={collapsed ? label : undefined}
                  className={`corl-nav-item${isActive ? ' active' : ''}`}
                >
                  <span className="material-icons-outlined">{icon}</span>
                  {!collapsed && <span className="corl-nav-text">{label}</span>}
                </button>
              </li>
            )
          })}
        </ul>

        {/* 화면별 내용(장 개요) — 접힌 상태에선 아이콘 바만 남긴다 */}
        {children && !collapsed && <div className="corl-body">{children}</div>}
      </nav>
    </div>
  )
}

export default BibleSideRail
