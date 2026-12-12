import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLanguage } from '../../../../contexts/LanguageContext'
import type { Translation } from '../../../../locales'
import { useNewsList } from '../../../../hooks/useNews'
import { useNoticeArchive } from '../../../../hooks/useNotifications'
import { useBulletins } from '../../../../hooks/useBulletins'
import { useNewFamilyPosts } from '../../../../hooks/useNewFamily'
import { useEventAlbumPosts } from '../../../../hooks/useEventAlbum'
import { coverThumb } from '../../../../types/eventAlbum'
import { useOffering } from '../../../../hooks/useOffering'
import { accountText } from '../../../../types/offering'
import { useCouncil } from '../../../../hooks/useCouncil'
import { COUNCIL_KIND_LABEL, councilShortTitle } from '../../../../types/council'
import { tokenStore } from '../../../../utils/tokenStore'
import { formatDotDate, relativeDayLabel } from '../../../../utils/dateUtils'
import { preloadRoute } from '../../../../utils/routePreload'
import { copyToClipboard } from '../../../../utils/clipboard'
import { isUnseen, newsSeen } from './newsSeen'
import { freshDow, getNewsWeek, type NewsWeek } from './newsWeek'
import './NewsMegaPanel.css'
import {
  AlbumIcon,
  BulletinIcon,
  CheckIcon,
  CopyIcon,
  CouncilIcon,
  MegaphoneIcon,
  NoticeBoardIcon,
  OfferingBoxIcon,
  PinIcon,
  SproutIcon,
} from '../../../../pages/News/components/NewsIcons'

// 헤더 "소식" 메가 패널 — 왼쪽은 /news 의 7개 탭, 오른쪽은 호버한 탭의 실제 최신 글 미리보기.
// 소식이 단독 링크였을 땐 공지·주보·새가족·행사·헌금 탭이 있다는 걸 눌러봐야 알았다.
// 미리보기는 활성 탭 하나만 마운트한다. 훅·쿼리 키를 /news 섹션과 그대로 공유해
// 여기서 본 글은 소식 화면에서 다시 받지 않는다.
//
// 2026-12-11 "이번 주 새 소식"(C1-2): 미리보기 머리에 주일~토 달력 띠를 두고, 최근 사흘(오늘 포함, newsWeek FRESH_DAYS)에
// 올라온 글이 있는 날짜 모서리에 건수 배지를 단다. 왼쪽 탭 아이콘 모서리에도 같은 배지.
// 왼쪽 배지는 탭마다 목록이 있어야 셀 수 있다(FreshProbe).
// 2026-12-11 속도 개선: 예전엔 350ms 머문 뒤 탭 하나가 끝나야 다음 탭을 불러 배지가 몇 초에 걸쳐 하나씩 떴다.
//  - 한 번 센 건수는 모듈에 기억해(freshMemo) 다시 열면 요청·대기 없이 바로 그린다.
//  - 남은 탭은 짧게 머문 뒤 한꺼번에 센다 — 동시 요청 수는 전역 세마포어(requestPriority, 3개)가 조절하므로
//    여기서 따로 줄을 세우면 왕복 시간만 탭 수만큼 쌓인다. 이때 받은 목록이 캐시에 남아 탭을 옮겨도 스켈레톤이 없다.
// 2026-12-12 왼쪽 배지는 "읽으면 사라진다": 소식 화면에서 그 탭을 본 뒤에 올라온 새 글만 센다(newsSeen, 기기별).
//    달력 띠와 "새 글 N건" 줄은 이번 주에 올라온 사실이라 읽어도 그대로다.
//  - 처음 펼칠 탭의 목록은 헤더 메뉴에 마우스가 들어온 순간 미리 받는다(DesktopNav prewarmNewsMega).

type TabKey = 'news' | 'notice' | 'bulletin' | 'new-family' | 'event-album' | 'council' | 'offering'

