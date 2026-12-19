import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLanguage } from '../../../contexts/LanguageContext'
import { useAuth } from '../../../hooks/useAuth'
import { useModalBackButton } from '../../../hooks/useModalBackButton'
import type { BibleBook } from '../../../types/bible'
import SearchBookCard from './SearchBookCard'
import BookQuickPicker from './BookQuickPicker'
import SearchVerseCard from './SearchVerseCard'
import SearchGlossaryCard from './SearchGlossaryCard'
import { safeStorage } from '../../../utils/safeStorage'
import { useVoiceSearch } from './search/useVoiceSearch'
import { useBibleSearchModel } from './search/useBibleSearchModel'
import type { SearchScope } from './search/resultShaping'
import { SearchEventRows, SearchEventTopCard, SearchKindTabs, SearchPlaceRows } from './search/SearchLocalResults'
import type { SearchKind } from './search/SearchLocalResults'
import type { EventRef } from './search/searchIndex'
import SearchMindAnswer from './search/SearchMindAnswer'
import SearchVerseGroups from './search/SearchVerseGroups'
import SearchExploreHome from './search/SearchExploreHome'
import { texts } from './search/searchTexts'
import { VoiceInkGlyph } from './search/VoiceInkGlyph'
import '../styles/search.css'

type VerseView = 'list' | 'book'

const RECENT_SEARCHES_KEY = 'bible_recent_searches'
const VERSE_VIEW_KEY = 'bible_search_verse_view'
const MAX_RECENT_SEARCHES = 8
const PLACEHOLDER_ROTATE_MS = 3500
/** 숫자 없는 검색어는 타이핑을 멈추면 Enter 없이 바로 찾는다 */
const LIVE_SEARCH_MS = 400
/** '전체' 보기에서 사건·지명은 몇 줄만 — 나머지는 종류 칩으로 */
const EVENT_PREVIEW = 3
const PLACE_PREVIEW = 2

const loadRecentSearches = (): string[] => {
  const parsed = safeStorage.getJson(RECENT_SEARCHES_KEY)
  return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []
}

// 저장 실패(사파리 시크릿 모드 등)는 무시 — 검색 자체에는 영향 없음
const persistRecentSearches = (keywords: string[]) => {
  safeStorage.setJson(RECENT_SEARCHES_KEY, keywords)
}

const isScope = (v: string | null): v is SearchScope => v === 'ALL' || v === 'OLD' || v === 'NEW'

