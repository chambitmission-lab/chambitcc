import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLanguage } from '../../../../contexts/LanguageContext'
import { NAV_ICONS, Svg, IconPerson } from './NavIcons'
import { useIntercessionSummary } from '../../../../hooks/useIntercession'
import type { Translation } from '../../../../locales'
import { IS_BETA } from '../../../../config/site.mjs'
import { BETA_MENU_SECTIONS, DESKTOP_MENU_SECTIONS, NAV_CATALOG, navEntries, type NavEntry } from '../../navCatalog'
import { openCommandPalette, preloadCommandPalette } from '../../../command/commandEvents'
import { preloadRoute } from '../../../../utils/routePreload'
import { sessionStore, tokenStore } from '../../../../utils/tokenStore'
import { ACCOUNT_KEYWORDS, matchesKeywords } from '../../../command/accountSearch'
import { safeStorage } from '../../../../utils/safeStorage'
import MenuTapLink from './MenuTapLink'
import '../../../bible/inkTrail.css'

// 항목에 손이 닿는 순간 그 화면의 청크·데이터를 띄운다. 메뉴가 열릴 때 전체를 순차로 받고 있지만
// 뒤쪽 항목은 아직 차례가 안 왔을 수 있다 — 모바일은 호버가 없으니 pointerdown(탭 시작)에 건다.
// 이미 받았거나 받는 중이면 preloadRoute 가 그대로 돌려주므로 중복 요청은 없다.
const warmOnTouch = (path: string) => ({
  onPointerEnter: () => void preloadRoute(path),
  onPointerDown: () => void preloadRoute(path),
})

// 항목의 이름·설명·아이콘은 layout/navCatalog.ts 한 곳 — 여기선 묶음과 순서만 고른다.

interface NavSection {
  titleKey: keyof Translation
  items: NavEntry[]
}

// 모바일 런처 — 사용자 유형별 동선: 새가족(교회 안내) → 콘텐츠 → 교인 커뮤니티 순
const MENU_SECTIONS: NavSection[] = IS_BETA ? BETA_MENU_SECTIONS.map((s) => ({ titleKey: s.titleKey, items: navEntries(s.paths) })) : [
  {
    titleKey: 'navGroupChurch',
    items: navEntries([
      '/about', '/greeting', '/vision', '/visit', '/floors', '/people', '/yegrina', '/organization', '/history',
      '/worship', '/education', '/events', '/seats', '/culture',
    ]),
  },
  { titleKey: 'navGroupContent', items: navEntries(['/sermon', '/bible', '/ministry']) },
  { titleKey: 'navGroupCommunity', items: navEntries(['/today', '/companion', '/groups', '/classes', '/serve', '/mission', '/survey', '/news']) },
]

// 게임·이벤트성 메뉴 — 구조는 같게 두고 아이콘 색으로만 톤을 분리한다
const ACTIVITY_ITEMS = navEntries(IS_BETA ? ['/garden', '/bluemarble'] : ['/garden', '/bluemarble', '/bible/typing', '/handwriting', '/answered-prayers', '/intercession'])

// PC(lg+) 메가 메뉴 — "자주 찾는" 카드(시선의 출발점) + 이름만 있는 4칸 목록 + 상단 메뉴 찾기.
// 전엔 23개 항목이 전부 "아이콘 칩 + 이름 + 설명" 같은 무게라 회색 글자 벽처럼 읽혔다.
// 설명은 카드와 검색 결과에만 두고, 목록 행은 호버/포커스 때 말풍선으로만 보인다. 브랜드 강조도 카드 한 곳뿐.
// 모바일 묶음(MENU_SECTIONS)은 그대로 둔다 — 4열 아이콘 런처라 사정이 다르다.
//
// "자주 찾는" 카드는 성도가 직접 고른다(목록·검색 결과의 ☆). 처음엔 누구나 먼저 찾는 예배·성경·일정.
// 고른 메뉴도 목록 제자리에 ★로 남긴다 — 고정할 때마다 목록이 당겨지면 손이 위치를 못 외운다.
const DEFAULT_FEATURED = IS_BETA ? ['/bible/story', '/bible', '/bible/radio'] : ['/worship', '/bible', '/events']
/* 카드 칸이 4칸 목록보다 길어지지 않을 만큼. 4장부터는 설명 줄을 접은 낮은 카드로 그린다 */
const FEATURED_MAX = 8