const TABS: {
  key: TabKey
  path: string
  Icon: (props: React.SVGProps<SVGSVGElement>) => React.ReactElement
  labelKey: keyof Translation
  descKey: keyof Translation
}[] = [
  { key: 'news', path: '/news', Icon: MegaphoneIcon, labelKey: 'newsTabNews', descKey: 'navNewsMenuDescNews' },
  { key: 'notice', path: '/news?tab=notice', Icon: NoticeBoardIcon, labelKey: 'newsTabNotice', descKey: 'navNewsMenuDescNotice' },
  { key: 'bulletin', path: '/news?tab=bulletin', Icon: BulletinIcon, labelKey: 'newsTabBulletin', descKey: 'navNewsMenuDescBulletin' },
  { key: 'new-family', path: '/news?tab=new-family', Icon: SproutIcon, labelKey: 'newsTabNewFamily', descKey: 'navNewsMenuDescNewFamily' },
  { key: 'event-album', path: '/news?tab=event-album', Icon: AlbumIcon, labelKey: 'newsTabEventAlbum', descKey: 'navNewsMenuDescEventAlbum' },
  { key: 'council', path: '/news?tab=council', Icon: CouncilIcon, labelKey: 'newsTabCouncil', descKey: 'navNewsMenuDescCouncil' },
  { key: 'offering', path: '/news?tab=offering', Icon: OfferingBoxIcon, labelKey: 'newsTabOffering', descKey: 'navNewsMenuDescOffering' },
]

/** 소식 화면이면 그 탭을 처음 펼친다 — 밖에선 매주 새로 올라오는 주보부터(소식 게시판은 비어 있을 때가 많다) */
const tabFromLocation = (pathname: string, search: string): TabKey => {
  if (pathname !== '/news') return 'bulletin'
  const tab = new URLSearchParams(search).get('tab')
  return TABS.find((x) => x.key === tab)?.key ?? 'news'
}

type FeedKey = Exclude<TabKey, 'offering'>

/** 탭 목록 + 글마다 이번 주 요일(없으면 null) — 미리보기와 왼쪽 배지 세기가 같은 훅을 쓴다 */
interface Feed<T> {
  status: 'loading' | 'error' | 'login' | 'ok'
  items: T[]
  dows: (number | null)[]
  /** 왼쪽 배지 수 — 새 글 가운데 이 탭을 마지막으로 본 뒤에 올라온 것 */
  badge: number
}

type Dates<T> = (item: T) => (string | null | undefined)[]

/** dates: 달력 띠에 찍을 날짜 후보 · posted: 올린 시각 후보(읽음 판정) */
const toFeed = <T,>(items: T[], isLoading: boolean, isError: boolean, week: NewsWeek, seenAt: number | null, dates: Dates<T>, posted: Dates<T>): Feed<T> => {
  const dows = items.map((it) => freshDow(week, ...dates(it)))
  return {
    status: isLoading ? 'loading' : isError ? 'error' : 'ok',
    items,
    dows,
    badge: items.filter((it, i) => dows[i] !== null && isUnseen(seenAt, ...posted(it))).length,
  }
}

const LOGIN_FEED: Feed<never> = { status: 'login', items: [], dows: [], badge: 0 }

const useWeek = () => useMemo(() => getNewsWeek(), [])
/** 패널은 호버마다 새로 마운트된다 — 펼칠 때 한 번만 읽는다 */
const useSeenAt = (tab: FeedKey) => useMemo(() => newsSeen.get(tab), [tab])

const useNewsFeed = () => {
  const week = useWeek()
  const seenAt = useSeenAt('news')
  const { items, isLoading, isError } = useNewsList()
  return toFeed(items, isLoading, isError, week, seenAt, (n) => [n.published_at, n.created_at], (n) => [n.published_at, n.created_at])
}

const useNoticeFeed = () => {
  const week = useWeek()
  const seenAt = useSeenAt('notice')
  const { data, isLoading, isError } = useNoticeArchive()
  const items = useMemo(() => data?.pages.flatMap((p) => p.notifications) ?? [], [data])
  return toFeed(items, isLoading, isError, week, seenAt, (n) => [n.created_at], (n) => [n.created_at])
}

const useBulletinFeed = () => {
  const week = useWeek()
  const seenAt = useSeenAt('bulletin')
  const { data: list = [], isLoading, isError } = useBulletins()
  // 주일 당일엔 주일 칸에, 미리 올린 다음 주일 주보는 올린 날에 찍힌다
  return toFeed(list, isLoading, isError, week, seenAt, (b) => [b.bulletin_date, b.created_at], (b) => [b.created_at])
}

const useNewFamilyFeed = () => {
  const week = useWeek()
  const seenAt = useSeenAt('new-family')
  const isLoggedIn = !!tokenStore.getAccess()
  const { posts, isLoading, isError } = useNewFamilyPosts(10, isLoggedIn)
  if (!isLoggedIn) return LOGIN_FEED
  return toFeed(posts, isLoading, isError, week, seenAt, (p) => [p.registered_at, p.created_at], (p) => [p.created_at])
}

