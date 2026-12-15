import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useLanguage } from '../../contexts/LanguageContext'
import { searchBible } from '../../api/bible'
import { useBibleBooks } from '../../hooks/useBible'
import { searchSermons } from '../../api/sermon'
import { POPULAR_STALE_MS, countMenuVisit, fetchCmdkPopular, readSavedCmdkPopular, type CmdkKind } from '../../api/cmdk'
import { pushRecent, readRecent, clearRecent, removeRecent, type RecentItem } from './commandRecent'
import { formatReference, matchBibleBooks, parseBibleReference } from '../../pages/Sermon/utils/sermonMeta'
import { NAV_CATALOG } from '../layout/navCatalog'
import { preloadMenuRoutes, preloadRoute } from '../../utils/routePreload'
import { useModalBackButton } from '../../hooks/useModalBackButton'
import { NAV_ICONS } from '../layout/NewHeader/components/NavIcons'
import { getPageIndex, scorePage, type PageEntry } from './commandIndex'
import chambiAvatar from '../chatbot/img/default.webp'
import { loadGlossary, searchGlossary, GLOSSARY_TYPE_LABEL, type GlossaryEntry } from '../../pages/Bible/data/bibleGlossary'
import './CommandPalette.css'

// ⌘K "무엇이든 찾기" — 메뉴·설교·성구를 한 입력창에서 찾고, 못 찾으면 참비에게 넘긴다.
// 헤더 캡슐(PC)·검색 아이콘(모바일)·⌘K/Ctrl+K·`chambit:open-search` 이벤트로 연다.
// 전역 1개만 마운트(App.tsx) — 상태는 열려 있는 동안만 산다.

import { OPEN_CHATBOT_EVENT, OPEN_SEARCH_EVENT, isMacLike } from './commandEvents'
import { tokenStore } from '../../utils/tokenStore'
import { cmdkKeys } from '../../hooks/queryKeys'
import { NOT_COUNTED, isRankedMenu } from './menuVisitPaths'
import { rankVisible } from './popularRank'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { formatMonthDay } from '../../utils/date'

// 첫 화면(빈 검색창) = 최근 칩 한 줄 + 많이 찾는 순위 + 메뉴에 없는 곳 + 이렇게도 찾아요. 검색하면 결과 목록.
// 전체 메뉴는 여기 두지 않는다 — 헤더(PC 메가 메뉴·모바일 전체 메뉴)에 이미 있고, 이름은 치면 나온다.
// 이 화면은 헤더가 못 보여주는 것만: 교회가 많이 찾는 곳, 메뉴에 없는 화면, 메뉴 말고도 찾을 수 있는 것들.
type Row =
  | { kind: 'recent'; id: string; item: RecentItem }
  | { kind: 'popular'; id: string; rank: number; label: string; to: string; itemKind: CmdkKind; trend: 'up' | 'down' | 'same' | 'new'; delta: number; entry?: PageEntry }
  | { kind: 'menu'; id: string; entry: PageEntry }
  | { kind: 'page'; id: string; entry: PageEntry }
  | { kind: 'ref'; id: string; label: string; desc: string; to: string }
  | { kind: 'verse'; id: string; label: string; desc: string; to: string }
  | { kind: 'sermon'; id: string; label: string; desc: string; to: string }
  | { kind: 'glossary'; id: string; entry: GlossaryEntry; to: string }
  | { kind: 'ask'; id: string; message: string }

const DEBOUNCE_MS = 180
const MAX_PAGES = 5

// 행의 이동 목적지 — run(이동)과 hover(청크 프리로드)가 같은 규칙을 쓴다
const rowTarget = (row: Row): string =>
  row.kind === 'page' || row.kind === 'menu' ? row.entry.to
  : row.kind === 'recent' ? row.item.to
  : row.kind === 'ask' ? '/'
  : row.to

// "많이 찾는"이 아직 덜 모였을 때(첫 주) 대신 보여줄 자주 찾는 곳 — 숫자·오르내림 없이
const MIN_POPULAR = 3
const FREQUENT_FALLBACK = ['/worship', '/news?tab=bulletin', '/visit', '/sermon', '/bible', '/events', '/feed']
const POPULAR_LIMIT = 10
// 순위 첫 등장 연출 박자(ms) — 아래 줄부터 STEP 간격으로 떠오르고, 1위는 한 박자(FIRST_BEAT) 쉬었다 톡. 자리 바꿈 시각은 CSS(0.64s)
const INTRO_STEP = 45
const INTRO_FIRST_BEAT = 140
const INTRO_MS = 2000
const CATALOG_PATHS = new Set(NAV_CATALOG.map((e) => e.path))