const DESKTOP_SECTIONS: NavSection[] = DESKTOP_MENU_SECTIONS.map((s) => ({ titleKey: s.titleKey, items: navEntries(s.paths) }))

const IconSearch = ({ className }: { className?: string }) => (
  <Svg className={className}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
  </Svg>
)

// 검색 비교용 — 대소문자·띄어쓰기 무시 ("오시는 길" = "오시는길")
const norm = (v: string) => v.toLowerCase().replace(/\s+/g, '')

/* 서버 없이 이 기기에만 — 같은 PC 를 가족이 같이 써도 섞이지 않게 계정별 키(비로그인은 빈 이름) */
const featuredKey = () => `navMenu:favorites:${sessionStore.get('username') ?? ''}`

const readFeatured = (): string[] => {
  const parsed = safeStorage.getJson(featuredKey())
  if (parsed === undefined) return DEFAULT_FEATURED
  // 카탈로그에서 빠진 메뉴(경로가 바뀐 화면 등)는 조용히 버린다
  return Array.isArray(parsed)
    ? parsed.filter((p): p is string => typeof p === 'string' && NAV_CATALOG.some(i => i.path === p)).slice(0, FEATURED_MAX)
    : DEFAULT_FEATURED
}

/* PC 메가 메뉴·모바일 런처가 같은 저장값을 쓴다 — 한쪽에서 고르면 다른 쪽에도 그대로 */
const useFeatured = (visible: (item: NavEntry) => boolean) => {
  const [featured, setFeatured] = useState(readFeatured)

  const featuredItems = featured
    .map(path => NAV_CATALOG.find(i => i.path === path))
    .filter((i): i is NavEntry => !!i && visible(i))
  const full = featured.length >= FEATURED_MAX

  /* 저장이 막힌 브라우저(사생활 보호 모드 등)에서도 메뉴가 열려 있는 동안은 그대로 동작한다 */
  const togglePin = (path: string) => {
    setFeatured(prev => {
      const next = prev.includes(path)
        ? prev.filter(p => p !== path)
        : prev.length < FEATURED_MAX ? [...prev, path] : prev
      safeStorage.setJson(featuredKey(), next)
      return next
    })
  }
  const pinOf = (path: string): PinProps => ({ pinned: featured.includes(path), full, onToggle: () => togglePin(path) })

  return { featuredItems, togglePin, pinOf }
}

const IconStar = ({ filled }: { filled: boolean }) => (
  <svg viewBox="0 0 24 24" className="w-[calc(16px*var(--mm,1))] h-[calc(16px*var(--mm,1))]" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" aria-hidden="true">
    <path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />
  </svg>
)

interface PinProps {
  pinned: boolean
  /** 이미 꽉 찼을 때 — 빈 ☆ 은 누를 수 없고 말풍선으로 이유를 알린다 */
  full: boolean
  onToggle: () => void
}

/* ☆ — 링크 안에 넣지 않는다(a 안의 button 은 무효 HTML). 부모(group relative) 오른쪽에 겹쳐 둔다.
   고정된 건 늘 보이고, 아닌 건 호버/포커스 때만 */
const PinButton = ({ pinned, full, onToggle, className = '' }: PinProps & { className?: string }) => {
  const { t } = useLanguage()
  const label = t(pinned ? 'navMenuPinRemove' : full ? 'navMenuPinFull' : 'navMenuPinAdd')
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={!pinned && full}
      aria-pressed={pinned}
      aria-label={label}
      title={label}
      className={`absolute top-1/2 -translate-y-1/2 p-1 rounded-md transition-opacity disabled:cursor-not-allowed ${
        pinned
          ? 'text-[var(--amber-icon)] opacity-100'
          : 'text-ink-muted opacity-0 group-hover:opacity-100 focus-visible:opacity-100 enabled:hover:text-[var(--amber-icon)] disabled:group-hover:opacity-40'
      } ${className}`}
    >
      <IconStar filled={pinned} />
    </button>
  )
}

const SectionTitle = ({ children }: { children: string }) => (
  <h3 className="px-1.5 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
    {children}
  </h3>
)

/* 자주 찾는 카드 — 라이트는 흰 카드+파란 칩(A안), 다크는 밤하늘 남색+금빛 아이콘(F안).
   연한 파랑 면은 회청색 바탕 위에서 탁하게 떠 2026-12-09 에 바꿨다.
   글씨는 헤더 '가' 배율(--mm, NewHeader.css .mega-menu)을 곱한다 */