const useEventAlbumFeed = () => {
  const week = useWeek()
  const seenAt = useSeenAt('event-album')
  const isLoggedIn = !!tokenStore.getAccess()
  // 필터 없는 목록 — EventAlbumSection 기본 상태와 같은 쿼리 키
  const { posts, isLoading, isError } = useEventAlbumPosts({}, 10, isLoggedIn)
  if (!isLoggedIn) return LOGIN_FEED
  return toFeed(posts, isLoading, isError, week, seenAt, (p) => [p.created_at, p.event_date], (p) => [p.created_at])
}

const useCouncilFeed = () => {
  const week = useWeek()
  const seenAt = useSeenAt('council')
  const { data = [], isLoading, isError } = useCouncil()
  return toFeed(data, isLoading, isError, week, seenAt, (m) => [m.created_at, m.meeting_date], (m) => [m.created_at])
}

const FEEDS: Record<FeedKey, () => Feed<unknown>> = {
  news: useNewsFeed,
  notice: useNoticeFeed,
  bulletin: useBulletinFeed,
  'new-family': useNewFamilyFeed,
  'event-album': useEventAlbumFeed,
  council: useCouncilFeed,
}

const PROBE_TABS = Object.keys(FEEDS) as FeedKey[]

/** 화면 없이 탭 하나의 안 읽은 새 글 수만 세어 올린다 */
const FreshProbe = ({ tab, onDone }: { tab: FeedKey; onDone: (tab: FeedKey, n: number) => void }) => {
  const useFeed = FEEDS[tab]
  const feed = useFeed()
  const done = feed.status !== 'loading'
  const n = feed.badge
  useEffect(() => {
    if (done) onDone(tab, n)
  }, [done, n, tab, onDone])
  return null
}

/** 스쳐 지나간 호버는 세지 않는다 — 패널이 펼쳐지는 시간(160ms)보다 짧아 기다림이 보이지 않는다 */
const PROBE_DWELL_MS = 120

type FreshCounts = Partial<Record<TabKey, number>>

/** 마지막으로 센 탭별 새 글 수 — 패널은 호버마다 새로 마운트되므로 모듈에 둔다. 날짜가 바뀌면 버린다 */
let freshMemo: { day: string; at: number; counts: FreshCounts } | null = null
const memoDay = (week: NewsWeek) => `${week.startKey}:${week.today}`
/** 기억해 둔 건수 — 센 뒤에 본 탭은 뺀다(다시 셀 때까지 읽은 배지가 잠깐 비치지 않게) */
const recallFresh = (week: NewsWeek): FreshCounts => {
  const memo = freshMemo
  if (!memo || memo.day !== memoDay(week)) return {}
  return Object.fromEntries(Object.entries(memo.counts).filter(([tab]) => (newsSeen.get(tab) ?? 0) <= memo.at))
}

interface Props {
  pathname: string
  search: string
  go: (to: string) => void
}

