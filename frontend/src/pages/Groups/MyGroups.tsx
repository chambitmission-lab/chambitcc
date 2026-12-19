// 내 그룹 리스트 페이지 — /groups
// 가사 카드(Spotify 가사 화면) + 성구 한 단어 커버: 방은 테마의 한 단어로 기억되고,
// 목록에서 가장 큰 글자는 식구들이 실제로 올린 기도다. 맨 위 카드는 최근 활동순 첫 방(펼친 방),
// 나머지 방은 작은 커버와 지금 줄 하나 — 누르면 맨 위로 펼친다. PC는 왼쪽 라이브러리 + 오른쪽 무대.
// 판 색은 방 고유 색(utils/roomColor), 라이트/다크 차이는 theme.css 의 --gl-* 토큰.
import './groupRoom.css'
import { useEffect, useRef, useState, type ComponentProps, type PointerEvent as ReactPointerEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '../../contexts/LanguageContext'
import {
  useMyGroups,
  useDiscoverGroups,
  useJoinOpenGroup,
  useRequestJoinGroup,
} from '../../hooks/useGroups'
import type * as GroupModals from '../../components/prayer/GroupModals'
import { lazyModal } from '../../utils/lazyModal'
import { useModalBackButton } from '../../hooks/useModalBackButton'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { isAuthenticated } from '../../utils/auth'
import type { PrayerGroup } from '../../types/prayer'
import { ChatsIcon, GroupGlyph, TicketIcon } from './GroupIcons'
import { toastFeedback } from '../../utils/toast'
import { queryClient } from '../../config/queryClient'
import { fetchGroup } from '../../api/group'
import { groupKeys } from '../../hooks/useGroups'
import { groupDetailLoader } from '../../utils/routePreload'
import { ensureFontFamily } from '../../utils/deferredFonts'
import { smoothScrollToElement } from '../../utils/scrollTo'
import { fill } from '../../utils/fill'
import { isGroupsChristmasSeason, loadGroupsXmas, useGroupsXmas } from '../../utils/groupsChristmas'
import {
  KeywordCover,
  PinGlyph,
  RoomCompactCard,
  RoomHeroCard,
  RoomStage,
} from './components/RoomLyricCards'
import { GROUP_SEARCH_MIN, matchGroup } from './utils/groupSearch'

// 만들기·초대 코드 모달은 누를 때만 필요하다 — 목록 청크에 묶여 있으면 QR(uqr)·사진 자르기까지 진입 경로에 실리고,
// 닫힌 채 마운트된 만들기 모달이 테마 목록(/situation/categories)을 요청해 내 방 목록과 줄을 섰다.
// 열렸을 때만 마운트하고, 청크는 화면이 그려진 뒤 유휴 시간에 받아 둔다(첫 탭에도 빈 프레임 없음).
const CreateGroupModal = lazyModal<ComponentProps<typeof GroupModals.CreateGroupModal>>(() =>
  import('../../components/prayer/GroupModals').then((m) => ({ default: m.CreateGroupModal })),
)
const JoinGroupModal = lazyModal<ComponentProps<typeof GroupModals.JoinGroupModal>>(() =>
  import('../../components/prayer/GroupModals').then((m) => ({ default: m.JoinGroupModal })),
)

// 성탄 장식(대림절 ~ 12/31, 시안 dev/groups-xmas?v=a3〔시안 화면은 2026-12-18 정리 — git 기록〕) — 그 기간에만 받는 지연 청크.
// 라우트 로더(routePreload '/groups')가 이 화면 청크와 나란히 받아 둔다. 여기선 다른 길로 들어온 경우만 챙긴다.
// 장식은 lazy·Suspense 없이 받아 둔 모듈(useGroupsXmas)로 바로 그린다 — 목록과 같은 커밋에 붙는다
if (isGroupsChristmasSeason()) void loadGroupsXmas()

// 커버의 한 단어(Black Han Sans)는 이 화면에서만 쓴다 — 모듈이 로드될 때 붙인다
void ensureFontFamily('blackHanSans')

const MyGroups = () => {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const loggedIn = isAuthenticated()
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const { data, isLoading } = useMyGroups()
  const groups: PrayerGroup[] = data?.data.items ?? []

  const [showCreate, setShowCreate] = useState(false)
  const [showJoin, setShowJoin] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  // 모바일 찾기는 헤더 돋보기로 연다 — 펼친 카드 위엔 철 장식(성탄 트리)이 서 있어 칸을 늘 깔아 둘 자리가 없다
  const [searchOpen, setSearchOpen] = useState(false)
  const heroRef = useRef<HTMLDivElement>(null)
  const [xmas] = useState(isGroupsChristmasSeason)
  const X = useGroupsXmas(xmas)

  useEffect(() => {
    if (!loggedIn) return
    const warm = () => void CreateGroupModal.preload()
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, { timeout: 3000 })
      return () => window.cancelIdleCallback(id)
    }
    const timer = window.setTimeout(warm, 1200)
    return () => window.clearTimeout(timer)
  }, [loggedIn])

  // 로그인 안 됨 — 합의 톤으로
  if (!loggedIn) {
    return (
      <div className="min-h-screen bg-[var(--app-canvas)] text-gray-900 dark:text-gray-100 page-stage">
        <div className="max-w-md mx-auto bg-[var(--app-canvas)] min-h-screen flex flex-col items-center justify-center px-6 py-12 lg:max-w-2xl lg:mt-3 lg:mb-12 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl lg:overflow-hidden lg:min-h-[60vh]">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-[var(--brand-soft-strong)] mb-5">
            <GroupGlyph emoji="👥" size={36} className="text-brand" />
          </div>
          <h2 className="text-ink-strong text-[18px] font-bold tracking-[-0.015em] mb-1.5">
            {t('groupsLoginTitle')}
          </h2>
          <p className="text-gray-500 dark:text-white/55 text-[13px] text-center leading-[1.6] mb-6">
            {t('loginRequired')}
          </p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="inline-flex items-center gap-1.5 px-6 h-11 rounded-full bg-brand text-white text-[13.5px] font-bold shadow-[0_8px_24px_-8px_var(--brand-glow)] hover:shadow-[0_10px_28px_-6px_var(--brand-glow)] transition-all"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
              <polyline points="10 17 15 12 10 7" />
              <line x1="15" y1="12" x2="3" y2="12" />
            </svg>
            {t('login')}
          </button>
        </div>
      </div>
    )
  }

  const noGroups = !isLoading && groups.length === 0
  const selected = groups.find((g) => g.id === selectedId) ?? groups[0] ?? null
  const others = selected ? groups.filter((g) => g.id !== selected.id) : []
  // 찾기 — 방이 여러 개일 때만 칸을 보이고, 받아 둔 목록 안에서 바로 거른다
  const searchable = groups.length >= GROUP_SEARCH_MIN
  const searching = searchable && query.trim() !== ''
  const closeSearch = () => {
    setSearchOpen(false)
    setQuery('')
  }
  const found = searching ? groups.filter((g) => matchGroup(g, query)) : groups
  const prayedToday = groups.reduce((sum, g) => sum + (g.checkins_today ?? 0), 0)
  const hasSignals = groups.some((g) => g.checkins_today != null)

  // compact 카드 → 맨 위로 펼치고 그 자리로 부드럽게 올린다 (모바일은 scrollIntoView smooth 가 무시됨)
  const expand = (id: number) => {
    setSelectedId(id)
    closeSearch()
    requestAnimationFrame(() => smoothScrollToElement(heroRef.current, { offset: 76 }))
  }

  const summary = isLoading
    ? t('groupsLoading')
    : groups.length === 0
      ? t('groupsNoneYet')
      : hasSignals && prayedToday > 0
        ? fill(t('groupsTodaySummary'), { count: groups.length, prayed: prayedToday })
        : fill(t(groups.length === 1 ? 'groupsCountSummaryOne' : 'groupsCountSummary'), { count: groups.length })

  const addButton = (
    <button
      type="button"
      onClick={() => setShowAdd(true)}
      className="gl-add"
      aria-label={t('groupsAddAria')}
    >
      {/* 잉크 알약 — 먹색 바탕의 가장자리만 번지게(2026-12-19 시안 B). 필터 #gl-add-bleed 는 페이지 맨 위에 한 번 */}
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
        <path d="M12 5.5v13M5.5 12h13" />
      </svg>
      <span>{t('groupsAddLabel')}</span>
    </button>
  )

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] text-gray-900 dark:text-gray-100 page-stage">
      <div className="max-w-md mx-auto min-h-screen pb-24 lg:max-w-[1240px] lg:px-5 lg:pt-3 lg:pb-12">
        {/* 잉크 번짐 필터 — 헤더 '+ 새 방'(.gl-add)·PC 라이브러리 '새 기도 N'(.gl-lib-new) 이 함께 쓴다 */}
        <svg className="gl-add-defs" aria-hidden="true">
          <filter id="gl-add-bleed" x="-30%" y="-30%" width="160%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" seed="3" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
        {/* 헤더 — + 하나로 만들기·참여를 모두 연다 */}
        <header className={`px-4 pb-3 flex items-center justify-between gap-3 lg:px-1 ${xmas ? 'relative pt-16 lg:pt-[62px]' : 'pt-5 lg:pt-2'}`}>
          {X && <X.GroupsXmasHeader />}
          {searchOpen && !isDesktop ? (
            <>
              <div className="min-w-0 flex-1">
                <GroupSearch value={query} onChange={setQuery} onEscape={closeSearch} autoFocus />
              </div>
              <button type="button" onClick={closeSearch} className="shrink-0 h-10 px-1 text-[14px] font-bold text-gray-500 dark:text-white/60">
                {t('groupsSearchClose')}
              </button>
            </>
          ) : (
            <>
              <div className="min-w-0">
                <h1 className="text-ink-strong text-[24px] lg:text-[28px] font-extrabold leading-tight tracking-[-0.035em]">
                  {t('myGroups')}
                </h1>
                <p className="text-gray-500 dark:text-white/55 text-[12.5px] mt-1">{summary}</p>
              </div>
              <div className="flex items-center gap-2">
                {searchable && !isDesktop && (
                  <button
                    type="button"
                    onClick={() => setSearchOpen(true)}
                    className="shrink-0 w-10 h-10 rounded-full bg-[var(--surface-container)] border border-black/[0.06] dark:border-white/[0.08] text-ink-strong flex items-center justify-center active:scale-95 transition-all"
                    aria-label={t('groupsSearchOpen')}
                  >
                    <SearchGlyph size={18} />
                  </button>
                )}
                {addButton}
              </div>
            </>
          )}
        </header>

        {isLoading ? (
          <SkeletonRows />
        ) : noGroups ? (
          // 그룹이 없는 새가족 — 둘러보기가 첫 화면 (초대 없이도 공동체를 찾는다)
          <div className="px-4 lg:px-1 space-y-4">
            <DiscoverShelf promoted />
            <EmptyState onCreate={() => setShowCreate(true)} onJoin={() => setShowJoin(true)} />
          </div>
        ) : isDesktop && selected ? (
          // PC — 왼쪽 라이브러리(방 목록 + 둘러보기) / 오른쪽 무대(고른 방)
          <div className="grid grid-cols-[300px_minmax(0,1fr)] gap-5 items-start">
            {/* sticky 는 바깥 틀이 맡는다 — 성탄 눈·눈사람이 스크롤 판(overflow) 밖으로 나와도 잘리지 않게 */}
            <div className="sticky top-[4.5rem]">
              {X && <X.GroupsXmasLibrary />}
              <aside className="gl-lib max-h-[calc((100dvh-5.5rem)/var(--az,1))] overflow-y-auto scrollbar-hide rounded-3xl bg-[var(--surface-container)] border border-black/[0.05] dark:border-white/[0.07] p-2.5">
                <p className="px-2 pt-1.5 pb-2 text-[12px] font-bold text-gray-400 dark:text-white/40 tracking-[0.06em]">
                  {fill(t('groupsLibraryTitle'), { count: groups.length })}
                </p>
                {searchable && <GroupSearch value={query} onChange={setQuery} />}
                {searching && found.length === 0 && <NoMatch query={query} />}
                {found.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    className="gl-lib-item"
                    aria-pressed={g.id === selected.id}
                    onClick={() => setSelectedId(g.id)}
                    {...warmProps(g.id)}
                  >
                    <KeywordCover group={g} size={48} radius={8} />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[14px] font-bold truncate ${g.id === selected.id ? 'text-brand' : 'text-ink-strong'}`}>
                        {g.is_pinned && (
                          <span className="gl-lib-pin" title={t('roomPinned')}>
                            <PinGlyph size={12} filled />
                          </span>
                        )}
                        {g.name}
                      </span>
                      <span className="block text-[11.5px] text-gray-500 dark:text-white/50 truncate">
                        {(g.new_prayers_week ?? 0) > 0 && (
                          <span className="gl-lib-new">{fill(t('roomNewPrayers'), { count: g.new_prayers_week ?? 0 })}</span>
                        )}
                        {g.recent_prayers?.[0]?.text ?? g.description ?? fill(t('roomMemberCount'), { count: g.member_count })}
                      </span>
                    </span>
                  </button>
                ))}
                {!searching && <DiscoverRows />}
              </aside>
            </div>
            <div className="relative isolate" onPointerEnter={() => warmGroupDetail(selected.id)}>
              {X && <X.GroupsXmasStageOuter />}
              <RoomStage
                group={selected}
                backdrop={X ? <X.GroupsXmasCardBack amount={0.9} /> : undefined}
                playHat={X ? <X.HeadHat size={56} /> : undefined}
                coverDecor={X ? <X.GroupsXmasCoverSnow /> : undefined}
              />
            </div>
          </div>
        ) : selected ? (
          // 모바일 — 펼친 방 하나 + 나머지 compact + 둘러보기 선반
          <div className="px-3.5 space-y-3">
            {searching ? (
              // 찾는 중 — 펼친 방 없이 맞는 방만 작은 카드로. 누르면 찾기를 닫고 그 방을 맨 위로 펼친다
              found.length === 0 ? (
                <NoMatch query={query} />
              ) : (
                found.map((g) => (
                  <RoomCompactCard key={g.id} group={g} onExpand={() => expand(g.id)} onWarm={warmOnPointer(g.id)} />
                ))
              )
            ) : (
            <>
            <div ref={heroRef} className="scroll-mt-20 relative isolate">
              {X && <X.GroupsXmasStageOuter mobile snowman={others.length === 0} />}
              <RoomHeroCard
                key={selected.id}
                group={selected}
                onWarm={warmOnPointer(selected.id)}
                backdrop={X ? <X.GroupsXmasCardBack amount={0.7} /> : undefined}
                playHat={X ? <X.HeadHat size={46} /> : undefined}
                coverDecor={X ? <X.GroupsXmasCoverSnow mobile /> : undefined}
              />
            </div>
            {others.map((g, i) =>
              xmas ? (
                <div key={g.id} className="relative isolate">
                  {X && <X.GroupsXmasCompactOuter seed={g.id} snowman={i === 0} />}
                  <RoomCompactCard group={g} onExpand={() => expand(g.id)} onWarm={warmOnPointer(g.id)} />
                </div>
              ) : (
                <RoomCompactCard key={g.id} group={g} onExpand={() => expand(g.id)} onWarm={warmOnPointer(g.id)} />
              ),
            )}
            <div className="pt-3">
              <DiscoverShelf />
            </div>
            </>
            )}
          </div>
        ) : null}
      </div>

      {/* + 버튼 선택 시트 — 만들기 / 초대코드 참여 */}
      {showAdd && (
        <AddChooserSheet
          onClose={() => setShowAdd(false)}
          onCreate={() => {
            setShowAdd(false)
            setShowCreate(true)
          }}
          onJoin={() => {
            setShowAdd(false)
            setShowJoin(true)
          }}
        />
      )}

      {showCreate && <CreateGroupModal isOpen onClose={() => setShowCreate(false)} />}
      {showJoin && <JoinGroupModal isOpen onClose={() => setShowJoin(false)} />}
    </div>
  )
}

// ── 내 방 찾기 ────────────────────────────────────────
// 방이 GROUP_SEARCH_MIN 개 이상일 때만 나온다 — PC는 방 목록 위에 늘, 모바일은 헤더 돋보기로 열면 제목 줄 자리에.
// Esc 로 지운다(모바일은 닫기까지).
const SearchGlyph = ({ size = 17 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <line x1="16.5" y1="16.5" x2="21" y2="21" />
  </svg>
)

const GroupSearch = ({
  value,
  onChange,
  onEscape,
  autoFocus,
}: {
  value: string
  onChange: (v: string) => void
  onEscape?: () => void
  autoFocus?: boolean
}) => {
  const { t } = useLanguage()
  return (
    <label className="gl-search">
      {/* 포커스 테두리 — 붓으로 한 번, 옅게 한 번 더 그은 잉크 선(가장자리 떨림은 feDisplacementMap) */}
      <svg className="gl-search-ink" aria-hidden="true">
        <defs>
          <filter id="gl-search-ink-a" x="-4%" y="-30%" width="108%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035 0.11" numOctaves="2" seed="7" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id="gl-search-ink-b" x="-4%" y="-30%" width="108%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.05 0.16" numOctaves="2" seed="13" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="4.2" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
        <rect className="gl-search-ink-main" x="0" y="0" width="100%" height="100%" rx="14" filter="url(#gl-search-ink-a)" />
        <rect className="gl-search-ink-echo" x="0" y="0" width="100%" height="100%" rx="14" filter="url(#gl-search-ink-b)" />
      </svg>
      <SearchGlyph />
      <input
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') (onEscape ?? (() => onChange('')))()
        }}
        placeholder={t('groupsSearchPlaceholder')}
        aria-label={t('groupsSearchPlaceholder')}
        enterKeyHint="search"
      />
      {value && (
        <button type="button" className="gl-search-clear" onClick={() => onChange('')} aria-label={t('groupsSearchClear')}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
            <line x1="6" y1="6" x2="18" y2="18" />
            <line x1="18" y1="6" x2="6" y2="18" />
          </svg>
        </button>
      )}
    </label>
  )
}

const NoMatch = ({ query }: { query: string }) => {
  const { t } = useLanguage()
  return (
    <p className="px-2 py-8 text-center text-[14px] text-gray-500 dark:text-white/55">
      {fill(t('groupsSearchEmpty'), { query: query.trim() })}
    </p>
  )
}

// ── + 선택 시트 ────────────────────────────────────────
const AddChooserSheet = ({
  onClose,
  onCreate,
  onJoin,
}: {
  onClose: () => void
  onCreate: () => void
  onJoin: () => void
}) => {
  const { t } = useLanguage()
  useModalBackButton(onClose)
  return (
    <div className="gs-backdrop" onClick={onClose}>
      <div
        className="gr-room gs-sheet gs-chooser"
        role="dialog"
        aria-modal="true"
        aria-label={t('groupsAddTitle')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="gs-pad !pt-7">
          {/* 큰 문장 하나 + 큰 글자 선택지 둘 — 만들기는 검은 막대, 들어가기는 잉크 선 줄 */}
          <h2 className="gr-head gs-head">
            <span className="gr-line">{t('groupsAddTitle')}</span>
          </h2>
          <button type="button" onClick={onCreate} className="gs-pick is-main">
            <span className="min-w-0">
              <span className="gs-pick-label">{t('groupsAddCreate')}</span>
              <span className="gs-pick-desc">{t('groupsAddCreateDesc')}</span>
            </span>
            <span className="gr-cta-arrow" aria-hidden="true">
              +
            </span>
          </button>
          <button type="button" onClick={onJoin} className="gs-pick">
            <span className="min-w-0">
              <span className="gs-pick-label">{t('groupsAddJoin')}</span>
              <span className="gs-pick-desc">{t('groupsAddJoinDesc')}</span>
            </span>
            <span className="gs-pick-icon" aria-hidden="true">
              <TicketIcon size={22} />
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}

// 카드 터치·호버 순간 상세 청크와 방 정보를 미리 받는다 — 탭 뒤 스피너·빈 스켈레톤 구간을 없앤다
// (staleTime 은 useGroup 과 같은 1분 — 막 받은 데이터면 다시 요청하지 않는다)
const warmGroupDetail = (groupId: number) => {
  void groupDetailLoader()
  void queryClient.prefetchQuery({
    queryKey: groupKeys.detail(groupId),
    queryFn: () => fetchGroup(groupId),
    staleTime: 1000 * 60,
  })
}

// 마우스 호버는 150ms 머문 뒤에만 받는다 — 목록을 훑고 지나갈 때 방마다 요청이 나가지 않게.
// 백엔드가 요청을 직렬로 처리해, 훑는 동안 쏟아진 prefetch 뒤로 정작 누른 방의 응답이 밀렸다.
// 터치(pointerType!=='mouse')·pointerdown 은 곧 진입이므로 바로 받는다.
const WARM_DWELL_MS = 150
let warmTimer: number | undefined
const cancelWarm = () => window.clearTimeout(warmTimer)
const warmOnPointer = (groupId: number) => (e: ReactPointerEvent<HTMLElement>) => {
  if (e.type === 'pointerdown' || e.pointerType !== 'mouse') {
    cancelWarm()
    warmGroupDetail(groupId)
    return
  }
  if (e.type === 'pointerenter') {
    cancelWarm()
    warmTimer = window.setTimeout(() => warmGroupDetail(groupId), WARM_DWELL_MS)
  } else if (e.type === 'pointerleave') {
    cancelWarm()
  }
}
const warmProps = (groupId: number) => {
  const h = warmOnPointer(groupId)
  return { onPointerEnter: h, onPointerLeave: h, onPointerDown: h }
}

// ── 둘러보기(디렉터리) ─────────────────────────────────
// 공개·승인제 그룹 중 내가 아직 안 들어간 방 — 새가족도 초대 없이 공동체를 찾는다.
type JoinState = 'requested' | 'pending' | 'open' | 'request'

const useDiscoverJoin = () => {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const query = useDiscoverGroups()
  const joinOpen = useJoinOpenGroup(toastFeedback({ success: t('groupsJoinedToast'), error: t('groupsJoinFailedToast') }))
  const requestJoin = useRequestJoinGroup(toastFeedback({ success: t('groupsRequestedToast'), error: t('groupsRequestFailedToast') }))
  const [pendingId, setPendingId] = useState<number | null>(null)

  const join = async (g: PrayerGroup) => {
    setPendingId(g.id)
    try {
      if (g.visibility === 'public') {
        await joinOpen.mutateAsync(g.id)
        navigate(`/groups/${g.id}`)
      } else {
        await requestJoin.mutateAsync({ groupId: g.id })
      }
    } catch {
      /* 토스트는 훅에서 처리 */
    } finally {
      setPendingId(null)
    }
  }
  const state = (g: PrayerGroup): JoinState =>
    g.my_join_request_status === 'pending'
      ? 'requested'
      : pendingId === g.id
        ? 'pending'
        : g.visibility === 'public'
          ? 'open'
          : 'request'
  // short: PC 라이브러리의 좁은 행용 한 단어 라벨
  const label = (g: PrayerGroup, short = false) => {
    switch (state(g)) {
      case 'requested':
        return t('groupsJoinRequested')
      case 'pending':
        return '…'
      case 'open':
        return t(short ? 'groupsJoinOpenShort' : 'groupsJoinOpen')
      case 'request':
        return t(short ? 'groupsJoinRequestShort' : 'groupsJoinRequest')
    }
  }
  const visibility = (g: PrayerGroup) =>
    `${fill(t('roomMemberCount'), { count: g.member_count })} · ${t(g.visibility === 'public' ? 'groupsVisibilityPublic' : 'groupsVisibilityApproval')}`
  const disabled = (g: PrayerGroup) => g.my_join_request_status === 'pending' || pendingId === g.id
  return { groups: query.data?.data.items ?? [], isLoading: query.isLoading, join, label, visibility, disabled }
}

const joinBtnClass = (requested: boolean) =>
  [
    'h-8 rounded-full text-[12px] font-bold transition-all disabled:opacity-60',
    requested
      ? 'bg-gray-100 dark:bg-white/[0.06] text-gray-400 dark:text-white/40'
      : 'bg-brand text-white shadow-[0_6px_18px_-8px_var(--brand-glow)]',
  ].join(' ')

// 모바일(그리고 방이 없을 때 PC) — 한 단어 커버 선반
const DiscoverShelf = ({ promoted }: { promoted?: boolean }) => {
  const { t } = useLanguage()
  const d = useDiscoverJoin()
  if (!d.isLoading && d.groups.length === 0) return null
  return (
    <section>
      <div className="flex items-baseline justify-between mb-2.5 px-1">
        <h2 className="text-[17px] font-extrabold text-ink-strong tracking-[-0.035em]">{t('groupsDiscoverTitle')}</h2>
        <span className="text-[11.5px] text-gray-400 dark:text-white/40">
          {t(promoted ? 'groupsDiscoverHintPromoted' : 'groupsDiscoverHint')}
        </span>
      </div>
      {d.isLoading ? (
        <div className="flex gap-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="w-[132px] h-[132px] rounded-xl bg-gray-200/70 dark:bg-white/[0.05] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="gl-shelf">
          {d.groups.map((g) => (
            <article key={g.id} className="gl-shelf-item">
              <KeywordCover group={g} size={132} radius={12} solo />
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-ink-strong truncate">{g.name}</p>
                <p className="text-[11px] text-gray-500 dark:text-white/50">{d.visibility(g)}</p>
              </div>
              <button
                type="button"
                disabled={d.disabled(g)}
                onClick={() => d.join(g)}
                className={joinBtnClass(g.my_join_request_status === 'pending')}
              >
                {d.label(g)}
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

// PC 라이브러리 아래 — 작은 행
const DiscoverRows = () => {
  const { t } = useLanguage()
  const d = useDiscoverJoin()
  if (d.isLoading || d.groups.length === 0) return null
  return (
    <>
      <p className="px-2 pt-4 pb-1.5 text-[12px] font-bold text-gray-400 dark:text-white/40 tracking-[0.06em]">
        {fill(t('groupsDiscoverCount'), { count: d.groups.length })}
      </p>
      {d.groups.map((g) => (
        <div key={g.id} className="flex items-center gap-2.5 px-2 py-1.5">
          <KeywordCover group={g} size={40} radius={7} solo />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-ink-strong truncate">{g.name}</p>
            <p className="text-[11px] text-gray-500 dark:text-white/50">{d.visibility(g)}</p>
          </div>
          <button
            type="button"
            disabled={d.disabled(g)}
            onClick={() => d.join(g)}
            className={`${joinBtnClass(g.my_join_request_status === 'pending')} px-3 !h-7 text-[11px]`}
          >
            {d.label(g, true)}
          </button>
        </div>
      ))}
    </>
  )
}

// ── Skeleton ───────────────────────────────────────────
// 실제 카드와 같은 자리·모양 — 모바일은 펼친 카드 하나 + compact 둘, PC는 라이브러리 + 무대
const SkeletonRows = () => (
  <>
    <div className="px-3.5 space-y-3 lg:hidden">
      <div className="h-[330px] rounded-[22px] bg-gray-200/70 dark:bg-white/[0.05] animate-pulse" />
      <div className="h-[128px] rounded-[22px] bg-gray-200/70 dark:bg-white/[0.05] animate-pulse" />
      <div className="h-[128px] rounded-[22px] bg-gray-200/70 dark:bg-white/[0.05] animate-pulse" />
    </div>
    <div className="hidden lg:grid grid-cols-[300px_minmax(0,1fr)] gap-5">
      <div className="h-[420px] rounded-3xl bg-gray-200/70 dark:bg-white/[0.05] animate-pulse" />
      <div className="h-[560px] rounded-[26px] bg-gray-200/70 dark:bg-white/[0.05] animate-pulse" />
    </div>
  </>
)

// ── Empty ──────────────────────────────────────────────
// 둘러보기 커버와 같은 문법의 넓은 커버 한 장 — 브랜드 판 + 말풍선 + 큰 한 단어("나눔").
// 만들기·초대 코드를 바로 나눠서 + 선택 시트를 한 번 덜 거친다. 색은 myGroupsList.css 의 .gl-empty
const EmptyState = ({ onCreate, onJoin }: { onCreate: () => void; onJoin: () => void }) => {
  const { t } = useLanguage()
  return (
    <section className="gl-empty" aria-label={t('groupsNoneYet')}>
      <div className="gl-empty-art" aria-hidden>
        <ChatsIcon size={30} className="gl-empty-icon" />
        <span className="gl-empty-kw">{t('groupsEmptyKeyword')}</span>
      </div>
      <div className="gl-empty-side">
        <h2 className="gl-empty-title">{t('groupsNoneYet')}</h2>
        <p className="gl-empty-desc">
          {t('groupsEmptyLine1')}
          <br />
          {t('groupsEmptyLine2')}
        </p>
        <div className="gl-empty-btns">
          <button type="button" onClick={onCreate} className="gl-empty-btn is-solid">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            {t('groupsEmptyCreate')}
          </button>
          <button type="button" onClick={onJoin} className="gl-empty-btn">
            <TicketIcon size={17} />
            {t('groupsEmptyJoin')}
          </button>
        </div>
      </div>
    </section>
  )
}

export default MyGroups