const BibleSearch = () => {
  const { language } = useLanguage()
  const { isLoggedIn } = useAuth()
  const loggedIn = isLoggedIn()
  const navigate = useNavigate()
  // 검색어·범위는 URL(?q=&scope=)을 원본으로 삼는다. 결과를 눌러 장으로 갔다가
  // 뒤로 오면 이 컴포넌트가 다시 마운트되는데, 로컬 state만 쓰면 입력창이 비어
  // 방금 보던 결과를 잃는다. URL에 남겨 두면 복원되고 링크 공유도 된다.
  // (결과 데이터는 React Query에 24시간 캐시되어 있어 복원 즉시 그려진다)
  const [searchParams, setSearchParams] = useSearchParams()
  const initialQuery = searchParams.get('q')?.trim() ?? ''
  const initialScopeParam = searchParams.get('scope')
  const [searchKeyword, setSearchKeyword] = useState(initialQuery)
  const [searchQuery, setSearchQuery] = useState(initialQuery)
  const [recentSearches, setRecentSearches] = useState<string[]>(loadRecentSearches)
  const [scope, setScopeState] = useState<SearchScope>(
    isScope(initialScopeParam) ? initialScopeParam : 'ALL'
  )
  // 책별 분포 칩으로 고른 책 — 키워드 검색을 그 책으로 좁힌다(서버 필터). null = 전체
  const [bookFilter, setBookFilterState] = useState<number | null>(() => {
    const n = Number(searchParams.get('book'))
    return n >= 1 && n <= 66 ? n : null
  })

  // URL 동기화 — 입력마다 히스토리가 쌓이지 않도록 replace. tab= 등 다른 파라미터는 보존
  const syncUrl = (q: string, sc: SearchScope, book: number | null) => {
    setSearchParams(
      prev => {
        const next = new URLSearchParams(prev)
        if (q) next.set('q', q)
        else next.delete('q')
        if (sc !== 'ALL') next.set('scope', sc)
        else next.delete('scope')
        if (book) next.set('book', String(book))
        else next.delete('book')
        return next
      },
      { replace: true }
    )
  }
  // 범위를 바꾸면 책 선택은 푼다 — 고른 책이 새 범위 밖일 수 있고, 분포 자체가 달라진다
  const setScope = (sc: SearchScope) => {
    setScopeState(sc)
    setBookFilterState(null)
    syncUrl(searchQuery, sc, null)
  }
  const setBookFilter = (book: number | null) => {
    setBookFilterState(book)
    syncUrl(searchQuery, scope, book)
  }
  // 결과 종류 칩(전체·절·사건·지명) — 검색어가 바뀌면 '전체'로 돌아간다(이펙트 없이 검색어와 묶어 둔다)
  const [kindState, setKindState] = useState<{ q: string; kind: SearchKind }>({ q: initialQuery, kind: 'all' })
  const kind: SearchKind = kindState.q === searchQuery ? kindState.kind : 'all'
  const setKind = (k: SearchKind) => setKindState({ q: searchQuery, kind: k })
  // 절 결과 보기 방식 — 기기별로 기억한다
  const [verseView, setVerseViewState] = useState<VerseView>(() =>
    safeStorage.get(VERSE_VIEW_KEY) === 'book' ? 'book' : 'list'
  )
  const setVerseView = (v: VerseView) => {
    setVerseViewState(v)
    safeStorage.set(VERSE_VIEW_KEY, v)
  }
  const liveTimerRef = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(liveTimerRef.current), [])
  const [placeholderIndex, setPlaceholderIndex] = useState(0)
  // 책 퀵 피커가 열려 있으면 그 트리거가 된 책의 book_number, 닫혀 있으면 null
  const [pickerFor, setPickerFor] = useState<number | null>(null)
  // PC 우측 레일 책별 분포 — 기본은 많은 순 상위 몇 권만, 펼치면 전부
  const [distExpanded, setDistExpanded] = useState(false)
  // 결과 목록 끝에 두는 무한 스크롤 감지용 센티널
  const sentinelRef = useRef<HTMLDivElement | null>(null)
  // 검색창 높이 → --search-form-h. PC 결과 화면에서 sticky 검색창 바로 아래에 우측 레일을 붙인다
  // ('가' 배율·입력 칩 줄에 따라 높이가 달라져 고정값을 못 쓴다). offsetHeight 는 zoom 안 레이아웃 px
  const formRef = useRef<HTMLFormElement | null>(null)
  useEffect(() => {
    const form = formRef.current
    const section = form?.parentElement
    if (!form || !section || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => section.style.setProperty('--search-form-h', `${form.offsetHeight}px`))
    ro.observe(form)
    return () => ro.disconnect()
  }, [])

  const t = texts[language]

  // 서버 질의·로컬 색인·사전·상황 매칭을 화면이 그릴 값으로 정리하는 데이터 모델.
  // 판단 규칙은 search/queryInterpretation·resultShaping 의 순수 함수(테스트 있음)에 있다
  const {
    searchLoading,
    searchError,
    refetchSearch,
    searchStale,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    searchResults,
    loadedVerses,
    glossaryEntry,
    cardContexts,
    allBooks,
    trimmedQuery,
    placeHits,
    events,
    places,
    hasLocal,
    situationMatch,
    fuzzyBook,
    booksToShow,
    scopedBooks,
    scopedVerses,
    nameByNumber,
    shownTotal,
    hasAnyResult,
    queryTooShort,
    resultsHeading,
    noticeText,
    bookCounts,
    bookCountsTotal,
    showBookChips,
    typeahead,
    previewBook,
    previewCh,
    versePreview,
    highlightPattern,
    topEvent,
    previewEvents,
    strongLocal,
    canGroup,
    didYouMean,
  } = useBibleSearchModel({ searchQuery, searchKeyword, scope, bookFilter, language, loggedIn, t })

  // 롤링 플레이스홀더 — 입력이 비어 있는 동안 검색 예시를 순차적으로 보여준다
  useEffect(() => {
    if (searchKeyword) return
    const id = setInterval(
      () => setPlaceholderIndex(i => (i + 1) % t.placeholderExamples.length),
      PLACEHOLDER_ROTATE_MS
    )
    return () => clearInterval(id)
  }, [searchKeyword, t.placeholderExamples.length])

  const saveRecentSearch = (keyword: string) => {
    setRecentSearches(prev => {
      const next = [keyword, ...prev.filter(k => k !== keyword)].slice(0, MAX_RECENT_SEARCHES)
      persistRecentSearches(next)
      return next
    })
  }

  const removeRecentSearch = (keyword: string) => {
    setRecentSearches(prev => {
      const next = prev.filter(k => k !== keyword)
      persistRecentSearches(next)
      return next
    })
  }

  const clearRecentSearches = () => {
    setRecentSearches([])
    persistRecentSearches([])
  }

  const runSearch = (keyword: string) => {
    const q = keyword.trim()
    if (!q) return
    window.clearTimeout(liveTimerRef.current)
    setSearchKeyword(q)
    setSearchQuery(q)
    // 백엔드가 2글자 미만을 거부하므로 한 글자는 최근 검색어에 쌓지 않는다
    if (q.length >= 2) saveRecentSearch(q)
    // 새 검색어의 분포는 다르므로 책 선택은 푼다(같은 검색어 재실행도 전체로 되돌린다)
    setBookFilterState(null)
    syncUrl(q, scope, null)
  }

  const handleSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    runSearch(searchKeyword)
  }

  // 즉시 검색 — 숫자 없는 검색어는 타이핑을 멈추면 Enter 없이 결과를 펼친다.
  // 장·절("요 3:16")은 쓰는 도중엔 뜻이 계속 바뀌므로 아래 바로 가기 제안으로 대신하고 Enter 로 찾는다.
  // 최근 검색어에는 쌓지 않는다(타이핑 중간 글자가 쌓이므로) — Enter·결과 열기 때만 저장
  const scheduleLiveSearch = (value: string) => {
    window.clearTimeout(liveTimerRef.current)
    const q = value.trim()
    if (q.length < 2 || /\d/.test(q)) return
    liveTimerRef.current = window.setTimeout(() => {
      setSearchQuery(q)
      setBookFilterState(null)
      syncUrl(q, scope, null)
    }, LIVE_SEARCH_MS)
  }

  const clearSearch = () => {
    window.clearTimeout(liveTimerRef.current)
    setSearchKeyword('')
    setSearchQuery('')
    setBookFilterState(null)
    syncUrl('', scope, null)
  }

  // 검색 결과 화면에서 브라우저/안드로이드 뒤로가기 → 페이지 이탈 대신 검색 시작 화면으로 복귀
  useModalBackButton(clearSearch, !!searchQuery)

  const goToChapter = (bookNumber: number, chapter: number, verse?: number) => {
    // 즉시 검색으로 뜬 결과를 열었으면 그 검색어도 최근 검색어로 남긴다
    const q = searchQuery.trim()
    if (q.length >= 2) saveRecentSearch(q)
    // 현재 URL이 이미 같은 책·장이어도(예: 나훔 2장을 읽다가 검색에서 다시 나훔 2장 클릭)
    // 읽기 화면으로 전환되도록 재진입 신호를 state로 함께 넘긴다.
    // 절 결과에서 왔으면 ?verse=N — 읽기 화면이 그 절로 스크롤·하이라이트한다(장 첫머리에 떨구지 않는다)
    const search = verse && verse > 0 ? `?verse=${verse}` : ''
    navigate(`/bible/${bookNumber}/${chapter}${search}`, {
      state: { chapterNav: new Date().getTime() },
    })
  }

  const openEventRef = (r: EventRef) => goToChapter(r.b, r.c, r.v)

  // 음성 검색 — 말하는 동안 받아 적고, 말을 마치면 바로 찾는다
  const voice = useVoiceSearch(language, text => setSearchKeyword(text), text => runSearch(text))

  // 퀵 피커에서 책 선택 — 타이핑 없이 그 책의 장 그리드로 바로 전환.
  // 검색 행위가 아니라 탐색이므로 최근 검색어에는 쌓지 않는다.
  const handlePickBook = (book: BibleBook) => {
    setPickerFor(null)
    setSearchKeyword(book.book_name_ko)
    setSearchQuery(book.book_name_ko)
    // 현재 범위 필터에 걸러져 방금 고른 책이 안 보이는 일이 없게
    const nextScope: SearchScope =
      scope !== 'ALL' && book.testament !== scope ? 'ALL' : scope
    if (nextScope !== scope) setScopeState(nextScope)
    setBookFilterState(null)
    syncUrl(book.book_name_ko, nextScope, null)
  }

  const renderVerseText = (text: string) => {
    if (!highlightPattern) return text
    // 캡처 그룹 split — 홀수 인덱스가 매칭 조각
    return text
      .split(highlightPattern)
      .map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="verse-keyword-hl">
            {part}
          </mark>
        ) : (
          part
        )
      )
  }

  const currentPlaceholder = t.placeholderExamples[placeholderIndex % t.placeholderExamples.length]

  // 무한 스크롤 — 결과 목록 끝의 센티널이 보이면 다음 페이지를 이어 받는다
  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasNextPage || isFetchingNextPage) return
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0]?.isIntersecting) fetchNextPage()
      },
      { rootMargin: '240px' } // 바닥에 닿기 전에 미리 채워 끊김을 줄인다
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, loadedVerses.length])

  // 최근 검색어 칩 그룹 — 모바일 시작 화면·PC 시작 화면(히어로)·PC 결과 레일이 같은 마크업을 쓴다
  const recentGroup = recentSearches.length > 0 && (
    <div className="search-chip-group">
      <div className="search-chip-group-header">
        <span>{t.recentSearches}</span>
        <button type="button" className="search-chip-clear" onClick={clearRecentSearches}>
          {t.clearAll}
        </button>
      </div>
      <div className="search-chip-list">
        {recentSearches.map(kw => (
          <span key={kw} className="search-chip">
            <button type="button" className="search-chip-label" onClick={() => runSearch(kw)}>
              {kw}
            </button>
            <button
              type="button"
              className="search-chip-remove"
              aria-label={`${t.removeRecent}: ${kw}`}
              onClick={() => removeRecentSearch(kw)}
            >
              <span className="material-icons-round">close</span>
            </button>
          </span>
        ))}
      </div>
    </div>
  )

  // 최근 검색어·추천 키워드 칩 그룹 — PC 결과 화면 우측 레일
  const suggestionGroups = (
    <>
      {recentGroup}

      <div className="search-chip-group">
        <div className="search-chip-group-header">
          <span>{t.recommendedKeywords}</span>
        </div>
        <div className="search-chip-list">
          {t.suggestedKeywords.map(kw => (
            <button
              key={kw}
              type="button"
              className="search-chip search-chip--suggest"
              onClick={() => runSearch(kw)}
            >
              {kw}
            </button>
          ))}
        </div>
      </div>
    </>
  )

  // 범위 버튼 — 모바일은 입력창 아래 칩 줄, PC는 입력창 안 세그먼트. 같은 radiogroup 을 두 자리에 그린다
  const scopeButtons = (className: string) =>
    (['ALL', 'OLD', 'NEW'] as const).map(sc => (
      <button
        key={sc}
        type="button"
        role="radio"
        aria-checked={scope === sc}
        className={`${className}${scope === sc ? ` ${className}--active` : ''}`}
        onClick={() => setScope(sc)}
      >
        {sc === 'ALL' ? t.scopeAll : sc === 'OLD' ? t.scopeOld : t.scopeNew}
        {/* 포커스 테두리 — 검색창과 같은 잉크 붓선(필터는 검색창 .search-ink 의 defs 를 함께 쓴다) */}
        <svg className="search-ink search-ink--seg" aria-hidden="true">
          <rect className="search-ink-main" x="0" y="0" width="100%" height="100%" rx="9" filter="url(#bible-search-ink-seg-a)" />
          <rect className="search-ink-echo" x="0" y="0" width="100%" height="100%" rx="9" filter="url(#bible-search-ink-seg-b)" />
        </svg>
      </button>
    ))

  const isHome = !searchQuery

  const verseViewShown: VerseView = canGroup ? verseView : 'list'

  // PC 레일 분포 막대 — 가장 많은 책 기준 비율
  const distMax = bookCounts[0]?.count ?? 1
  const DIST_COLLAPSED = 8
  const distShown = distExpanded ? bookCounts : bookCounts.slice(0, DIST_COLLAPSED)

  return (
    <div className="bible-search-section">
      {/* lg+ 제목·검색창은 시작 화면과 결과 화면이 같은 틀 — 2단 래퍼 밖(위)에 두어 결과 화면에서
          우측 레일이 생겨도 검색창 폭·위치·모양이 그대로다(검색 전후로 화면이 덜컥 바뀌지 않게) */}
      <h2 className="search-hero-title hidden lg:block">{t.heroTitle}</h2>
      <form ref={formRef} onSubmit={handleSearch} className={`search-form${isHome ? ' search-form--hero' : ''}`}>
        {/* 감싸는 틀 — 잉크 테두리 SVG 가 입력창(overflow:hidden) 밖으로 번져도 잘리지 않게 형제로 둔다 */}
        <div className="search-input-shell">
        <div className="search-input-wrapper">
          {/* 돋보기 — 테두리와 같은 잉크 붓선(진한 획 + 옅은 메아리 획, 가장자리 떨림) */}
          <svg className="search-ink-glyph" viewBox="0 0 24 24" aria-hidden="true">
            <defs>
              <filter id="bible-search-glyph-ink" x="-20%" y="-20%" width="140%" height="140%">
                <feTurbulence type="fractalNoise" baseFrequency="0.22" numOctaves="2" seed="5" result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale="1.4" xChannelSelector="R" yChannelSelector="G" />
              </filter>
              <filter id="bible-search-glyph-echo" x="-20%" y="-20%" width="140%" height="140%">
                <feTurbulence type="fractalNoise" baseFrequency="0.3" numOctaves="2" seed="11" result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale="1.8" xChannelSelector="R" yChannelSelector="G" />
              </filter>
            </defs>
            <g filter="url(#bible-search-glyph-ink)">
              <path className="search-ink-glyph__main" d="M10.4 3.6c3.9-.2 6.9 2.8 6.8 6.6-.1 3.8-3.1 6.7-6.8 6.6-3.7-.1-6.6-3.1-6.6-6.8.1-3.4 2.6-6.1 5.9-6.4" />
              <path className="search-ink-glyph__handle" d="M15.4 15.3l5 5.1" />
            </g>
            <path className="search-ink-glyph__echo" filter="url(#bible-search-glyph-echo)" d="M8.6 4.3c-2.6.9-4.3 3.3-4.2 6.1" />
          </svg>
          <div className={`search-input-area${voice.supported ? ' search-input-area--voice' : ''}`}>
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => {
                setSearchKeyword(e.target.value)
                // 입력을 모두 지우면 결과도 접고 검색 시작 화면(최근/추천 키워드)으로
                if (e.target.value === '') {
                  window.clearTimeout(liveTimerRef.current)
                  setSearchQuery('')
                  setBookFilterState(null)
                  syncUrl('', scope, null)
                } else {
                  scheduleLiveSearch(e.target.value)
                }
              }}
              aria-label={t.searchAria}
              enterKeyHint="search"
              className="search-input"
            />
            {(searchKeyword || searchQuery) && (
              <button
                type="button"
                className="search-clear-button"
                aria-label={t.clearSearch}
                onClick={clearSearch}
              >
                <span className="material-icons-round">close</span>
              </button>
            )}
            {voice.supported && (!searchKeyword || voice.listening) && (
              <button
                type="button"
                className={`search-voice-button${voice.listening ? ' search-voice-button--on' : ''}`}
                aria-label={voice.listening ? t.voiceStop : t.voiceStart}
                aria-pressed={voice.listening}
                onClick={voice.toggle}
              >
                <VoiceInkGlyph listening={voice.listening} />
              </button>
            )}
            {!searchKeyword && (
              <span
                key={placeholderIndex % t.placeholderExamples.length}
                className="search-placeholder-rolling"
                aria-hidden="true"
              >
                {currentPlaceholder}
              </span>
            )}
          </div>
          {/* PC — 범위를 입력창 안 세그먼트로(좁은 zoom 폭에선 아래 모바일 칩 줄이 대신한다) */}
          <div className="search-scope-seg hidden lg:flex zoom-narrow-hide" role="radiogroup" aria-label={t.scopeLabel}>
            {scopeButtons('search-scope-seg__btn')}
          </div>
        </div>
          {/* 포커스 테두리 — 붓으로 한 번, 옅게 한 번 더 그은 잉크 선(/groups 검색창과 같은 문법, 가장자리 떨림은 feDisplacementMap) */}
          <svg className="search-ink" aria-hidden="true">
            <defs>
              <filter id="bible-search-ink-a" x="-4%" y="-30%" width="108%" height="160%">
                <feTurbulence type="fractalNoise" baseFrequency="0.035 0.11" numOctaves="2" seed="7" result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" />
              </filter>
              <filter id="bible-search-ink-b" x="-4%" y="-30%" width="108%" height="160%">
                <feTurbulence type="fractalNoise" baseFrequency="0.05 0.16" numOctaves="2" seed="13" result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale="4.2" xChannelSelector="R" yChannelSelector="G" />
              </filter>
              {/* 범위 버튼용 — 작은 알약이라 떨림을 절반쯤으로(같은 세기면 타원처럼 일그러져 보인다) */}
              <filter id="bible-search-ink-seg-a" x="-6%" y="-20%" width="112%" height="140%">
                <feTurbulence type="fractalNoise" baseFrequency="0.06 0.12" numOctaves="2" seed="7" result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale="1.5" xChannelSelector="R" yChannelSelector="G" />
              </filter>
              <filter id="bible-search-ink-seg-b" x="-6%" y="-20%" width="112%" height="140%">
                <feTurbulence type="fractalNoise" baseFrequency="0.08 0.16" numOctaves="2" seed="13" result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale="2" xChannelSelector="R" yChannelSelector="G" />
              </filter>
            </defs>
            <rect className="search-ink-main" x="0" y="0" width="100%" height="100%" rx="16" filter="url(#bible-search-ink-a)" />
            <rect className="search-ink-echo" x="0" y="0" width="100%" height="100%" rx="16" filter="url(#bible-search-ink-b)" />
          </svg>
        </div>

        {typeahead.length > 0 && (
          <div className="search-typeahead" role="group" aria-label={t.jumpTo}>
            <span className="search-typeahead-label">{t.jumpTo}</span>
            {typeahead.map(item => (
              <button
                key={item.query}
                type="button"
                className="search-chip search-chip--suggest"
                onClick={() => runSearch(item.query)}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        {versePreview.length > 0 && previewBook && (
          <div className="search-typeahead search-typeahead--verses" role="group" aria-label={t.versePreview}>
            <span className="search-typeahead-label">{t.versePreview}</span>
            {versePreview.map(v => (
              <button
                key={v.id}
                type="button"
                className="search-verse-jump"
                onClick={() => {
                  saveRecentSearch(`${previewBook.book_name_ko} ${previewCh}:${v.verse}`)
                  goToChapter(previewBook.book_number, previewCh, v.verse)
                }}
              >
                <b>
                  {previewBook.book_name_ko} {previewCh}:{v.verse}
                </b>
                <span>{v.text}</span>
              </button>
            ))}
          </div>
        )}

        {/* 모바일 — 입력창 아래 세그먼트(PC 는 입력창 안). 범위는 보조 기능이라 칩보다 조용한 톤 */}
        <div
          className="search-scope-filter search-scope-seg lg:hidden zoom-narrow-show-flex"
          role="radiogroup"
          aria-label={t.scopeLabel}
        >
          {scopeButtons('search-scope-seg__btn')}
        </div>
      </form>

      {/* 결과 화면: 본문 + 우측 레일(책별 분포·최근·추천) — 레일 덕분에 결과를 보는 중에도
          다른 책으로 좁히거나 최근 검색어로 갈아탈 수 있다. 모바일에선 이 래퍼가 그냥 스택 */}
      <div className="lg:flex lg:items-start lg:gap-6">
      <div className="lg:flex-1 lg:min-w-0">
      {/* 시작 화면(모바일·PC 공통) — 설교 본문·최근 검색어·마음·이야기 + 주제별 말씀.
          결과를 보는 중엔 최근·추천 칩이 PC 우측 레일로 옮겨 간다 */}
      {isHome && (
        <div className="search-hero">
          {language === 'ko' ? (
            <SearchExploreHome onSearch={runSearch} onOpen={goToChapter} recent={recentGroup} />
          ) : (
            recentGroup
          )}
          <section className="search-chip-group">
            <div className="search-chip-group-header">
              <span>{t.topicsTitle}</span>
            </div>
            <div className="search-topics">
              {t.topics.map(topic => (
                // 카드 = 주제어 검색, 오른쪽 위 참조 = 대표 구절로 바로 이동(버튼 중첩을 피해 형제로 겹쳐 둔다)
                <div key={topic.word} className="search-topic">
                  <button type="button" className="search-topic__main" onClick={() => runSearch(topic.word)}>
                    <span className="search-topic__word">{topic.word}</span>
                    {topic.text && <span className="search-topic__text">{topic.text}</span>}
                  </button>
                  <button
                    type="button"
                    className="search-topic__ref"
                    aria-label={t.topicOpen(topic.ref)}
                    onClick={() => goToChapter(topic.book, topic.chapter, topic.verse)}
                  >
                    {topic.ref}
                    <span className="material-icons-round" aria-hidden="true">chevron_right</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 결과 종류 칩 — 사건·지명이 함께 잡힐 때만. 검색창 바로 아래(Spotify·Apple Music 검색 문법) */}
      {searchQuery && hasLocal && booksToShow.length === 0 && (
        <SearchKindTabs
          kind={kind}
          onChange={setKind}
          verseCount={searchResults && !searchStale ? shownTotal : null}
          eventCount={events.length}
          placeCount={places.length}
          lang={language}
        />
      )}

      {/* 최상위 결과 — 사전 표제어("모세", "바리새인")가 먼저, 아니면 사건 이름 그 자체("오병이어").
          절 결과가 0건("삼위일체")이어도 뜻은 답한다 */}
      {searchQuery && kind === 'all' && (
        glossaryEntry ? (
          <SearchGlossaryCard
            entry={glossaryEntry}
            mapPlaceId={glossaryEntry.type === 'place' && placeHits?.exact ? places[0]?.id : undefined}
          />
        ) : topEvent ? (
          <SearchEventTopCard event={topEvent} onOpen={openEventRef} lang={language} />
        ) : null
      )}

      {/* 마음으로 찾기 — "요즘 불안해요" → 상황별 성구 */}
      {searchQuery && kind === 'all' && situationMatch && (
        <SearchMindAnswer key={situationMatch.category.id} match={situationMatch} onOpenVerse={goToChapter} />
      )}

      {kind === 'event' ? (
        <SearchEventRows events={events} onOpen={openEventRef} lang={language} />
      ) : kind === 'place' ? (
        <SearchPlaceRows places={places} lang={language} />
      ) : (
      <>
      {/* '전체' — 검색어가 사건 제목·지명 머리와 맞으면(모세·홍해·여리고) 절보다 위에 몇 줄.
          본문 낱말에 가까운 검색어("은혜")는 절이 먼저고, 사건·지명은 종류 칩으로만 연다 */}
      {kind === 'all' && strongLocal && (
        <div className="search-local">
          <SearchEventRows
            events={previewEvents}
            limit={EVENT_PREVIEW}
            onOpen={openEventRef}
            onShowAll={() => setKind('event')}
            lang={language}
          />
          <SearchPlaceRows places={places} limit={PLACE_PREVIEW} onShowAll={() => setKind('place')} lang={language} />
        </div>
      )}

      {searchError && !hasAnyResult ? (
        <div className="no-results" role="alert">
          <span className="material-icons-round">cloud_off</span>
          <p>{t.searchFailed}</p>
          <p className="no-results-hint">{t.searchFailedHint}</p>
          <button type="button" className="search-retry-button" onClick={() => refetchSearch()}>
            <span className="material-icons-round" aria-hidden="true">refresh</span>
            {t.retry}
          </button>
        </div>
      ) : searchLoading ? (
        <div className="loading-spinner">
          <span className="material-icons-round spinning">refresh</span>
        </div>
      ) : scopedBooks.length > 0 ? (
        // 책 단독 검색 → 매칭된 모든 책 카드 + 장 그리드 (예: "고린" → 전·후서).
        // 장 그리드가 5열 고정이라 폭을 다 주면 칸이 늘어진다 — 읽기 폭으로 묶는다
        <div className={`search-book-list${scopedBooks.length > 1 ? ' search-book-list--multi' : ' lg:max-w-[680px]'}`}>
          {noticeText && (
            <p className="search-notice" role="status">
              <span className="material-icons-round" aria-hidden="true">info</span>
              {noticeText}
            </p>
          )}
          {fuzzyBook && scopedBooks[0]?.book_number === fuzzyBook.book_number && (
            <p className="search-notice" role="status">
              <span className="material-icons-round" aria-hidden="true">spellcheck</span>
              {t.fuzzyNotice(trimmedQuery, fuzzyBook.book_name_ko)}
            </p>
          )}
          {scopedBooks.map(book => (
            <SearchBookCard
              key={book.book_number}
              book={book}
              cardContext={cardContexts?.get(book.book_number)}
              onSelectChapter={goToChapter}
              onOpenPicker={() => setPickerFor(book.book_number)}
            />
          ))}
        </div>
      ) : searchResults && scopedVerses.length > 0 ? (
        <div className={`search-results${searchStale ? ' search-results--stale' : ''}`} aria-busy={searchStale}>
          {noticeText && (
            <p className="search-notice" role="status">
              <span className="material-icons-round" aria-hidden="true">info</span>
              {noticeText}
            </p>
          )}
          {/* 스크린리더가 결과 도착·건수 변화를 읽도록 polite로 알린다 */}
          <p className="results-count" aria-live="polite">
            <span className="lg:hidden">{resultsHeading}</span>
            {/* PC — 키워드 검색은 검색어를 제목으로 세운다(‘사랑’ 614절). 장·절 검색은 참조 표기 그대로 */}
            <span className="hidden lg:inline">
              {searchResults.is_chapter_search ? (
                resultsHeading
              ) : (
                <>
                  <em>{t.keywordHeading(trimmedQuery)}</em>
                  {bookFilter !== null && ` · ${nameByNumber.get(bookFilter) ?? ''}`} {t.verseCount(shownTotal)}
                </>
              )}
            </span>
          </p>
          {/* 보기 방식 — 목록(성경 순서) / 책별(많이 나온 책부터 접어 두기). 여러 책에 걸친 키워드 검색에서만 */}
          {canGroup && (
            <div className="search-view-toggle" role="radiogroup" aria-label={t.viewLabel}>
              {(['list', 'book'] as const).map(v => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={verseViewShown === v}
                  className={`search-view-toggle__btn${verseViewShown === v ? ' search-view-toggle__btn--on' : ''}`}
                  onClick={() => setVerseView(v)}
                >
                  <span className="material-icons-round" aria-hidden="true">{v === 'list' ? 'list' : 'view_agenda'}</span>
                  {v === 'list' ? t.viewList : t.viewBook}
                </button>
              ))}
            </div>
          )}
          {verseViewShown === 'book' ? (
            <SearchVerseGroups
              query={searchQuery}
              scope={scope === 'ALL' ? undefined : scope}
              bookCounts={bookCounts}
              lang={language}
              renderVerseText={renderVerseText}
              onOpen={goToChapter}
              onMore={book => {
                setBookFilter(book)
                window.scrollTo({ top: 0 })
              }}
            />
          ) : (
          <>
          {/* 책별 분포 칩 — 모바일·좁은 zoom 폭. PC 에선 우측 레일 막대 그래프가 대신한다 */}
          {showBookChips && (
            <div className="lg:hidden zoom-narrow-show">
            <div className="search-book-chips" role="group" aria-label={t.byBook}>
              <button
                type="button"
                className={`scope-chip scope-chip--sm${bookFilter === null ? ' scope-chip--active' : ''}`}
                aria-pressed={bookFilter === null}
                onClick={() => setBookFilter(null)}
              >
                {t.allBooksChip} <span className="search-book-chip-count">{bookCountsTotal.toLocaleString()}</span>
              </button>
              {bookCounts.map(b => (
                <button
                  key={b.book_number}
                  type="button"
                  className={`scope-chip scope-chip--sm${bookFilter === b.book_number ? ' scope-chip--active' : ''}`}
                  aria-pressed={bookFilter === b.book_number}
                  aria-label={t.bookChipAria(b.book_name_ko, b.count)}
                  onClick={() => setBookFilter(bookFilter === b.book_number ? null : b.book_number)}
                >
                  {b.book_name_ko} <span className="search-book-chip-count">{b.count.toLocaleString()}</span>
                </button>
              ))}
            </div>
            </div>
          )}
          {/* PC — 한 장의 목록 안에 '참조 | 본문' 줄로 늘어놓아 성구 사전처럼 위에서 아래로 훑는다 */}
          <div className="search-verses-list">
            {scopedVerses.map(verse => {
              const bookNumber = verse.book_number ?? searchResults.book_number ?? 0
              return (
                <SearchVerseCard
                  key={verse.id}
                  verse={verse}
                  bookNumber={bookNumber}
                  bookNameKo={
                    verse.book_name_ko || nameByNumber.get(bookNumber) || searchResults.book_name_ko || ''
                  }
                  onOpen={() => goToChapter(bookNumber, verse.chapter, verse.verse)}
                >
                  {renderVerseText(verse.text)}
                </SearchVerseCard>
              )
            })}
          </div>
          {hasNextPage && (
            <div ref={sentinelRef} className="search-load-more" aria-hidden={!isFetchingNextPage}>
              {isFetchingNextPage && (
                <span className="material-icons-round spinning">refresh</span>
              )}
            </div>
          )}
          </>
          )}
        </div>
      ) : queryTooShort ? (
        <div className="no-results">
          <span className="material-icons-round">short_text</span>
          <p>{t.tooShort}</p>
          <p className="no-results-hint">{t.tooShortHint}</p>
        </div>
      ) : searchQuery && (hasLocal || situationMatch || glossaryEntry || topEvent) ? (
        // 사건·사전·마음 답변이 이미 답했으면 큰 빈 상태 대신 한 줄만
        searchResults && !searchStale ? <p className="search-quiet-empty">{t.noVerseButLocal(trimmedQuery)}</p> : null
      ) : searchQuery ? (
        <div className="no-results">
          <span className="material-icons-round">search_off</span>
          <p>{scope !== 'ALL' && hasAnyResult ? t.noResultsInScope : t.noResults}</p>
          {didYouMean && (
            <div className="search-did-you-mean">
              <span>{t.didYouMean}</span>
              <button type="button" className="search-chip search-chip--suggest" onClick={() => runSearch(didYouMean)}>
                {didYouMean}
              </button>
            </div>
          )}
        </div>
      ) : null}
      </>
      )}

      </div>{/* /본문 컬럼 */}

      {/* 우측 레일 (lg+, 결과 화면만) — 책별 분포 + 최근·추천 검색어를 항상 보이는 자리에.
          범위는 입력창 안 세그먼트로 옮겼다 */}
      {!isHome && (
        <aside className="search-rail hidden lg:flex lg:w-[300px] lg:shrink-0 lg:flex-col lg:gap-3 lg:sticky zoom-narrow-hide">
          {showBookChips && (
            <div className="search-rail-panel">
              <div className="search-chip-group-header">
                <span>{t.distTitle}</span>
                {bookFilter !== null && (
                  <button type="button" className="search-chip-clear" onClick={() => setBookFilter(null)}>
                    {t.distClear}
                  </button>
                )}
              </div>
              <div className="search-dist" role="group" aria-label={t.byBook}>
                {distShown.map(b => (
                  <button
                    key={b.book_number}
                    type="button"
                    className={`search-dist__row${bookFilter === b.book_number ? ' search-dist__row--active' : ''}`}
                    aria-pressed={bookFilter === b.book_number}
                    aria-label={t.bookChipAria(b.book_name_ko, b.count)}
                    onClick={() => setBookFilter(bookFilter === b.book_number ? null : b.book_number)}
                  >
                    <span className="search-dist__name">{b.book_name_ko}</span>
                    <span className="search-dist__bar" aria-hidden="true">
                      <i style={{ width: `${(b.count / distMax) * 100}%` }} />
                    </span>
                    <span className="search-dist__count">{b.count.toLocaleString()}</span>
                  </button>
                ))}
              </div>
              {bookCounts.length > DIST_COLLAPSED && (
                <button type="button" className="search-dist__more" onClick={() => setDistExpanded(v => !v)}>
                  <span className="material-icons-round" aria-hidden="true">{distExpanded ? 'expand_less' : 'expand_more'}</span>
                  {distExpanded ? t.distLess : t.distMore(bookCounts.length - DIST_COLLAPSED)}
                </button>
              )}
            </div>
          )}
          <div className="search-rail-panel">{suggestionGroups}</div>
        </aside>
      )}
      </div>{/* /lg 2단 래퍼 */}

      {/* 책 퀵 전환 바텀시트 — 책 카드 헤더 탭으로 열림 */}
      {pickerFor !== null && allBooks && allBooks.length > 0 && (
        <BookQuickPicker
          books={allBooks}
          currentBookNumber={pickerFor}
          onPick={handlePickBook}
          onClose={() => setPickerFor(null)}
        />
      )}
    </div>
  )
}

export default BibleSearch