const NewsMegaPanel = ({ pathname, search, go }: Props) => {
  const { t } = useLanguage()
  const [active, setActive] = useState<TabKey>(() => tabFromLocation(pathname, search))
  const here = pathname === '/news' ? (TABS.find((x) => x.key === new URLSearchParams(search).get('tab'))?.key ?? 'news') : null
  const current = TABS.find((x) => x.key === active) ?? TABS[0]

  // 처음 펼친 탭은 바로 센다 — 미리보기가 이미 받아 오는 중이라 추가 요청이 없다. 나머지는 잠깐 머문 뒤 한꺼번에
  const week = useWeek()
  const [firstTab] = useState(active)
  const [probeAll, setProbeAll] = useState(false)
  const [fresh, setFresh] = useState<FreshCounts>(() => recallFresh(week))
  useEffect(() => {
    const id = window.setTimeout(() => setProbeAll(true), PROBE_DWELL_MS)
    return () => window.clearTimeout(id)
  }, [])
  const onProbe = useCallback((tab: FeedKey, n: number) => {
    setFresh((prev) => {
      const next = prev[tab] === n ? prev : { ...prev, [tab]: n }
      freshMemo = { day: memoDay(week), at: Date.now(), counts: next }
      return next
    })
  }, [week])

  return (
    <div className="w-[calc(800px*var(--hd,1))] grid grid-cols-[calc(240px*var(--hd,1))_1fr] gap-1.5 rounded-2xl p-2 bg-white dark:bg-[#1c1c1e] ring-1 ring-black/[0.06] dark:ring-white/[0.08] shadow-[0_18px_40px_-16px_rgba(0,0,0,0.35)]">
      {PROBE_TABS.filter((key) => probeAll || key === firstTab).map((key) => (
        <FreshProbe key={key} tab={key} onDone={onProbe} />
      ))}
      <div>
        {TABS.map((tab) => {
          const on = tab.key === active
          const n = fresh[tab.key] ?? 0
          return (
            <button
              key={tab.key}
              type="button"
              role="menuitem"
              onClick={() => go(tab.path)}
              onMouseEnter={() => {
                setActive(tab.key)
                void preloadRoute('/news')
              }}
              onFocus={() => setActive(tab.key)}
              className={`w-full flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors duration-120 ${
                on ? 'bg-[var(--brand-soft)]' : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
              }`}
            >
              <span className={`relative w-[calc(38px*var(--hd,1))] h-[calc(38px*var(--hd,1))] rounded-xl flex items-center justify-center shrink-0 ${
                on ? 'bg-[var(--brand-soft-strong)] text-brand' : 'bg-black/[0.04] dark:bg-white/[0.07] text-ink'
              }`}>
                <tab.Icon className="w-[20px] h-[20px]" />
                {n > 0 && (
                  <span
                    aria-label={t('navNewsMenuFreshBadge').replace('{n}', String(n))}
                    className="news-mega-pop absolute -top-1.5 -right-1.5 min-w-[calc(20px*var(--hd,1))] h-[calc(20px*var(--hd,1))] px-1 rounded-full bg-brand text-white text-[length:calc(12.5px*var(--hd,1))] font-extrabold grid place-items-center tabular-nums ring-2 ring-white dark:ring-[#1c1c1e]"
                  >
                    {n}
                  </span>
                )}
              </span>
              <span className="min-w-0">
                <span className={`block text-[length:calc(15.5px*var(--hd,1))] leading-tight ${on || here === tab.key ? 'text-brand font-bold' : 'text-ink-strong font-semibold'}`}>
                  {t(tab.labelKey)}
                </span>
                <span className="block mt-1 text-[length:calc(13px*var(--hd,1))] leading-snug text-ink-muted truncate">
                  {t(tab.descKey)}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      <div className="min-w-0 rounded-xl bg-black/[0.025] dark:bg-white/[0.04] px-5 py-4 flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[length:calc(13.5px*var(--hd,1))] font-semibold text-ink-muted">{t(current.labelKey)}</span>
          <button
            type="button"
            onClick={() => go(current.path)}
            className="text-[length:calc(13.5px*var(--hd,1))] font-semibold text-brand hover:underline underline-offset-2"
          >
            {t('navNewsMenuSeeAll')} →
          </button>
        </div>
        {/* key 로 탭마다 새로 마운트 — 활성 탭의 쿼리만 돈다.
            미리보기는 DB 내용(제목·헌금 종류·계좌)이라 G마켓 산스 서브셋에 없는 글자가 섞인다
            (예: 십일조의 '십'만 다른 서체) → 본문 서체로 되돌린다. 칸 머리의 탭 이름·전체 보기는 크롬 서체 유지 */}
        <div className="chrome-type-off min-w-0 flex-1 flex flex-col">
          <Preview key={active} tab={active} go={go} />
        </div>
      </div>
    </div>
  )
}

const Preview = ({ tab, go }: { tab: TabKey; go: (to: string) => void }) => {
  switch (tab) {
    case 'news':
      return <NewsPreview go={go} />
    case 'notice':
      return <NoticePreview go={go} />
    case 'bulletin':
      return <BulletinPreview go={go} />
    case 'new-family':
      return <NewFamilyPreview go={go} />
    case 'event-album':
      return <EventAlbumPreview go={go} />
    case 'council':
      return <CouncilPreview go={go} />
    case 'offering':
      return <OfferingPreview go={go} />
  }
}

// ── 공통 조각 ─────────────────────────────────────────

const useDayLabel = () => {
  const { t } = useLanguage()
  return (iso: string | null | undefined) =>
    iso ? relativeDayLabel(iso, { today: t('navNewsMenuToday'), yesterday: t('newsNoticeYesterday') }, formatDotDate) : ''
}

const useWeekdays = () => {
  const { t } = useLanguage()
  return t('navNewsMenuWeekdays').split(',')
}

/** 주일~토 달력 띠(C1-2) — 날짜는 고른 크기, 이번 주 새 글은 그 날짜 모서리에 건수 배지. 오늘은 파란 테 */
const WeekStrip = ({ dows }: { dows: (number | null)[] }) => {
  const { t } = useLanguage()
  const week = useWeek()
  const weekdays = useWeekdays()
  const litDays = [...new Set(dows.filter((d): d is number => d !== null))].sort()
  return (
    <div className="grid grid-cols-7 px-1.5 pt-2 pb-2 rounded-xl bg-white dark:bg-white/[0.06] ring-1 ring-black/[0.05] dark:ring-white/[0.08]">
      {week.dates.map((date, i) => {
        const n = dows.filter((d) => d === i).length
        const today = i === week.today
        return (
          <span key={i} className={`flex flex-col items-center gap-1 ${i > week.today ? 'opacity-40' : ''}`}>
            <span className={`text-[length:calc(12px*var(--hd,1))] font-bold ${today ? 'text-brand' : i === 0 ? 'text-[#e5484d] dark:text-[#ff7b7f]' : 'text-ink-muted'}`}>
              {today ? t('navNewsMenuToday') : weekdays[i]}
            </span>
            <span
              className={`relative w-[calc(36px*var(--hd,1))] h-[calc(36px*var(--hd,1))] rounded-full grid place-items-center text-[length:calc(17px*var(--hd,1))] tabular-nums ${
                today
                  ? 'ring-2 ring-brand font-extrabold text-brand'
                  : n
                    ? 'bg-[var(--brand-soft)] font-extrabold text-ink-strong'
                    : 'font-semibold text-ink-muted'
              }`}
            >
              {date}
              {n > 0 && (
                <span
                  className="news-mega-pop absolute -top-1 -right-1.5 min-w-[calc(18px*var(--hd,1))] h-[calc(18px*var(--hd,1))] px-1 rounded-full bg-brand text-white text-[length:calc(11.5px*var(--hd,1))] font-extrabold grid place-items-center ring-2 ring-white dark:ring-[#2a2a2c]"
                  style={{ animationDelay: `${litDays.indexOf(i) * 160 + 120}ms` }}
                >
                  {n}
                </span>
              )}
            </span>
          </span>
        )
      })}
    </div>
  )
}

const useCountUp = (to: number) => {
  const [n, setN] = useState(0)
  const animate = useMemo(() => to > 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches, [to])
  useEffect(() => {
    if (!animate) return
    let i = 0
    const id = window.setInterval(() => {
      i += 1
      setN(i)
      if (i >= to) window.clearInterval(id)
    }, Math.max(40, Math.min(160, 480 / to)))
    return () => window.clearInterval(id)
  }, [to, animate])
  return animate ? Math.min(n, to) : to
}

/** "이번 주 새 글 2건" — 숫자만 크게, 열 때 한 번 굴러 올라온다. 새 글이 없으면 조용한 한 줄 */
const FreshLine = ({ n, template }: { n: number; template: string }) => {
  const { t } = useLanguage()
  const shown = useCountUp(n)
  if (n === 0) {
    return <p className="mt-3 mb-1 text-[length:calc(14px*var(--hd,1))] font-semibold text-ink-muted">{t('navNewsMenuNoFresh')}</p>
  }
  const [before, after = ''] = template.split('{n}')
  return (
    <p className="mt-3 flex items-baseline gap-1.5 text-[length:calc(16px*var(--hd,1))] font-bold text-ink-strong">
      {before.trim()}
      <span className="text-[length:calc(32px*var(--hd,1))] leading-none font-extrabold text-brand tabular-nums">{shown}</span>
      {after.trim()}
    </p>
  )
}

const Row = ({ onClick, children, date }: { onClick: () => void; children: ReactNode; date?: string }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full flex items-center gap-2.5 py-2.5 text-left border-b border-black/[0.05] dark:border-white/[0.06] last:border-0 group"
  >
    <span className="min-w-0 flex-1 flex items-center gap-2 text-[length:calc(15px*var(--hd,1))] text-ink-strong font-medium group-hover:text-brand transition-colors">
      {children}
    </span>
    {date && <span className="shrink-0 text-[length:calc(12.5px*var(--hd,1))] text-ink-muted tabular-nums">{date}</span>}
  </button>
)

const Chip = ({ children }: { children: ReactNode }) => (
  <span className="shrink-0 text-[length:calc(11.5px*var(--hd,1))] font-bold px-1.5 py-0.5 rounded-md bg-white dark:bg-white/[0.08] text-ink ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
    {children}
  </span>
)

const Skeleton = ({ rows = 3 }: { rows?: number }) => (
  <div className="flex flex-col gap-3 pt-4" aria-hidden>
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="h-5 rounded-md bg-black/[0.05] dark:bg-white/[0.06] animate-pulse" style={{ width: `${88 - i * 14}%` }} />
    ))}
  </div>
)

const Empty = ({ children }: { children: ReactNode }) => (
  <div className="flex-1 flex items-center justify-center py-8 text-[length:calc(14px*var(--hd,1))] text-ink-muted">{children}</div>
)

/** 불러오는 중·실패·로그인 필요·빈 목록 — 해당 없으면 null(본문을 그린다) */
const useFeedState = (feed: Feed<unknown>, go: (to: string) => void): ReactNode => {
  const { t } = useLanguage()
  if (feed.status === 'login') {
    return (
      <Empty>
        <button type="button" onClick={() => go('/login')} className="font-semibold text-brand hover:underline underline-offset-2">
          {t('navNewsMenuLoginHint')}
        </button>
      </Empty>
    )
  }
  if (feed.status === 'loading') return <Skeleton />
  if (feed.status === 'error') return <Empty>{t('navNewsMenuError')}</Empty>
  if (!feed.items.length) return <Empty>{t('navNewsMenuEmpty')}</Empty>
  return null
}

interface ListRow {
  id: number
  dow: number | null
  title: string
  /** 새 글일 때만 제목 아래 한 줄 */
  excerpt?: string
  lead?: ReactNode
  date: string
  onClick: () => void
}

const MAX_ROWS = 4

/** 글 목록 탭(소식·공지·당회) — 이번 주 새 글은 요일 동그라미와 함께 크게, 그 전 글은 한 줄씩 */
const WeekList = ({ feed, rows, go }: { feed: Feed<unknown>; rows: ListRow[]; go: (to: string) => void }) => {
  const { t } = useLanguage()
  const weekdays = useWeekdays()
  const state = useFeedState(feed, go)
  const freshRows = rows.filter((r) => r.dow !== null).slice(0, 3)
  const freshIds = new Set(freshRows.map((r) => r.id))
  const restRows = rows.filter((r) => !freshIds.has(r.id)).slice(0, Math.max(1, MAX_ROWS - freshRows.length * 1.5))
  return (
    <>
      <WeekStrip dows={feed.dows} />
      {state ?? (
        <div>
          <FreshLine n={feed.dows.filter((d) => d !== null).length} template={t('navNewsMenuFresh')} />
          {freshRows.length > 0 && (
            <div className="mt-1.5">
              {freshRows.map((r) => (
                <button key={r.id} type="button" onClick={r.onClick} className="w-full flex items-start gap-3 py-2 text-left group">
                  <span className="shrink-0 w-[calc(40px*var(--hd,1))] h-[calc(40px*var(--hd,1))] rounded-full bg-[var(--brand-soft)] text-brand grid place-items-center text-[length:calc(13.5px*var(--hd,1))] font-extrabold">
                    {weekdays[r.dow ?? 0]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[length:calc(16px*var(--hd,1))] font-bold text-ink-strong group-hover:text-brand transition-colors">
                      {r.lead}
                      <span className="truncate">{r.title}</span>
                    </span>
                    {r.excerpt && <span className="block text-[length:calc(13.5px*var(--hd,1))] text-ink truncate">{r.excerpt}</span>}
                  </span>
                </button>
              ))}
            </div>
          )}
          <div className={freshRows.length ? 'mt-1.5 pt-1 border-t border-black/[0.08] dark:border-white/[0.1]' : ''}>
            {restRows.map((r) => (
              <Row key={r.id} onClick={r.onClick} date={r.date}>
                {r.lead}
                <span className="truncate">{r.title}</span>
              </Row>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

interface ThumbItem {
  id: number
  src: string | null
  title: string
  sub: string
  fresh: boolean
  onClick: () => void
}

/** 사진 썸네일 3칸 — 새가족·행사 앨범 공용. 이번 주 것이 섞여 있으면 그 전 것은 한 톤 낮춘다 */
const ThumbGrid = ({ items }: { items: ThumbItem[] }) => {
  const anyFresh = items.some((it) => it.fresh)
  return (
    <div className="grid grid-cols-3 gap-2.5 pt-2.5">
      {items.map((it) => (
        <button key={it.id} type="button" onClick={it.onClick} className={`min-w-0 text-left group ${anyFresh && !it.fresh ? 'opacity-60 hover:opacity-100 transition-opacity' : ''}`}>
          <span className="block aspect-[4/3] rounded-xl overflow-hidden bg-black/[0.05] dark:bg-white/[0.06]">
            {it.src && <img src={it.src} alt="" decoding="async" className="w-full h-full object-cover" />}
          </span>
          <span className="block mt-1.5 text-[length:calc(14px*var(--hd,1))] font-semibold text-ink-strong truncate group-hover:text-brand transition-colors">{it.title}</span>
          <span className="block text-[length:calc(12.5px*var(--hd,1))] text-ink-muted truncate">{it.sub}</span>
        </button>
      ))}
    </div>
  )
}

/** 본문 서식 기호를 걷어낸 한 줄 */
const plainLine = (text: string) => text.replace(/[#*_`>~[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120)

// ── 탭별 미리보기 ─────────────────────────────────────

const NewsPreview = ({ go }: { go: (to: string) => void }) => {
  const day = useDayLabel()
  const feed = useNewsFeed()
  const rows: ListRow[] = feed.items.map((n, i) => ({
    id: n.id,
    dow: feed.dows[i],
    title: n.title,
    excerpt: plainLine(n.summary ?? ''),
    lead: (
      <>
        {n.is_pinned && <PinIcon className="w-4 h-4 shrink-0 text-brand" />}
        {n.category && <Chip>{n.category}</Chip>}
      </>
    ),
    date: day(n.published_at ?? n.created_at),
    onClick: () => go(`/news?post=${n.id}`),
  }))
  return <WeekList feed={feed} rows={rows} go={go} />
}

const NoticePreview = ({ go }: { go: (to: string) => void }) => {
  const day = useDayLabel()
  const feed = useNoticeFeed()
  const rows: ListRow[] = feed.items.map((n, i) => ({
    id: n.id,
    dow: feed.dows[i],
    title: n.title,
    excerpt: plainLine(n.content ?? ''),
    date: day(n.created_at),
    onClick: () => go('/news?tab=notice'),
  }))
  return <WeekList feed={feed} rows={rows} go={go} />
}

const CouncilPreview = ({ go }: { go: (to: string) => void }) => {
  const feed = useCouncilFeed()
  const rows: ListRow[] = feed.items.map((m, i) => ({
    id: m.id,
    dow: feed.dows[i],
    title: m.items[0]?.text ?? councilShortTitle(m),
    excerpt: m.items[1]?.text,
    lead: <Chip>{COUNCIL_KIND_LABEL[m.kind]}</Chip>,
    date: m.meeting_date.replace(/-/g, '.'),
    onClick: () => go('/news?tab=council'),
  }))
  return <WeekList feed={feed} rows={rows} go={go} />
}

const BulletinPreview = ({ go }: { go: (to: string) => void }) => {
  const { t } = useLanguage()
  const feed = useBulletinFeed()
  const state = useFeedState(feed, go)
  const [latest, ...rest] = feed.items
  const open = (id: number) => go(`/news?tab=bulletin&b=${id}`)
  const isNew = feed.dows[0] != null
  return (
    <>
      <WeekStrip dows={feed.dows} />
      {state ??
        (latest && (
          <div>
            <div className="mt-3.5 flex gap-4">
              <button type="button" onClick={() => open(latest.id)} className="shrink-0">
                <span className="block w-[calc(104px*var(--hd,1))] aspect-[3/4] rounded-md overflow-hidden bg-black/[0.05] dark:bg-white/[0.06] ring-1 ring-black/[0.06] dark:ring-white/[0.08] shadow-[0_12px_24px_-12px_rgba(20,40,80,0.5)]">
                  {latest.thumbnail_url && <img src={latest.thumbnail_url} alt="" fetchPriority="high" decoding="async" className="w-full h-full object-cover" />}
                </span>
              </button>
              <div className="min-w-0 flex-1">
                {/* 주보 제목이 대개 날짜라 제목·날짜를 나란히 두면 같은 말이 두 번 나온다 — 새 주보면 안내 문장을, 아니면 제목만 */}
                <p className="text-[length:calc(16.5px*var(--hd,1))] font-bold text-ink-strong line-clamp-2">
                  {isNew ? t('navNewsMenuBulletinOut') : latest.title}
                </p>
                <p className="mt-1 text-[length:calc(13.5px*var(--hd,1))] text-ink-muted tabular-nums">
                  {[isNew ? latest.title : null, latest.page_count ? t('navNewsMenuPages').replace('{n}', String(latest.page_count)) : null]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <button
                  type="button"
                  onClick={() => open(latest.id)}
                  className="mt-3 inline-flex items-center gap-1 h-[calc(40px*var(--hd,1))] px-4 rounded-full bg-brand text-white text-[length:calc(14.5px*var(--hd,1))] font-bold"
                >
                  {t('navNewsMenuRead')} <span aria-hidden>→</span>
                </button>
              </div>
            </div>
            {rest.length > 0 && (
              <div className="mt-3 pt-1 border-t border-black/[0.08] dark:border-white/[0.1]">
                {rest.slice(0, 2).map((b) => (
                  <Row key={b.id} onClick={() => open(b.id)}>
                    <span className="truncate">{b.title}</span>
                  </Row>
                ))}
              </div>
            )}
          </div>
        ))}
    </>
  )
}

const NewFamilyPreview = ({ go }: { go: (to: string) => void }) => {
  const { t } = useLanguage()
  const feed = useNewFamilyFeed()
  const state = useFeedState(feed, go)
  return (
    <>
      <WeekStrip dows={feed.dows} />
      {state ?? (
        <>
          <FreshLine n={feed.dows.filter((d) => d !== null).length} template={t('navNewsMenuFreshFamily')} />
          <ThumbGrid
            items={feed.items.slice(0, 3).map((p, i) => ({
              id: p.id,
              src: p.cover_url,
              title: p.member_name,
              sub: [p.group_name, formatDotDate(p.registered_at)].filter(Boolean).join(' · '),
              fresh: feed.dows[i] !== null,
              onClick: () => go('/news?tab=new-family'),
            }))}
          />
        </>
      )}
    </>
  )
}

const EventAlbumPreview = ({ go }: { go: (to: string) => void }) => {
  const { t } = useLanguage()
  const feed = useEventAlbumFeed()
  const state = useFeedState(feed, go)
  return (
    <>
      <WeekStrip dows={feed.dows} />
      {state ?? (
        <>
          <FreshLine n={feed.dows.filter((d) => d !== null).length} template={t('navNewsMenuFreshAlbum')} />
          <ThumbGrid
            items={feed.items.slice(0, 3).map((p, i) => ({
              id: p.id,
              src: coverThumb(p),
              title: p.title,
              sub: `${formatDotDate(p.event_date)} · ${t('navNewsMenuPhotos').replace('{n}', String(p.photo_count))}`,
              fresh: feed.dows[i] !== null,
              onClick: () => go(`/news?tab=event-album&post=${p.id}`),
            }))}
          />
        </>
      )}
    </>
  )
}

/** 헌금 계좌 — 날짜와 무관해 달력 띠가 없다. 번호를 크게, 옆에서 바로 복사 */
const OfferingPreview = ({ go }: { go: (to: string) => void }) => {
  const { t, language } = useLanguage()
  const { accounts, isLoading, isError } = useOffering()
  const [copied, setCopied] = useState<number | null>(null)
  if (isLoading) return <Skeleton />
  if (isError) return <Empty>{t('navNewsMenuError')}</Empty>
  if (!accounts.length) return <Empty>{t('navNewsMenuEmpty')}</Empty>
  return (
    <div>
      {accounts.slice(0, 4).map((a) => (
        <div key={a.id} className="flex items-center gap-3 py-2.5 border-b border-black/[0.05] dark:border-white/[0.06] last:border-0">
          <button type="button" onClick={() => go('/news?tab=offering')} className="min-w-0 flex-1 flex items-center gap-3 text-left group">
            <span className="w-[calc(72px*var(--hd,1))] shrink-0 text-[length:calc(14px*var(--hd,1))] font-bold text-ink-strong truncate group-hover:text-brand transition-colors">
              {accountText(a, 'label', language)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[length:calc(12.5px*var(--hd,1))] font-semibold text-ink-muted truncate">{accountText(a, 'bank', language)}</span>
              <span className="block text-[length:calc(16.5px*var(--hd,1))] font-bold text-ink-strong tabular-nums truncate">{a.account_number}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              void copyToClipboard(a.account_number).then((ok) => {
                if (ok) setCopied(a.id)
              })
            }}
            className={`shrink-0 inline-flex items-center gap-1 h-[calc(36px*var(--hd,1))] px-3 rounded-full text-[length:calc(13.5px*var(--hd,1))] font-bold transition-colors ${
              copied === a.id
                ? 'bg-brand text-white'
                : 'bg-white dark:bg-white/[0.08] text-ink-strong ring-1 ring-black/[0.08] dark:ring-white/[0.1] hover:text-brand'
            }`}
          >
            {copied === a.id ? <CheckIcon width={14} height={14} /> : <CopyIcon width={14} height={14} />}
            {copied === a.id ? t('navNewsMenuCopied') : t('navNewsMenuCopy')}
          </button>
        </div>
      ))}
    </div>
  )
}

export default NewsMegaPanel