const FeaturedCard = ({
  item, label, desc, compact, onUnpin,
}: { item: NavEntry; label: string; desc: string; compact: boolean; onUnpin: () => void }) => {
  const { t } = useLanguage()
  const Icon = item.icon ? NAV_ICONS[item.icon] : null
  return (
    <div className="group relative">
      <Link
        to={item.path}
        {...warmOnTouch(item.path)}
        className={`flex items-center rounded-2xl border transition-[background-color,border-color,box-shadow] duration-150
          bg-white border-black/[0.07] shadow-[0_1px_2px_rgba(20,30,50,0.05)] hover:border-[rgba(49,130,246,0.5)] hover:shadow-[0_6px_16px_rgba(49,130,246,0.14)]
          dark:bg-[#1e2a47] dark:border-transparent dark:shadow-none dark:hover:bg-[#2a3a61] dark:hover:border-transparent dark:hover:shadow-none ${
          compact ? 'gap-3 pl-3 pr-9 py-[calc(10px+4px*var(--mr,0))]' : 'gap-3.5 pl-4 pr-9 py-[calc(14px+4px*var(--mr,0))]'
        }`}
      >
        <span className={`flex items-center justify-center rounded-xl shrink-0 bg-[var(--brand-soft-strong)] text-brand dark:bg-white/10 dark:text-[#ffd98a] ${
          compact ? 'w-[calc(36px*var(--mm,1))] h-[calc(36px*var(--mm,1))]' : 'w-[calc(44px*var(--mm,1))] h-[calc(44px*var(--mm,1))]'
        }`}>
          {Icon && <Icon className={compact ? 'w-[calc(19px*var(--mm,1))] h-[calc(19px*var(--mm,1))]' : 'w-[calc(22px*var(--mm,1))] h-[calc(22px*var(--mm,1))]'} />}
        </span>
        <span className="min-w-0">
          <span className={`block font-bold leading-tight text-ink-strong group-hover:text-brand dark:text-white dark:group-hover:text-[#ffe7b3] transition-colors ${
            compact ? 'truncate text-[length:calc(15.5px*var(--mm,1))]' : 'text-[length:calc(17px*var(--mm,1))]'
          }`}>
            {label}
          </span>
          {!compact && (
            <span className="block mt-1 text-[length:calc(13.5px*var(--mm,1))] leading-snug text-ink-muted dark:text-white/70 line-clamp-2 break-keep">
              {desc}
            </span>
          )}
        </span>
      </Link>
      {/* 카드에선 ★ 대신 호버 때만 × — 늘 떠 있으면 브랜드 면 위 노란 별들이 시선을 뺏는다 */}
      <button
        type="button"
        onClick={onUnpin}
        aria-label={t('navMenuPinRemove')}
        title={t('navMenuPinRemove')}
        className="absolute right-2 top-2 p-1 rounded-md text-ink-muted dark:text-white/60 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-ink-strong dark:hover:text-white transition-opacity"
      >
        <svg viewBox="0 0 24 24" className="w-[calc(14px*var(--mm,1))] h-[calc(14px*var(--mm,1))]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  )
}

/* 목록 행 — 작은 단색 아이콘 + 이름만. 설명은 호버(0.3초 뒤)/키보드 포커스 때 아래 말풍선으로.
   호버 면은 자주 찾는 카드와 같은 결(라이트 흰 면·다크 무채색 밝힘) — 연파랑 tint 는 회청색 판 위에서 탁해진다 */
const DesktopItem = ({
  item, label, desc, tipRight = false, pin,
}: { item: NavEntry; label: string; desc: string; tipRight?: boolean; pin: PinProps }) => {
  const Icon = item.icon ? NAV_ICONS[item.icon] : null
  return (
    <div className="group relative">
    <Link
      to={item.path}
      {...warmOnTouch(item.path)}
      className={`flex items-center gap-2.5 rounded-lg pl-3 py-[calc(8px+6px*var(--mr,0))] transition-[background-color,box-shadow] duration-150 outline-none
        hover:bg-white hover:shadow-[0_1px_3px_rgba(20,30,50,0.08)] focus-visible:bg-white focus-visible:shadow-[0_1px_3px_rgba(20,30,50,0.08)]
        dark:hover:bg-white/[0.07] dark:hover:shadow-none dark:focus-visible:bg-white/[0.07] dark:focus-visible:shadow-none ${
        pin.pinned ? 'pr-8' : 'pr-3 group-hover:pr-8 group-focus-within:pr-8'
      }`}
    >
      <span className="shrink-0 text-ink-muted group-hover:text-brand transition-colors">
        {Icon && <Icon className="w-[calc((18px+2px*var(--mr,0))*var(--mm,1))] h-[calc((18px+2px*var(--mr,0))*var(--mm,1))]" />}
      </span>
      <span className="min-w-0 truncate text-[length:calc((15.5px+1px*var(--mr,0))*var(--mm,1))] font-medium leading-tight text-ink-strong group-hover:text-brand transition-colors">
        {label}
      </span>
      <span
        role="tooltip"
        className={`
          pointer-events-none absolute top-full z-10 mt-0.5 ${tipRight ? 'right-2' : 'left-2'}
          rounded-lg px-2.5 py-1.5 shadow-lg whitespace-nowrap
          bg-gray-900 text-white dark:bg-white dark:text-gray-900
          text-[length:calc(12.5px*var(--mm,1))] leading-snug
          opacity-0 translate-y-0.5 transition duration-150
          group-hover:opacity-100 group-hover:translate-y-0 group-hover:delay-300
          group-has-[a:focus-visible]:opacity-100 group-has-[a:focus-visible]:translate-y-0
        `}
      >
        {desc}
      </span>
    </Link>
    <PinButton {...pin} className="right-1.5" />
    </div>
  )
}

/* 내 정보 검색 행 — /account 는 메뉴 카탈로그 밖이라 SearchResultItem(핀 고정) 대신 따로 그린다 */
const AccountSearchItem = ({ label, desc, active, onHover }: { label: string; desc: string; active: boolean; onHover: () => void }) => (
  <div className="group relative" onMouseEnter={onHover}>
    <Link
      to="/account"
      {...warmOnTouch('/account')}
      className={`flex items-center gap-3 rounded-xl pl-3 pr-3 py-2.5 transition-[background-color,box-shadow] ${active ? 'bg-white shadow-[0_1px_3px_rgba(20,30,50,0.08)] dark:bg-white/[0.07] dark:shadow-none' : 'hover:bg-white hover:shadow-[0_1px_3px_rgba(20,30,50,0.08)] dark:hover:bg-white/[0.07] dark:hover:shadow-none'}`}
    >
      <span className={`flex items-center justify-center w-[calc(36px*var(--mm,1))] h-[calc(36px*var(--mm,1))] rounded-lg shrink-0 bg-surface-high ${active ? 'text-brand' : 'text-ink'}`}>
        <IconPerson className="w-[calc(19px*var(--mm,1))] h-[calc(19px*var(--mm,1))]" />
      </span>
      <span className="min-w-0">
        <span className={`block text-[length:calc(15.5px*var(--mm,1))] font-semibold leading-tight ${active ? 'text-brand' : 'text-ink-strong'}`}>
          {label}
        </span>
        <span className="block mt-0.5 text-[length:calc(13px*var(--mm,1))] text-ink-muted truncate">{desc}</span>
      </span>
    </Link>
  </div>
)

/* 검색 결과 행 — 찾을 땐 설명까지 보여야 맞는 항목인지 안다 */
const SearchResultItem = ({
  item, label, desc, active, onHover, pin,
}: { item: NavEntry; label: string; desc: string; active: boolean; onHover: () => void; pin: PinProps }) => {
  const Icon = item.icon ? NAV_ICONS[item.icon] : null
  return (
    <div className="group relative" onMouseEnter={onHover}>
    <Link
      to={item.path}
      {...warmOnTouch(item.path)}
      className={`flex items-center gap-3 rounded-xl pl-3 pr-9 py-2.5 transition-[background-color,box-shadow] ${active ? 'bg-white shadow-[0_1px_3px_rgba(20,30,50,0.08)] dark:bg-white/[0.07] dark:shadow-none' : 'hover:bg-white hover:shadow-[0_1px_3px_rgba(20,30,50,0.08)] dark:hover:bg-white/[0.07] dark:hover:shadow-none'}`}
    >
      <span className={`flex items-center justify-center w-[calc(36px*var(--mm,1))] h-[calc(36px*var(--mm,1))] rounded-lg shrink-0 bg-surface-high ${active ? 'text-brand' : 'text-ink'}`}>
        {Icon && <Icon className="w-[calc(19px*var(--mm,1))] h-[calc(19px*var(--mm,1))]" />}
      </span>
      <span className="min-w-0">
        <span className={`block text-[length:calc(15.5px*var(--mm,1))] font-semibold leading-tight ${active ? 'text-brand' : 'text-ink-strong'}`}>
          {label}
        </span>
        <span className="block mt-0.5 text-[length:calc(13px*var(--mm,1))] text-ink-muted truncate">{desc}</span>
      </span>
    </Link>
    <PinButton {...pin} className="right-2" />
    </div>
  )
}

const DesktopMegaMenu = ({ visible, searchLeading }: { visible: (item: NavEntry) => boolean; searchLeading?: ReactNode }) => {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const { featuredItems, togglePin, pinOf } = useFeatured(visible)
  const q = norm(query)

  // 카탈로그 전체(주보·새가족 앨범 딥링크 포함)를 이름·설명으로 찾는다 — "주차"로 오시는길이 걸린다
  const results = q
    ? NAV_CATALOG.filter(visible).filter(item =>
      norm(t(item.labelKey)).includes(q) || norm(t(item.descKey)).includes(q))
    : []
  // 내 정보(/account)는 카탈로그 밖 — "닉네임"·"비밀번호"·"카카오"로 찾으면 맨 앞에 붙인다(로그인했을 때만).
  // 예전엔 프로필 → 사진 → '이름 바꾸기'를 거쳐야 그 화면이 있는 줄 알았다
  const accountHit = !!q && !!tokenStore.getAccess()
    && (matchesKeywords(ACCOUNT_KEYWORDS, query) || norm(t('accountTitle')).includes(q))
  const offset = accountHit ? 1 : 0
  const total = results.length + offset

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // 한글 조합 중 Enter 는 조합 확정용 — 이동으로 먹으면 마지막 글자가 빠진다
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' && total) {
      e.preventDefault()
      setCursor(c => (c + 1) % total)
    } else if (e.key === 'ArrowUp' && total) {
      e.preventDefault()
      setCursor(c => (c - 1 + total) % total)
    } else if (e.key === 'Enter' && q) {
      e.preventDefault()
      const at = Math.min(cursor, total - 1)
      if (accountHit && at === 0) { navigate('/account'); return }
      const hit = results[at - offset]
      if (hit) navigate(hit.path)
      else openCommandPalette(query.trim())
    } else if (e.key === 'Escape' && query) {
      setQuery('')
    }
  }

  return (
    <div className="px-5 pt-[calc(20px+8px*var(--mr,0))] pb-[calc(16px+8px*var(--mr,0))]">
      {/* 메뉴 찾기 — 20개 넘는 항목은 훑기보다 치는 게 빠르다. 메뉴에 없으면 ⌘K 팔레트로 이어준다.
          관리자는 왼쪽에 메뉴/관리 탭(searchLeading)이 붙는다 — 관리 탭도 같은 자리에 같은 줄이라 전환해도 안 흔들린다 */}
      <div className="flex items-center gap-3">
        {searchLeading}
        <label className="flex-1 min-w-0 flex items-center gap-2.5 rounded-xl px-3.5 h-[calc(46px*var(--mm,1))] bg-surface-high border border-transparent focus-within:border-brand transition-colors">
          <IconSearch className="w-[calc(19px*var(--mm,1))] h-[calc(19px*var(--mm,1))] text-ink-muted shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={e => { setQuery(e.target.value); setCursor(0) }}
            onKeyDown={onKeyDown}
            onFocus={preloadCommandPalette}
            placeholder={t('navMenuSearchPlaceholder')}
            aria-label={t('navMenuSearchPlaceholder')}
            className="flex-1 min-w-0 bg-transparent outline-none text-[length:calc(15.5px*var(--mm,1))] text-ink-strong placeholder:text-ink-muted"
          />
        </label>
      </div>

      {q ? (
        <div className="mt-3 min-h-[calc(220px*var(--mm,1))]">
          {total > 0 ? (
            <div className="grid grid-cols-3 gap-1">
              {accountHit && (
                <AccountSearchItem
                  label={t('accountTitle')}
                  desc={t('navAccountSearchDesc')}
                  active={cursor === 0}
                  onHover={() => setCursor(0)}
                />
              )}
              {results.map((item, i) => (
                <SearchResultItem
                  key={item.path}
                  item={item}
                  label={t(item.labelKey)}
                  desc={t(item.descKey)}
                  active={i + offset === cursor}
                  onHover={() => setCursor(i + offset)}
                  pin={pinOf(item.path)}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <p className="text-[length:calc(15px*var(--mm,1))] text-ink-muted">
                “{query.trim()}” — {t('navMenuNoResult')}
              </p>
              <button
                type="button"
                onClick={() => openCommandPalette(query.trim())}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[length:calc(14.5px*var(--mm,1))] font-semibold text-brand bg-[var(--brand-soft)] hover:bg-[var(--brand-soft-strong)] transition-colors"
              >
                <IconSearch className="w-4 h-4" />
                {t('navMenuSearchAll')}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-[calc(20px+6px*var(--mr,0))] grid grid-cols-[minmax(0,15.5rem)_minmax(0,1fr)] gap-x-7">
          {/* 자주 찾는 — 내가 고른 메뉴. 처음엔 예배·성경·일정(누구나 가장 먼저 찾는다) */}
          <div className="min-w-0">
            <h3 className="px-1 pb-2.5 text-[length:calc(14.5px*var(--mm,1))] font-bold text-brand">
              {t('navMenuFeatured')}
            </h3>
            {featuredItems.length > 0 ? (
              <div className="flex flex-col gap-[calc(8px+4px*var(--mr,0))]">
                {featuredItems.map(item => (
                  <FeaturedCard
                    key={item.path}
                    item={item}
                    label={t(item.labelKey)}
                    desc={t(item.descKey)}
                    compact={featuredItems.length > 3}
                    onUnpin={() => togglePin(item.path)}
                  />
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-border-light dark:border-border-dark px-4 py-5 text-[length:calc(13.5px*var(--mm,1))] leading-relaxed text-ink-muted break-keep">
                {t('navMenuPinEmpty')}
              </p>
            )}
            {/* 바꿀 수 있다는 걸 모르면 기본 3장만 보고 지나간다 — 카드 아래 한 줄로만 알린다 */}
            {featuredItems.length > 0 && (
              <p className="mt-2.5 px-1 flex items-center gap-1 text-[length:calc(12.5px*var(--mm,1))] text-ink-muted">
                <span className="text-[var(--amber-icon)]"><IconStar filled={false} /></span>
                {t('navMenuPinHint')}
              </p>
            )}
          </div>

          {/* 4칸 목록 — 제목은 진하게 + 밑줄로 칸이 한 묶음으로 읽히게 */}
          <nav className="grid grid-cols-4 gap-x-4 items-start">
            {DESKTOP_SECTIONS.map((section, si) => (
              <div key={section.titleKey} className="min-w-0">
                <h3 className="mx-3 mb-[calc(6px+6px*var(--mr,0))] pb-[calc(8px+2px*var(--mr,0))] border-b border-border-light dark:border-border-dark text-[length:calc((14.5px+1px*var(--mr,0))*var(--mm,1))] font-bold text-ink-strong">
                  {t(section.titleKey)}
                </h3>
                <div className="flex flex-col">
                  {section.items.filter(visible).map(item => (
                    <DesktopItem
                      key={item.path}
                      item={item}
                      label={t(item.labelKey)}
                      desc={t(item.descKey)}
                      // 맨 오른쪽 칸은 말풍선을 오른쪽 끝에 맞춘다 — 메뉴 밖으로 잘리지 않게
                      tipRight={si === DESKTOP_SECTIONS.length - 1}
                      pin={pinOf(item.path)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </nav>
        </div>
      )}
    </div>
  )
}

/* 카드 테두리를 걷어낸 런처 셀 — 아이콘이 위계를 만들고
   빈 자리는 상자가 아니라 여백으로 읽힌다.
   accent=true면 칩 배경·아이콘이 브랜드 블루로 바뀐다(신앙 액티비티).
   pin 을 넘기면 편집 중 — 링크 대신 버튼이 되어 탭 한 번에 자주 찾는 메뉴로 넣고 뺀다. */
const LauncherItem = ({
  item,
  label,
  accent = false,
  ink,
  pin,
}: {
  item: NavEntry
  label: string
  accent?: boolean
  /** 자주 찾는 줄 — 아이콘 칩을 잉크 방울로(몇 번째인지로 모양·잔점·떨어지는 순서를 달리한다) */
  ink?: number
  pin?: PinProps
}) => {
  const { t } = useLanguage()
  const Icon = item.icon ? NAV_ICONS[item.icon] : null
  const cell = `
    group relative flex flex-col items-center gap-1.5
    rounded-2xl px-1 py-2.5
    transition-colors duration-150
    ${ink !== undefined
      // 잉크 칩은 방울이 눌려 반응한다 — 칸 면(파랑 10%)은 다크 바탕에서 방울 뒤 회색 판으로 떠 보였다(2026-12-17)
      ? ''
      : 'hover:bg-[var(--brand-soft)] active:bg-[var(--brand-soft-strong)]'}
  `
  const body = (
    <>
      {ink !== undefined ? <InkChip index={ink}>{Icon && <Icon />}</InkChip> : (
      <span
        className={`
          flex items-center justify-center w-11 h-11 rounded-2xl shrink-0
          transition-colors duration-150
          ${accent
            ? 'bg-[var(--brand-soft)] text-brand group-hover:bg-[var(--brand-soft-strong)]'
            : 'bg-surface-high text-ink group-hover:text-brand'}
        `}
      >
        {Icon && <Icon />}
      </span>
      )}
      <span className="text-[11.5px] font-medium leading-tight text-center text-ink">
        {label}
      </span>
    </>
  )

  if (pin) {
    const disabled = !pin.pinned && pin.full
    return (
      <button
        type="button"
        onClick={pin.onToggle}
        disabled={disabled}
        aria-pressed={pin.pinned}
        aria-label={`${label} — ${t(pin.pinned ? 'navMenuPinRemove' : disabled ? 'navMenuPinFull' : 'navMenuPinAdd')}`}
        className={`${cell} disabled:opacity-40`}
      >
        {body}
        {/* 아이콘 칩 오른쪽 위 모서리 — 고른 건 노란 ★, 아닌 건 빈 ☆ */}
        <span className={`absolute top-1 right-[calc(50%-30px)] flex items-center justify-center w-[22px] h-[22px] rounded-full bg-background-light dark:bg-card-dark shadow-sm ${
          pin.pinned ? 'text-[var(--amber-icon)]' : 'text-ink-muted'
        }`}>
          <IconStar filled={pin.pinned} />
        </span>
      </button>
    )
  }

  return (
    <MenuTapLink to={item.path} {...warmOnTouch(item.path)} className={cell}>
      {body}
    </MenuTapLink>
  )
}

/* 자주 찾는 칩 = 잉크 방울(2026-12-17) — 뭉글한 가장자리·옅은 번짐·튄 잔점, 흰 아이콘.
   필터의 노이즈가 칩마다 같으므로 방울 면(blot)을 칸마다 돌려 모양을 달리하고, 잔점 자리도 칸마다 바꾼다.
   메뉴가 열릴 때 왼쪽부터 차례로 똑 떨어진다(ink-land). 필터 #menu-ink-chip-goo 는 MobileLauncher 에 한 번. */
const INK_CHIP_TURN = [0, 128, 236, 52, 172, 300]
const INK_CHIP_DOTS: [number, number, number][][] = [
  [[5, 40, -3], [3.5, -5, 34], [3, 44, 30]],
  [[4.5, -6, 2], [3.5, 42, 38], [3, 46, 10]],
  [[5, 38, 41], [3.5, -7, 8], [3, 18, -6]],
]
const InkChip = ({ index, children }: { index: number; children: ReactNode }) => (
  <span className="menu-ink-chip" style={{ ['--ink-i' as string]: index }}>
    <span className="menu-ink-chip__blot" style={{ transform: `rotate(${INK_CHIP_TURN[index % INK_CHIP_TURN.length]}deg)` }}>
      <i className="menu-ink-chip__body" />
    </span>
    {INK_CHIP_DOTS[index % INK_CHIP_DOTS.length].map(([d, x, y], j) => (
      <i key={j} className="menu-ink-chip__dot" style={{ width: d, height: d, left: x, top: y }} />
    ))}
    <span className="menu-ink-chip__icon">{children}</span>
  </span>
)

/* 모바일 런처 — 맨 위 "자주 찾는" 줄 + 기존 묶음. 터치엔 호버가 없어 ☆ 을 늘 띄우면 런처가 지저분해진다
   → 제목 옆 [편집]을 눌렀을 때만 모든 칸에 ☆ 이 붙고, 탭이 이동 대신 넣기/빼기가 된다 */
const MobileLauncher = ({ visible }: { visible: (item: NavEntry) => boolean }) => {
  const { t } = useLanguage()
  const { featuredItems, pinOf } = useFeatured(visible)
  const [editing, setEditing] = useState(false)
  const pinFor = (item: NavEntry) => (editing ? pinOf(item.path) : undefined)

  const activityItems = ACTIVITY_ITEMS.filter(visible)
  return (
    <nav className="p-3 space-y-5">
      {/* 자주 찾는 잉크 칩 필터 — 홈 '나누기' 잉크 버튼(#ink-btn-goo)과 같은 짜임 */}
      <svg width="0" height="0" className="ink-defs" aria-hidden>
        <filter id="menu-ink-chip-goo" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.4" result="b" />
          <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" result="goo" />
          <feTurbulence type="fractalNoise" baseFrequency="0.11" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="goo" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G" result="rough" />
          <feGaussianBlur in="rough" stdDeviation="3" result="halo" />
          <feComponentTransfer in="halo" result="bleed">
            <feFuncA type="linear" slope="0.38" />
          </feComponentTransfer>
          <feMerge>
            <feMergeNode in="bleed" />
            <feMergeNode in="rough" />
          </feMerge>
        </filter>
        {/* 다크 — 둘레 번짐(파랑 38%)이 검은 바탕 위에선 회색 원판처럼 떠 보여(2026-12-17) 번짐을 걷어낸다 */}
        <filter id="menu-ink-chip-goo-dark" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.4" result="b" />
          <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" result="goo" />
          <feTurbulence type="fractalNoise" baseFrequency="0.11" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="goo" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div>
        <div className="flex items-center justify-between pr-1">
          <h3 className="px-1.5 pb-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-brand">
            {t('navMenuFeatured')}
          </h3>
          <button
            type="button"
            onClick={() => setEditing(e => !e)}
            aria-pressed={editing}
            className={`-mt-1.5 rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
              editing ? 'bg-brand text-white' : 'text-ink-muted active:bg-surface-high'
            }`}
          >
            {t(editing ? 'navMenuEditDone' : 'navMenuEdit')}
          </button>
        </div>
        {editing && (
          <p className="px-1.5 pb-2 text-[12px] text-ink-muted break-keep">{t('navMenuPinHintMobile')}</p>
        )}
        {featuredItems.length > 0 ? (
          <div className="grid grid-cols-4 gap-0.5">
            {featuredItems.map((item, i) => (
              <LauncherItem key={item.path} item={item} label={t(item.labelKey)} ink={i} pin={pinFor(item)} />
            ))}
          </div>
        ) : (
          <p className="mx-1 rounded-2xl border border-dashed border-border-light dark:border-border-dark px-4 py-4 text-[12.5px] leading-relaxed text-ink-muted break-keep">
            {t('navMenuPinEmptyMobile')}
          </p>
        )}
      </div>

      {MENU_SECTIONS.map(section => (
        <div key={section.titleKey}>
          <SectionTitle>{t(section.titleKey)}</SectionTitle>
          <div className="grid grid-cols-4 gap-0.5">
            {section.items.map(item => (
              <LauncherItem key={item.path} item={item} label={t(item.labelKey)} pin={pinFor(item)} />
            ))}
          </div>
        </div>
      ))}

      {/* 신앙 액티비티 — 구조는 위와 동일하고 아이콘만 브랜드 블루로 강조한다.
          OS마다 다르게 그려지는 이모지 대신 직접 그린 아이콘을 쓴다. */}
      <div>
        <SectionTitle>{t('navGroupActivity')}</SectionTitle>
        <div className="grid grid-cols-4 gap-0.5">
          {activityItems.map(item => (
            <LauncherItem key={item.path} item={item} label={t(item.labelKey)} accent pin={pinFor(item)} />
          ))}
        </div>
      </div>
    </nav>
  )
}

// isDesktop: PC 그리드와 모바일 런처를 둘 다 그리고 CSS 로 한쪽만 숨기면 Link·아이콘이 두 벌씩
// 만들어진다 — 메뉴가 열리는 프레임에 청크 프리로드까지 같이 도는 시점이라 한쪽만 그린다.
const NavigationMenu = ({ isDesktop, searchLeading }: { isDesktop: boolean; searchLeading?: ReactNode }) => {
  // 누군가의 기도는 운영자가 연 뒤에만 메뉴에 보인다 (그 전엔 광고 전 기능)
  const { data: intercession } = useIntercessionSummary()
  const visible = (item: NavEntry) => item.path !== '/intercession' || !!intercession?.open

  if (isDesktop) return <DesktopMegaMenu visible={visible} searchLeading={searchLeading} />
  /* 모바일: 섹션 세로 스택 + 4열 아이콘 그리드 (런처) */
  return <MobileLauncher visible={visible} />
}

export default NavigationMenu