const CommandPalette = () => {
  const { language, t } = useLanguage()
  const ko = language === 'ko'
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  // 많이 찾는 순위 첫 등장 연출(10위→1위 발표 + 오르내린 줄 자리 바꿈)을 열 때 한 번만 — 끝나면 검색어를 지워도 다시 돌지 않는다
  const [introDone, setIntroDone] = useState(false)
  const [query, setQuery] = useState('')
  // 커서는 결과 목록(rowsKey)에 귀속 — 결과가 바뀌면 자동으로 0 (effect 없이 파생)
  const [cursorState, setCursorState] = useState<{ key: string; idx: number }>({ key: '', idx: 0 })
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const debounced = useDebouncedValue(query.trim(), DEBOUNCE_MS)
  const loggedIn = !!tokenStore.getAccess()
  // 최근 항목 — 열릴 때 읽고, 실행할 때 갱신
  const [recentVersion, setRecentVersion] = useState(0)
  // recentVersion 은 "지우기" 뒤 다시 읽게 하는 버전 카운터 — 의존성으로만 쓴다
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const recent = useMemo<RecentItem[]>(() => (open ? readRecent() : []), [open, recentVersion])

  // 열기 — 단축키·이벤트
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // 한글 입력 상태면 e.key 가 'ㅏ'로 들어오는 브라우저가 있어 물리 키(e.code)도 본다
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K' || e.code === 'KeyK')) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    // detail.query — 전체 메뉴 검색에서 못 찾은 검색어를 이어받아 연다
    const onOpen = (e: Event) => {
      const q = (e as CustomEvent<{ query?: string } | undefined>).detail?.query
      if (q) setQuery(q)
      setOpen(true)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen)
    }
  }, [])

  // 열릴 때 포커스·프리로드, 닫힐 때 입력 초기화
  useEffect(() => {
    if (!open) return
    void preloadMenuRoutes()
    const id = window.requestAnimationFrame(() => inputRef.current?.focus())
    return () => window.cancelAnimationFrame(id)
  }, [open])

  const close = useCallback(() => {
    setOpen(false)
    setIntroDone(false)
    setQuery('')
    setCursorState({ key: '', idx: 0 })
  }, [])
  useModalBackButton(close, open)

  // 뒤로가기 등 외부 내비게이션(HashRouter → hashchange)으로 라우트가 바뀌면 닫는다
  useEffect(() => {
    if (!open) return
    window.addEventListener('hashchange', close)
    window.addEventListener('popstate', close)
    return () => {
      window.removeEventListener('hashchange', close)
      window.removeEventListener('popstate', close)
    }
  }, [open, close])

  // ── 검색 소스 ──────────────────────────────────────────────
  // 성경 사전(인물·지명·용어 460여 개) — 한국어 전용, 팔레트를 처음 열 때 청크를 한 번 내려받는다
  const [glossaryReady, setGlossaryReady] = useState(false)
  useEffect(() => {
    if (!open || !ko || glossaryReady) return
    let alive = true
    loadGlossary().then(() => { if (alive) setGlossaryReady(true) }).catch(() => {})
    return () => { alive = false }
  }, [open, ko, glossaryReady])

  const ref = useMemo(() => {
    const p = parseBibleReference(debounced)
    return p && p.bookNumber ? p : null
  }, [debounced])

  // "창세기" / "창세기 1"처럼 장·절 표기가 없어도 책을 바로 펼칠 수 있게 한다
  const bookHits = useMemo(() => (ref ? [] : matchBibleBooks(debounced)), [debounced, ref])
  const textSearchable = debounced.length >= 2 && !ref
  // 키워드 검색 응답의 절 객체엔 책 이름이 없다(book_number만) → 책 목록(24h 캐시, 성경 페이지와 공유)으로 복원
  const { data: books } = useBibleBooks()
  const bookName = useMemo(() => {
    const m = new Map<number, string>()
    ;(books ?? []).forEach((b) => m.set(b.book_number, ko ? b.book_name_ko : b.book_name_en || b.book_name_ko))
    return m
  }, [books, ko])
  const { data: verses, isFetching: versesLoading } = useQuery({
    queryKey: cmdkKeys.bible(debounced),
    queryFn: () => searchBible(debounced, { limit: 4 }),
    enabled: open && textSearchable,
    staleTime: 1000 * 60 * 5,
    // 검색어마다 생기는 항목이라 전역 gcTime(7일) 대신 짧게 — persist 도 main.tsx 에서 제외
    gcTime: 1000 * 60 * 5,
    retry: false,
  })
  const { data: sermons, isFetching: sermonsLoading } = useQuery({
    queryKey: cmdkKeys.sermon(debounced),
    queryFn: () => searchSermons(debounced, 4),
    enabled: open && debounced.length >= 2,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 5,
    retry: false,
  })

  // ── 첫 화면(빈 검색창) — 많이 찾는 순위(최근 7일 들어간 횟수)는 서버가 5분마다 다시 센다 ──
  const { data: popularFresh } = useQuery({
    queryKey: cmdkKeys.popular(),
    queryFn: fetchCmdkPopular,
    enabled: open,
    staleTime: POPULAR_STALE_MS,
    retry: false,
  })
  // 응답이 아직 없거나 실패했으면(재배포 중·느린 망) 마지막으로 받은 순위를 그린다 — 고정 목록으로 떨어지지 않게
  const popularSaved = useMemo(() => (open ? readSavedCmdkPopular() : undefined), [open])
  const popularRaw = popularFresh ?? popularSaved

  // t 를 deps 에 둔다 — en 사전이 도착하면 t 가 바뀌고, 색인도 그때 새 사전으로 다시 조립된다
  // eslint-disable-next-line react-hooks/exhaustive-deps -- t: 사전 교체 신호
  const visible = useMemo(() => getPageIndex().filter((p) => (loggedIn ? p.to !== '/login' && p.to !== '/register' : !p.memberOnly)), [loggedIn, t])
  const pageByTo = useMemo(() => new Map(visible.map((p) => [p.to, p])), [visible])

  // 많이 찾는 — 메뉴 항목은 지금 언어의 이름으로, 볼 수 없는 메뉴(회원 전용·비로그인)와 개인 화면(내 프로필 등)은 건너뛴다
  const popular = useMemo(() => {
    const items = (popularRaw ?? []).filter((x) => x.kind !== 'page' || (pageByTo.has(x.key) && isRankedMenu(x.key)))
    if (items.length >= MIN_POPULAR) {
      // 서버는 10개보다 넉넉히 준다 — 걸러낸 뒤 보이는 것끼리 번호·오르내림을 다시 매긴다
      return rankVisible(items, POPULAR_LIMIT).map((x) => {
        const entry = x.kind === 'page' ? pageByTo.get(x.key) : undefined
        return { rank: x.rank, to: x.key, itemKind: x.kind, trend: x.trend, delta: x.delta, entry, label: entry ? (ko ? entry.label.ko : entry.label.en) : x.label }
      })
    }
    return FREQUENT_FALLBACK.flatMap((to) => {
      const entry = pageByTo.get(to)
      return entry ? [{ rank: 0, to, itemKind: 'page' as const, trend: 'same' as const, delta: 0, entry, label: ko ? entry.label.ko : entry.label.en }] : []
    })
  }, [popularRaw, pageByTo, ko])
  const hasPopular = popular.length > 0
  useEffect(() => {
    if (!open || !hasPopular || introDone) return
    const id = window.setTimeout(() => setIntroDone(true), INTRO_MS)
    return () => window.clearTimeout(id)
  }, [open, hasPopular, introDone])
  // 어제까지 기록이 아직 없으면(집계 첫날) 서버는 전부 'new' 로 준다 — 그땐 비교할 과거가 없으니 오르내림 표시를 그리지 않는다
  // 하나도 안 움직였을 때도(아침 — 오늘 방문이 아직 적다) 그리지 않는다. "–"만 열 줄 서 있으면 고장처럼 보인다
  const hasTrendBaseline = useMemo(
    () => (popularRaw ?? []).some((x) => x.trend !== 'new') && popular.some((x) => x.trend !== 'same'),
    [popularRaw, popular],
  )
  const popularRankByTo = useMemo(() => new Map(popular.filter((x) => x.rank > 0).map((x) => [x.to, x.rank])), [popular])
  const recentTos = useMemo(() => new Set(recent.map((x) => x.to)), [recent])

  // 메뉴에 없는 곳 — 헤더 메뉴(카탈로그)엔 없고 팔레트 색인에만 있는 화면(성경 플랜·말씀 카드·타임캡슐…).
  // 개인 화면(내 프로필·내 정보)과 로그인은 뺀다. 색인에 화면을 더하면 여기에도 저절로 나온다
  const offMenu = useMemo(() => visible.filter((p) => !CATALOG_PATHS.has(p.to) && !NOT_COUNTED.includes(p.to)), [visible])

  const pages = useMemo(() => {
    if (!debounced) return []
    return visible
      .map((entry) => ({ entry, score: scorePage(entry, debounced) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_PAGES)
      .map((x) => x.entry)
  }, [debounced, visible])

  const rows: Row[] = useMemo(() => {
    const out: Row[] = []
    if (!debounced) {
      recent.forEach((item) => out.push({ kind: 'recent', id: `recent:${item.id}`, item }))
      popular.forEach((p) => out.push({ kind: 'popular', id: `popular:${p.to}`, ...p }))
      offMenu.forEach((entry) => out.push({ kind: 'menu', id: `menu:${entry.to}`, entry }))
    }
    if (ref) {
      const to = `/bible/${ref.bookNumber}/${ref.chapter}${ref.verse ? `?verse=${ref.verse}` : ''}`
      out.push({ kind: 'ref', id: `ref:${to}`, label: formatReference(ref), desc: t('cmdkOpenChapter'), to })
    }
    bookHits.forEach((b) => {
      const to = `/bible/${b.bookNumber}/${b.chapter ?? 1}`
      out.push({ kind: 'ref', id: `ref:${to}`, label: b.chapter ? `${b.book} ${b.chapter}장` : b.book, desc: b.chapter ? t('cmdkOpenChapter') : t('cmdkOpenBook'), to })
    })
    pages.forEach((entry) => out.push({ kind: 'page', id: `page:${entry.to}`, entry }))
    // 사전 행 — 메뉴 다음, 절 결과 앞. 누르면 검색 탭(정의 카드 + 본문 절)으로 간다
    if (debounced && !ref && ko && glossaryReady) {
      searchGlossary(debounced, 3).forEach((entry) => {
        out.push({ kind: 'glossary', id: `glossary:${entry.name}:${entry.first}`, entry, to: `/bible?tab=search&q=${encodeURIComponent(entry.name)}` })
      })
    }
    if (debounced && !ref && verses?.results?.length) {
      verses.results.slice(0, 4).forEach((v) => {
        const book = v.book_number ?? v.book_id
        const name = v.book_name_ko || bookName.get(book) || ''
        out.push({
          kind: 'verse',
          id: `verse:${v.id}`,
          label: `${name}${name ? ' ' : ''}${v.chapter}:${v.verse}`,
          desc: v.text,
          to: `/bible/${book}/${v.chapter}?verse=${v.verse}`,
        })
      })
    }
    if (debounced && sermons?.length) {
      // 백엔드 q 미배포(구버전)면 최신 목록이 그대로 오므로 클라이언트에서 한 번 더 거른다
      const q = debounced.toLowerCase()
      const matched = sermons.filter((s) => [s.title, s.pastor, s.bible_verse].some((f) => (f ?? '').toLowerCase().includes(q)))
      matched.slice(0, 4).forEach((s) => {
        const date = formatMonthDay(s.sermon_date, { lang: ko ? 'ko' : 'en' })
        out.push({
          kind: 'sermon',
          id: `sermon:${s.id}`,
          label: s.title,
          desc: [date, s.pastor, s.bible_verse].filter(Boolean).join(' · '),
          to: `/sermon?id=${s.id}`,
        })
      })
    }
    if (debounced) out.push({ kind: 'ask', id: 'ask', message: debounced })
    return out
  }, [ref, bookHits, pages, verses, sermons, debounced, ko, t, bookName, popular, offMenu, recent, glossaryReady])

  const rowsKey = rows.map((r) => r.id).join('|')
  const cursor = cursorState.key === rowsKey ? cursorState.idx : 0
  const setCursor = useCallback((upd: number | ((c: number) => number)) => {
    setCursorState((prev) => {
      const cur = prev.key === rowsKey ? prev.idx : 0
      return { key: rowsKey, idx: typeof upd === 'function' ? upd(cur) : upd }
    })
  }, [rowsKey])

  const run = useCallback((row: Row) => {
    if (row.kind === 'ask') {
      close()
      window.dispatchEvent(new CustomEvent(OPEN_CHATBOT_EVENT, { detail: { message: row.message } }))
      return
    }
    // 연 것을 최근 항목으로. 많이 찾는 순위의 재료는 — 메뉴는 화면에 들어설 때 MenuVisitTracker 가 세고
    // (헤더·레일·홈 어디로 들어가든 같은 한 번), 메뉴가 아닌 구절·설교만 여기서 센다
    const pageItem = (entry: PageEntry) => {
      pushRecent({ id: `page:${entry.to}`, kind: 'page', label: ko ? entry.label.ko : entry.label.en, desc: ko ? entry.desc.ko : entry.desc.en, to: entry.to })
    }
    if (row.kind === 'page' || row.kind === 'menu') pageItem(row.entry)
    else if (row.kind === 'popular') {
      if (row.entry) pageItem(row.entry)
      else {
        pushRecent({ id: `${row.itemKind}:${row.to}`, kind: row.itemKind, label: row.label, desc: '', to: row.to })
        countMenuVisit({ key: row.to, kind: row.itemKind, label: row.label })
      }
    } else if (row.kind === 'ref' || row.kind === 'verse' || row.kind === 'sermon') {
      pushRecent({ id: row.id, kind: row.kind, label: row.label, desc: row.desc, to: row.to })
      countMenuVisit({ key: row.to, kind: row.kind, label: row.label })
    } else if (row.kind === 'recent') {
      const entry = row.item.kind === 'page' ? pageByTo.get(row.item.to) : undefined
      if (entry) pageItem(entry)
      else {
        pushRecent({ id: row.item.id, kind: row.item.kind, label: row.item.label, desc: row.item.desc, to: row.item.to })
        countMenuVisit({ key: row.item.to, kind: row.item.kind, label: row.item.label })
      }
    }
    close()
    navigate(rowTarget(row))
  }, [close, navigate, ko, pageByTo])

  // 커서가 행에 머무는 순간 목적지 청크를 데운다 — 열릴 때 도는 메뉴 스윕(45개 순차)이 아직
  // 못 미친 뒤쪽 항목·스윕 밖 경로(/thanks·/feed)도 Enter 즉시 전환된다
  const hover = useCallback((row: Row, idx: number) => {
    setCursor(idx)
    if (row.kind === 'ask') return
    void preloadRoute(rowTarget(row))
  }, [setCursor])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.min(rows.length - 1, c + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); const r = rows[cursor]; if (r) run(r) }
    else if (e.key === 'Escape') { e.preventDefault(); close() }
  }

  // 커서 행이 보이게 스크롤
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${cursor}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [cursor])

  if (!open) return null

  const loading = versesLoading || sermonsLoading
  const groupLabel = (kind: Row['kind']) =>
    kind === 'page' ? t('cmdkGroupPages')
    : kind === 'ref' || kind === 'verse' ? t('cmdkGroupBible')
    : kind === 'sermon' ? t('cmdkGroupSermon')
    : kind === 'glossary' ? t('cmdkGroupGlossary')
    : t('cmdkGroupAsk')

  // 행 하나 — compact 는 PC 우측 "최근" 열처럼 한 줄에 많이 보여야 하는 곳
  const renderRow = (row: Row, idx: number, compact = false) => {
    const active = idx === cursor
    const rowClass = `w-full flex items-center gap-3 lg:gap-4 px-3 lg:px-4 py-2.5 ${compact ? 'lg:py-2' : 'lg:py-3'} rounded-xl lg:rounded-2xl text-left transition-colors ${active ? 'bg-[var(--brand-soft)]' : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'}`
    const iconBox = `w-9 h-9 ${compact ? 'lg:w-10 lg:h-10' : 'lg:w-12 lg:h-12'} rounded-xl lg:rounded-[14px] flex items-center justify-center shrink-0 ${active ? 'bg-[var(--brand-soft-strong)] text-brand' : 'bg-black/[0.04] dark:bg-white/[0.07] text-ink'}`
    return (
      <button
        key={row.id}
        type="button"
        data-idx={idx}
        onMouseEnter={() => hover(row, idx)}
        onClick={() => run(row)}
        className={rowClass}
      >
          {row.kind === 'page' ? (
            <>
              <span className={iconBox}>
                {row.entry.icon
                  ? (() => { const I = NAV_ICONS[row.entry.icon]; return <I className="w-[20px] h-[20px] lg:w-6 lg:h-6" /> })()
                  : row.entry.glyph
                    ? (() => { const G = row.entry.glyph; return <G size={20} className="lg:w-6 lg:h-6" weight="duotone" color="currentColor" aria-hidden="true" /> })()
                    : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[14px] lg:text-[18px] leading-tight ${active ? 'text-brand font-bold' : 'text-ink-strong font-semibold'}`}>{ko ? row.entry.label.ko : row.entry.label.en}</span>
                <span className="block mt-0.5 lg:mt-1 text-[12px] lg:text-[15px] text-ink-muted truncate">{ko ? row.entry.desc.ko : row.entry.desc.en}</span>
              </span>
            </>
          ) : row.kind === 'recent' ? (
            <>
              <span className={iconBox}>
                {(() => { const I = row.item.kind === 'sermon' ? NAV_ICONS.sermon : row.item.kind === 'page' ? NAV_ICONS.news : NAV_ICONS.bible; return <I className="w-[20px] h-[20px] lg:w-6 lg:h-6" /> })()}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[14px] lg:text-[18px] leading-tight ${active ? 'text-brand font-bold' : 'text-ink-strong font-semibold'}`}>{row.item.label}</span>
                <span className="block mt-0.5 lg:mt-1 text-[12px] lg:text-[15px] text-ink-muted line-clamp-1">{row.item.desc}</span>
              </span>
            </>
          ) : row.kind === 'glossary' ? (
            <>
              <span className={iconBox}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="w-[20px] h-[20px] lg:w-6 lg:h-6" aria-hidden>
                  <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
                  <path d="M4 20.5V5.5M8 7.5h8M8 11h5" />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[14px] lg:text-[18px] leading-tight ${active ? 'text-brand font-bold' : 'text-ink-strong font-semibold'}`}>
                  {row.entry.name}
                  <span className="ml-1.5 text-[11px] lg:text-[13px] font-semibold text-ink-muted">{GLOSSARY_TYPE_LABEL[row.entry.type]}</span>
                </span>
                <span className="block mt-0.5 lg:mt-1 text-[12px] lg:text-[15px] text-ink-muted line-clamp-1">{row.entry.desc}</span>
              </span>
            </>
          ) : row.kind === 'ask' ? (
            <>
              <img src={chambiAvatar} alt="" className="w-9 h-9 lg:w-12 lg:h-12 rounded-full shrink-0" draggable={false} />
              <span className="min-w-0 flex-1">
                <span className={`block text-[14px] lg:text-[18px] leading-tight ${active ? 'text-brand font-bold' : 'text-ink-strong font-semibold'}`}>
                  {t('cmdkAskChambi')}: “{row.message}”
                </span>
                <span className="block mt-0.5 lg:mt-1 text-[12px] lg:text-[15px] text-ink-muted truncate">{t('cmdkAskChambiDesc')}</span>
              </span>
            </>
          ) : row.kind === 'ref' || row.kind === 'verse' || row.kind === 'sermon' ? (
            <>
              <span className={iconBox}>
                {row.kind === 'sermon'
                  ? (() => { const I = NAV_ICONS.sermon; return <I className="w-[20px] h-[20px] lg:w-6 lg:h-6" /> })()
                  : (() => { const I = NAV_ICONS.bible; return <I className="w-[20px] h-[20px] lg:w-6 lg:h-6" /> })()}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[14px] lg:text-[18px] leading-tight ${active ? 'text-brand font-bold' : 'text-ink-strong font-semibold'}`}>{row.label}</span>
                <span className="block mt-0.5 lg:mt-1 text-[12px] lg:text-[15px] text-ink-muted line-clamp-1">{row.desc}</span>
              </span>
            </>
          ) : null}
        {(row.kind === 'page' || row.kind === 'ref' || row.kind === 'verse' || row.kind === 'sermon') && (() => {
          const to = rowTarget(row)
          const rank = popularRankByTo.get(to)
          return (
            <>
              {recentTos.has(to) && <span className="cmdk-badge shrink-0">{t('cmdkBadgeRecent')}</span>}
              {rank && <span className="cmdk-badge cmdk-badge--hot shrink-0">{t('cmdkBadgePopular').replace('{n}', String(rank))}</span>}
            </>
          )
        })()}
        {active && <span className="cmdk-kbd shrink-0 hidden sm:inline-flex">↵</span>}
      </button>
    )
  }

  // 메뉴 항목 아이콘 — NAV_ICONS 가 없으면 Phosphor duotone
  const entryIcon = (entry: PageEntry, cls: string) => {
    if (entry.icon) { const I = NAV_ICONS[entry.icon]; return <I className={cls} /> }
    if (entry.glyph) { const G = entry.glyph; return <G size={20} className={cls} weight="duotone" color="currentColor" aria-hidden="true" /> }
    return null
  }
  const trendMark = (trend: 'up' | 'down' | 'same' | 'new', delta: number) =>
    trend === 'new' ? <span className="cmdk-trend cmdk-trend--up">NEW</span>
    : trend === 'up' ? <span className="cmdk-trend cmdk-trend--up">▲{delta}</span>
    : trend === 'down' ? <span className="cmdk-trend cmdk-trend--down">▼{delta}</span>
    : <span className="cmdk-trend">–</span>
  const sectionTitle = (text: string) => (
    <p className="px-2 pt-2 pb-1 text-[11.5px] lg:text-[14px] font-bold tracking-[0.08em] uppercase text-ink-muted">{text}</p>
  )

  // 첫 화면 섹션별 행(커서 인덱스는 rows 기준 그대로)
  const indexed = rows.map((row, idx) => ({ row, idx }))
  const recentRows = indexed.filter((x) => x.row.kind === 'recent')
  const popularRows = indexed.filter((x) => x.row.kind === 'popular')
  const menuRows = indexed.filter((x) => x.row.kind === 'menu')
  const ranked = popular.length > 0 && popular[0].rank > 0
  // 검색 결과 — 같은 그룹이 이어지는 구간을 블록으로 묶는다(PC 에선 두 단으로 흘림)
  const groups: { label: string; items: typeof indexed }[] = []
  if (debounced) {
    indexed.forEach((x) => {
      const g = groupLabel(x.row.kind)
      const last = groups[groups.length - 1]
      if (last && last.label === g) last.items.push(x)
      else groups.push({ label: g, items: [x] })
    })
  }
  const twoCol = rows.length > 6

  // 이렇게도 찾아요 — 메뉴 말고도 성구·낱말·사전·궁금한 것으로 찾을 수 있다는 예시. 누르면 검색창에 그대로 들어간다
  // (목적지가 아니라 검색어라 ↑↓ 행에는 넣지 않는다). PC 는 종류별로 풀어서, 모바일은 위쪽 한 줄로.
  const hintGroups: { label: string; words: string[] }[] = ko
    ? [
        { label: t('cmdkHintVerse'), words: ['요 3:16', '창 1:1'] },
        { label: t('cmdkHintWord'), words: ['사랑', '위로'] },
        { label: t('cmdkGroupGlossary'), words: ['바리새인', '유월절'] },
        { label: t('cmdkHintAsk'), words: ['예배 시간', '주차'] },
      ]
    : [
        { label: t('cmdkHintVerse'), words: ['John 3:16'] },
        { label: t('cmdkHintWord'), words: ['love'] },
        { label: t('cmdkHintAsk'), words: ['service time', 'parking'] },
      ]
  const hintChip = (h: string) => (
    <button key={h} type="button" onClick={() => { setQuery(h); inputRef.current?.focus() }} className="cmdk-hint">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" className="w-3 h-3 lg:w-3.5 lg:h-3.5 shrink-0" aria-hidden>
        <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
      </svg>
      {h}
    </button>
  )
  const paneTitle = (title: string, sub?: string) => (
    <p className="flex items-baseline gap-2 px-2 pb-1.5 lg:pb-2">
      <span className="text-[14px] lg:text-[17px] font-extrabold text-ink-strong">{title}</span>
      {sub && <span className="text-[11.5px] lg:text-[13px] text-ink-muted">{sub}</span>}
    </p>
  )

  return createPortal(
    <div className="fixed inset-0 z-[1100] flex items-start justify-center px-3 pt-[12vh] sm:pt-[16vh] lg:pt-[6vh] lg:px-8" role="dialog" aria-modal="true" aria-label={t('cmdkTrigger')}>
      <div className="absolute inset-0 bg-black/45 backdrop-blur-sm" onClick={close} />
      <div className="cmdk-panel relative w-full max-w-[640px] lg:max-w-[960px] rounded-2xl lg:rounded-[22px] overflow-hidden bg-white dark:bg-[#1b1b1d] ring-1 ring-black/[0.08] dark:ring-white/[0.1] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.5)]">
        {/* 입력 */}
        <div className="flex items-center gap-3 lg:gap-4 px-4 lg:px-6 h-14 lg:h-[72px] border-b border-black/[0.06] dark:border-white/[0.08]">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="w-5 h-5 lg:w-6 lg:h-6 text-ink-muted shrink-0" aria-hidden>
            <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t('cmdkPlaceholder')}
            className="flex-1 min-w-0 bg-transparent outline-none text-[16px] lg:text-[21px] text-ink-strong placeholder:text-ink-muted"
            autoComplete="off"
            spellCheck={false}
          />
          {loading && <span className="text-[12px] lg:text-[14px] text-ink-muted shrink-0">{t('cmdkSearching')}</span>}
          {/* 닫기 — 어르신도 알아보도록 'esc' 글자 대신 X (키 안내는 PC 푸터에 그대로) */}
          <button
            type="button"
            onClick={close}
            className="shrink-0 -mr-1.5 inline-flex items-center justify-center w-10 h-10 lg:w-11 lg:h-11 rounded-full text-ink-muted hover:text-ink-strong hover:bg-black/[0.05] dark:hover:bg-white/[0.08] active:scale-95 transition"
            aria-label={t('cmdkClose')}
            title={t('cmdkClose')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" className="w-6 h-6 lg:w-7 lg:h-7" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        {/* 결과 */}
        <div ref={listRef} className="max-h-[min(64dvh,560px)] lg:max-h-[calc(94dvh-6dvh-120px)] overflow-y-auto py-2 lg:py-3">
          {/* ── 첫 화면: 최근 칩 한 줄 → (PC) 왼쪽 많이 찾는 순위 | 오른쪽 메뉴에 없는 곳 + 이렇게도 찾아요 ── */}
          {!debounced && recentRows.length > 0 && (
            <div className="flex items-center gap-2 px-4 lg:px-6 pb-3 lg:pb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
              <span className="shrink-0 text-[12.5px] lg:text-[14px] font-bold text-ink-muted">{t('cmdkBadgeRecent')}</span>
              <div className="flex-1 min-w-0 flex items-center gap-1.5 lg:gap-2 overflow-x-auto lg:flex-wrap no-scrollbar">
                {recentRows.map(({ row, idx }) => {
                  if (row.kind !== 'recent') return null
                  return (
                    <span key={row.id} className={`cmdk-chip${idx === cursor ? ' is-active' : ''}`} style={{ animationDelay: `${Math.min(idx, 6) * 35}ms` }}>
                      <button type="button" data-idx={idx} onMouseEnter={() => hover(row, idx)} onClick={() => run(row)} className="cmdk-chip-label">{row.item.label}</button>
                      <button
                        type="button"
                        onClick={() => { removeRecent(row.item.id); setRecentVersion((v) => v + 1) }}
                        className="cmdk-chip-x"
                        aria-label={`${row.item.label} ${t('cmdkRecentRemove')}`}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" className="w-3 h-3" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
                      </button>
                    </span>
                  )
                })}
              </div>
              <button type="button" onClick={() => { clearRecent(); setRecentVersion((v) => v + 1) }} className="shrink-0 text-[12.5px] lg:text-[14px] font-semibold text-ink-muted hover:text-brand">
                {t('cmdkRecentClearAll')}
              </button>
            </div>
          )}
          {/* 모바일 — 이렇게도 찾아요 한 줄(가로로 넘김). PC 는 오른쪽 칸 아래에 종류별로 */}
          {!debounced && (
            <div className="flex lg:hidden items-center gap-2 px-4 py-2.5 border-b border-black/[0.06] dark:border-white/[0.08]">
              <span className="shrink-0 text-[12.5px] font-bold text-ink-muted">{t('cmdkHintTitle')}</span>
              <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {hintGroups.flatMap((g) => g.words.slice(0, 1)).concat(hintGroups.flatMap((g) => g.words.slice(1))).map(hintChip)}
              </div>
            </div>
          )}
          {!debounced && (
            <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)]">
              {/* 많이 찾는 — 최근 7일 연 사람 수. 덜 모였으면 "자주 찾는"(숫자 없이) */}
              <div className="min-w-0 px-2 lg:px-4 pt-3 lg:pt-4 pb-2 lg:border-r border-black/[0.06] dark:border-white/[0.08]">
                {paneTitle(ranked ? t('cmdkPopularTitle') : t('cmdkFrequentTitle'), ranked ? t('cmdkPopularSub') : undefined)}
                <div
                  className="grid grid-cols-2 lg:grid-cols-1 gap-x-1"
                  // 자리 바꿈 거리 = 한 줄 높이 × 칸 수. 줄 높이는 글자 크기 설정마다 달라 처음 그릴 때 잰다
                  ref={(el) => { const first = el?.firstElementChild as HTMLElement | null; if (el && first) el.style.setProperty('--cmdk-row-h', `${first.offsetHeight}px`) }}
                >
                  {popularRows.map(({ row, idx }) => {
                    if (row.kind !== 'popular') return null
                    const n = popularRows.length
                    // 순위 발표 — 아래 줄부터 떠오르고 1위는 마지막에. 순위 없는 "자주 찾는"은 위에서부터 차례로
                    const delay = row.rank === 0 ? (idx - (popularRows[0]?.idx ?? 0)) * 35
                      : row.rank === 1 ? (n - 1) * INTRO_STEP + INTRO_FIRST_BEAT
                      : (n - row.rank) * INTRO_STEP
                    // 자리 바꿈 — 오른 줄은 어제 자리(아래)에서, 내린 줄은 위에서 지금 자리로 온다. 목록 밖으로는 안 나가게 자른다
                    const shift = introDone || row.rank === 0 || !hasTrendBaseline ? 0
                      : row.trend === 'up' ? Math.min(row.delta, n - row.rank)
                      : row.trend === 'down' ? -Math.min(row.delta, row.rank - 1)
                      : 0
                    // 숫자 칸은 제자리, 이름만 미끄러진다(순위표 숫자가 섞여 보이지 않게)
                    const move = shift > 0 ? ' cmdk-rank-label--from-below' : shift < 0 ? ' cmdk-rank-label--from-above' : ''
                    return (
                      <button
                        key={row.id}
                        type="button"
                        data-idx={idx}
                        onMouseEnter={() => hover(row, idx)}
                        onClick={() => run(row)}
                        className={`cmdk-rank${introDone ? '' : ' cmdk-rank--intro'}${shift ? ' cmdk-rank--moved' : ''}${idx === cursor ? ' is-active' : ''}`}
                        style={{ animationDelay: `${delay}ms` }}
                      >
                        {row.rank > 0
                          ? <span className={`cmdk-rank-no${row.rank <= 3 ? ' is-top' : ''}${row.rank === 1 ? ' is-first' : ''}`} style={{ animationDelay: `${delay}ms` }}>{row.rank}</span>
                          : <span className="cmdk-rank-no text-ink-muted">{row.entry ? entryIcon(row.entry, 'w-[18px] h-[18px]') : null}</span>}
                        <span className="flex-1 min-w-0 flex">
                          <span className={`cmdk-rank-label${move}`} style={shift ? { ['--cmdk-shift' as string]: Math.abs(shift) } : undefined}>{row.label}</span>
                        </span>
                        {row.rank > 0 && hasTrendBaseline && trendMark(row.trend, row.delta)}
                      </button>
                    )
                  })}
                </div>
              </div>
              {/* 오른쪽 — 메뉴에 없는 곳(이름+한 줄 설명) 그리고 PC 에선 그 아래 이렇게도 찾아요 */}
              <div className="min-w-0 px-2 lg:px-4 pt-3 lg:pt-4 pb-2 border-t lg:border-t-0 border-black/[0.06] dark:border-white/[0.08]">
                {paneTitle(t('cmdkOffMenuTitle'), t('cmdkOffMenuSub'))}
                <div className="grid grid-cols-2 gap-x-1 lg:gap-x-2">
                  {menuRows.map(({ row, idx }) => {
                    if (row.kind !== 'menu') return null
                    const entry = row.entry
                    return (
                      <button
                        key={row.id}
                        type="button"
                        data-idx={idx}
                        onMouseEnter={() => hover(row, idx)}
                        onClick={() => run(row)}
                        className={`cmdk-menu${idx === cursor ? ' is-active' : ''}`}
                      >
                        <span className="cmdk-menu-icon">{entryIcon(entry, 'w-[18px] h-[18px] lg:w-5 lg:h-5')}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{ko ? entry.label.ko : entry.label.en}</span>
                          <span className="cmdk-menu-desc hidden lg:block truncate">{ko ? entry.desc.ko : entry.desc.en}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
                <div className="hidden lg:block mt-3 pt-4 border-t border-black/[0.06] dark:border-white/[0.08]">
                  {paneTitle(t('cmdkHintTitle'))}
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 px-2 pb-1">
                    {hintGroups.map((g) => (
                      <div key={g.label} className="flex items-center gap-2.5 min-w-0">
                        <span className="shrink-0 w-[68px] text-[13px] font-bold text-ink-muted">{g.label}</span>
                        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">{g.words.map(hintChip)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
          {/* 검색 결과 — 결과가 많으면 PC 에서 두 단(그룹은 쪼개지 않음, 읽는 순서 = ↑↓ 순서) */}
          {debounced && (
            <div className={twoCol ? 'lg:columns-2 lg:gap-x-3 lg:px-3' : 'lg:px-3'}>
              {groups.map((g) => (
                <div key={g.label + g.items[0].idx} className="px-2 lg:px-0 break-inside-avoid">
                  {sectionTitle(g.label)}
                  {g.items.map((x) => renderRow(x.row, x.idx))}
                </div>
              ))}
            </div>
          )}
          {debounced && rows.length === 1 && !loading && (
            <p className="px-5 lg:px-7 pt-1 pb-2 text-[12.5px] lg:text-[15px] text-ink-muted">{t('cmdkNoResult')}</p>
          )}
        </div>

        {/* 푸터 — 키 안내 (PC) */}
        <div className="hidden sm:flex items-center gap-4 lg:gap-6 px-4 lg:px-6 h-9 lg:h-12 border-t border-black/[0.06] dark:border-white/[0.08] text-[11.5px] lg:text-[14px] text-ink-muted">
          <span className="inline-flex items-center gap-1"><span className="cmdk-kbd">↑</span><span className="cmdk-kbd">↓</span>{t('cmdkNav')}</span>
          <span className="inline-flex items-center gap-1"><span className="cmdk-kbd">↵</span>{t('cmdkSelect')}</span>
          <span className="inline-flex items-center gap-1"><span className="cmdk-kbd">esc</span>{t('cmdkClose')}</span>
          <span className="ml-auto inline-flex items-center gap-1"><span className="cmdk-kbd">{isMacLike() ? '⌘' : 'Ctrl'}</span><span className="cmdk-kbd">K</span></span>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default CommandPalette
