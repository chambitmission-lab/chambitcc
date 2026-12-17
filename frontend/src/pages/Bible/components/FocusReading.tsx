import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useBodyScrollLock } from '../../../hooks/useBodyScrollLock'
import { createPortal } from 'react-dom'
import { visibleVerses, verseNumberLabel } from './mergedVerses'
import { useBibleChapter } from '../../../hooks/useBible'
import { useChapterReadStatus, useMarkVerseAsRead } from '../../../hooks/useBibleReading'
import { useChapterBookmarks } from '../../../hooks/useBibleBookmark'
import { useChapterCommentarySummaries, usePrefetchChapterCommentaries } from '../../../hooks/useBibleCommentary'
import BibleCommentaryPanel from '../../../components/bible/BibleCommentaryPanel'
import { useAuth } from '../../../hooks/useAuth'
import { useModalBackButton } from '../../../hooks/useModalBackButton'
import { useWakeLock } from '../../PrayerFocus/useWakeLock'
import { showToast } from '../../../utils/toast'
import { safeStorage } from '../../../utils/safeStorage'
import VerseBookmarkModal from './VerseBookmarkModal'
import { useChapterJesusWords } from '../hooks/useJesusWords'
import type { TextRange } from './verse/verseTextSegments'
import type { BibleVerse } from '../../../types/bible'
import type { VerseBookmark } from '../../../api/bibleBookmark'
import {
  IMMERSIVE_SCALES,
  loadImmersiveScaleIdx,
  saveImmersiveScaleIdx,
  stepImmersiveScaleIdx,
} from './immersiveScale'
import '../styles/focus-reading.css'

/** 예수님 말씀 구간만 span 으로 감싸 칠한다 (읽기 설정 "예수님 말씀 색"을 따른다) */
const paintJesusWords = (text: string, ranges: TextRange[]): ReactNode => {
  if (!ranges.length) return text
  const parts: ReactNode[] = []
  let cursor = 0
  for (const r of ranges) {
    if (r.start > cursor) parts.push(text.slice(cursor, r.start))
    parts.push(
      <span key={r.start} className="focus-jesus-words">
        {text.slice(r.start, r.end)}
      </span>
    )
    cursor = r.end
  }
  if (cursor < text.length) parts.push(text.slice(cursor))
  return parts
}

/**
 * 집중 읽기 — 한 화면에 한 절만 띄우고 위로 쓸어올려 다음 절로 넘어가는 몰입 모드.
 * (Scroll The Bible 류의 절 단위 세로 스냅 벤치마킹)
 *
 * - CSS scroll-snap(y mandatory + stop always)으로 "정확히 한 절씩"만 넘어간다
 * - 하단 눈금자 = 장 전체를 자처럼 펼친 위치 지도. 탭/드래그로 원하는 절로 점프
 * - 한 절에 일정 시간 머문 절은 떠날 때 조용히 읽음 처리한다(마지막 절만 머무는
 *   순간 즉시 — 떠날 곳이 없어 누락되는 구멍 방지). 절 길게 누르기 수동 읽음과
 *   같은 similarity=1 경로.
 * - 마지막 절 다음 스냅은 "장 끝" 카드 — 다음 장으로 끊김 없이 이어 읽는다
 */

interface FocusReadingProps {
  /** BibleBook.id — 전체 장 조회(useBibleChapter)용 */
  bookId: number
  /** 성경 권 번호(1~66) — 읽음/북마크 API용 */
  bookNumber: number
  bookName: string
  chapter: number
  totalChapters: number
  onChapterChange: (chapter: number) => void
  onClose: () => void
}

/** 이 시간 이상 머문 절만 "읽었다"로 본다 — 눈금자 스크럽·빠른 플링은 걸리지 않는다 */
const DWELL_MS = 2200
const HINT_KEY = 'bible-focus-hint-v1'
// 화살표·←→ 가로 전환 — 지우기/들이기 시간 (focus-reading.css 애니메이션과 짝)
const LEAVE_MS = 140
const ENTER_MS = 520
/** 마우스·트랙패드 환경 — 첫 진입 힌트를 스와이프 대신 키보드·휠 안내로 바꾼다 */
const hasFinePointer = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches

/** 시간대 틴트 — 새벽/낮/노을/밤의 빛을 배경에 옅게 얹는다 */
const currentTint = (): string => {
  const h = new Date().getHours()
  if (h >= 5 && h < 8) return 'dawn'
  if (h >= 8 && h < 17) return 'day'
  if (h >= 17 && h < 20) return 'dusk'
  return 'night'
}

/** 장 끝 버튼 뒤의 잉크 알약 + 튄 잔점 셋(잔점은 goo 문턱에 지워지지 않게 필터 밖) */
const focusEndInk = (
  <>
    <span className="focus-end__blot" aria-hidden>
      <i className="focus-end__body" />
    </span>
    <i className="focus-end__dot" aria-hidden style={{ width: 6, height: 6, right: -12, top: -6 }} />
    <i className="focus-end__dot" aria-hidden style={{ width: 4, height: 4, left: -11, bottom: -4 }} />
    <i className="focus-end__dot" aria-hidden style={{ width: 3.5, height: 3.5, right: -15, bottom: 6 }} />
  </>
)

const FocusReading = ({
  bookId,
  bookNumber,
  bookName,
  chapter,
  totalChapters,
  onChapterChange,
  onClose,
}: FocusReadingProps) => {
  const { isLoggedIn } = useAuth()
  const loggedIn = isLoggedIn()

  const { data: chapterData, isLoading } = useBibleChapter(bookId, chapter)
  // 병합 자리표시자 절은 앞 절이 품고 있다 — 빈 슬라이드가 끼지 않게 걸러낸다
  const verses = useMemo(() => visibleVerses(chapterData?.verses ?? []), [chapterData])

  const { data: readStatus } = useChapterReadStatus(bookNumber, chapter, loggedIn)
  const { data: chapterBookmarks } = useChapterBookmarks(bookNumber, chapter, loggedIn)
  const { data: chapterCommentaries } = useChapterCommentarySummaries(bookNumber, chapter)
  // 해석이 있는 장이면 본문을 idle에 미리 받아 둔다 (패널은 이 화면에선 정적 import)
  usePrefetchChapterCommentaries(bookNumber, chapter, (chapterCommentaries?.items.length ?? 0) > 0)
  const markAsRead = useMarkVerseAsRead()
  const jesusRangesOf = useChapterJesusWords(bookNumber, chapter)

  const [activeIndex, setActiveIndex] = useState(0)
  // 본문을 탭하면 열리는 보조 도구(해석). 기본은 접힘 — 본문 외 요소가 시선을 끌지 않게.
  // 다른 절로 넘어가면 자동으로 접힌다.
  const [toolsOpen, setToolsOpen] = useState(false)
  useEffect(() => { setToolsOpen(false) }, [activeIndex])
  const [showBookmark, setShowBookmark] = useState(false)
  // 해석 시트 — 이 절 번호의 해석을 하단 시트로 (null = 닫힘)
  const [commentaryVerse, setCommentaryVerse] = useState<number | null>(null)
  const [tint] = useState(currentTint)
  const [hint, setHint] = useState<'off' | 'on' | 'leaving'>(() =>
    safeStorage.get(HINT_KEY) ? 'off' : 'on'
  )
  const [finePointer] = useState(hasFinePointer)
  // 글자 크기 가−/가+ — 영화관과 공유(immersiveScale)
  const [scaleIdx, setScaleIdx] = useState(loadImmersiveScaleIdx)
  const stepScale = (dir: 1 | -1) =>
    setScaleIdx(i => {
      const next = stepImmersiveScaleIdx(i, dir)
      saveImmersiveScaleIdx(next)
      return next
    })

  const scrollerRef = useRef<HTMLDivElement>(null)
  const rulerRef = useRef<HTMLDivElement>(null)
  const scrubbingRef = useRef(false)
  const rafRef = useRef(0)

  // 스크롤/키 핸들러가 최신 값을 리렌더 없이 읽도록 ref로 미러링
  const indexRef = useRef(0)
  const versesRef = useRef<BibleVerse[]>(verses)
  const dwellStartRef = useRef(performance.now())
  const readIdsRef = useRef<Set<number>>(new Set())
  const markedRef = useRef<Set<number>>(new Set())
  const loggedInRef = useRef(loggedIn)
  const markAsReadRef = useRef(markAsRead)
  const showBookmarkRef = useRef(false)
  const commentaryOpenRef = useRef(false)
  versesRef.current = verses
  loggedInRef.current = loggedIn
  markAsReadRef.current = markAsRead
  showBookmarkRef.current = showBookmark
  commentaryOpenRef.current = commentaryVerse != null

  const readSet = useMemo(() => {
    const s = new Set<number>()
    readStatus?.verses.forEach(v => {
      if (v.is_read) s.add(v.verse_id)
    })
    return s
  }, [readStatus])
  readIdsRef.current = readSet

  const bookmarksByVerse = useMemo(() => {
    const map = new Map<number, VerseBookmark>()
    for (const b of chapterBookmarks ?? []) map.set(b.verse_id, b)
    return map
  }, [chapterBookmarks])

  // 해석이 등록된 절 번호 — 절별(scope='verse') 해석만 센다.
  // 장 전체를 덮는 요약 해석까지 포함하면 모든 절에 칩이 붙어
  // "있을 때만 조용히"라는 원칙이 무너진다. (시트를 열면 요약도 함께 보인다)
  const commentaryVerseSet = useMemo(() => {
    const s = new Set<number>()
    for (const c of chapterCommentaries?.items ?? []) {
      if (c.scope === 'summary') continue
      for (let v = c.verse_start; v <= c.verse_end; v += 1) s.add(v)
    }
    return s
  }, [chapterCommentaries])

  // 해석 시트가 해석 위에 실제 말씀을 띄울 수 있게 절 번호 → 본문 맵을 넘긴다
  const verseTextMap = useMemo(() => {
    const map = new Map<number, string>()
    for (const v of verses) map.set(v.verse, v.text)
    // 병합 묶음에 딸린 절 번호로 찾아와도 같은 본문이 나오게 (19절 해석 → 18-19 본문)
    for (const v of verses) {
      for (const n of v.merged_verses ?? []) map.set(n, v.text)
    }
    return map
  }, [verses])

  // 화면 꺼짐 방지 + 뒤에 깔린 페이지 스크롤 잠금
  useWakeLock(true)
  useBodyScrollLock()

  // ── 체류 자동 읽음 ──────────────────────────────────────────────
  // 원칙: 읽는 도중에는 화면이 절대 바뀌지 않는다(집중 우선).
  // - 일반 절: 떠날 때(다음 절로 넘어갈 때) 머문 시간을 정산해 조용히 기록
  // - 마지막 절: 떠날 곳이 없어 누락되던 구멍 — 이 절만 DWELL_MS 머무는 순간 기록
  // - 이번 세션에서 기록한 절은 ✓ 읽음 배지를 띄우지 않아(markedRef 제외)
  //   어느 경우에도 읽는 중에 UI가 움직이지 않는다.
  const markVerse = useCallback((verse: BibleVerse) => {
    if (readIdsRef.current.has(verse.id) || markedRef.current.has(verse.id)) return
    markedRef.current.add(verse.id)
    markAsReadRef.current.mutate(
      { verseId: verse.id, similarity: 1 },
      {
        onError: e => {
          // 이미 읽음(409)은 정상 — 그 외 실패만 재시도 여지를 남긴다
          if (!(e instanceof Error) || e.message !== 'ALREADY_READ') {
            markedRef.current.delete(verse.id)
          }
        },
      }
    )
  }, [])

  /** 지금 머물던 절의 체류 시간을 정산하고, 충분히 머물렀으면 읽음 처리 */
  const commitDwell = useCallback(() => {
    const stayed = performance.now() - dwellStartRef.current
    dwellStartRef.current = performance.now()
    if (!loggedInRef.current || stayed < DWELL_MS) return
    const verse = versesRef.current[indexRef.current]
    if (verse) markVerse(verse)
  }, [markVerse])

  // 마지막 절 전용 — DWELL_MS 머무는 순간 즉시 기록 (일찍 떠나면 cleanup이 취소).
  // readSet은 의존성이 아닌 ref로 판정 — refetch로 Set 정체성이 바뀔 때마다
  // 타이머가 리셋되는 것을 막는다.
  useEffect(() => {
    if (!loggedIn || verses.length === 0) return
    if (activeIndex !== verses.length - 1) return
    const verse = verses[activeIndex]
    if (readIdsRef.current.has(verse.id) || markedRef.current.has(verse.id)) return
    const t = setTimeout(() => markVerse(verse), DWELL_MS)
    return () => clearTimeout(t)
  }, [activeIndex, verses, loggedIn, markVerse])

  const requestClose = useCallback(() => {
    commitDwell()
    onClose()
  }, [commitDwell, onClose])

  // 안드로이드/브라우저 뒤로가기 → 집중 읽기만 닫기
  useModalBackButton(requestClose)

  const scrollToIndex = useCallback((idx: number, smooth = true) => {
    const el = scrollerRef.current
    if (!el || !el.clientHeight) return
    const max = versesRef.current.length // 마지막 인덱스 = 장 끝 카드
    const clamped = Math.max(0, Math.min(max, idx))
    el.scrollTo({ top: clamped * el.clientHeight, behavior: smooth ? 'smooth' : 'auto' })
  }, [])

  // ── 가로 제자리 전환 — 화살표 클릭·←→ 키 전용 ──
  // 세로 스크롤로 넘기면 "오른쪽을 눌렀는데 글이 위로 올라가는" 방향 불일치가 생겨,
  // 지금 절을 누른 반대쪽으로 살짝 밀며 지우고(LEAVE_MS) 순간 이동한 뒤 다음 절을 누른 쪽에서 들인다.
  // 스와이프·휠·↓·스페이스는 손 방향과 움직임이 이미 맞아 세로 스냅 그대로 둔다.
  const [hstep, setHstep] = useState<{ leave?: number; enter?: number; dir: 1 | -1 } | null>(null)
  const hLeaveTimerRef = useRef(0)
  const hEndTimerRef = useRef(0)
  const hTargetRef = useRef<number | null>(null)

  const stepHorizontal = useCallback(
    (dir: 1 | -1) => {
      const max = versesRef.current.length // 마지막 인덱스 = 장 끝 카드
      const from = hTargetRef.current ?? indexRef.current
      const to = Math.max(0, Math.min(max, from + dir))
      if (to === from) return

      const jump = () => {
        hLeaveTimerRef.current = 0
        hTargetRef.current = null
        const el = scrollerRef.current
        if (!el || !el.clientHeight) return
        if (to !== indexRef.current) {
          commitDwell()
          indexRef.current = to
          setActiveIndex(to)
          setHint(h => (h === 'on' ? 'leaving' : h))
        }
        el.scrollTo({ top: to * el.clientHeight, behavior: 'auto' })
        setHstep({ enter: to, dir })
        window.clearTimeout(hEndTimerRef.current)
        hEndTimerRef.current = window.setTimeout(() => setHstep(null), ENTER_MS)
      }

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        jump()
        setHstep(null)
        return
      }
      // 연타 — 지우는 중이면 기다리지 않고 바로 다음 목적지로
      if (hLeaveTimerRef.current) {
        window.clearTimeout(hLeaveTimerRef.current)
        jump()
        return
      }
      hTargetRef.current = to
      setHstep({ leave: indexRef.current, dir })
      hLeaveTimerRef.current = window.setTimeout(jump, LEAVE_MS)
    },
    [commitDwell]
  )

  useEffect(
    () => () => {
      window.clearTimeout(hLeaveTimerRef.current)
      window.clearTimeout(hEndTimerRef.current)
    },
    []
  )

  const handleScroll = useCallback(() => {
    if (rafRef.current) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0
      const el = scrollerRef.current
      if (!el || !el.clientHeight) return
      const max = versesRef.current.length
      const idx = Math.max(0, Math.min(max, Math.round(el.scrollTop / el.clientHeight)))
      if (idx !== indexRef.current) {
        commitDwell() // 떠나는 절 정산 — indexRef 갱신 전에 호출해야 그 절이 잡힌다
        indexRef.current = idx
        setActiveIndex(idx)
        if (hint === 'on') setHint('leaving')
      }
    })
  }, [hint, commitDwell])

  useEffect(() => () => cancelAnimationFrame(rafRef.current), [])

  // 첫 진입 힌트 — 한 번 스와이프하거나 4초 지나면 스르르 사라진다
  useEffect(() => {
    if (hint === 'on') {
      const t = setTimeout(() => setHint('leaving'), 4000)
      return () => clearTimeout(t)
    }
    if (hint === 'leaving') {
      safeStorage.set(HINT_KEY, '1')
      const t = setTimeout(() => setHint('off'), 700)
      return () => clearTimeout(t)
    }
  }, [hint])

  // 키보드 — ↑↓/스페이스 절 이동, Esc 닫기 (북마크 모달·해석 시트가 열려 있으면 양보)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showBookmarkRef.current || commentaryOpenRef.current) return
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        stepHorizontal(e.key === 'ArrowRight' ? 1 : -1)
      } else if (['ArrowDown', ' ', 'PageDown'].includes(e.key)) {
        e.preventDefault()
        scrollToIndex(indexRef.current + 1)
      } else if (['ArrowUp', 'PageUp'].includes(e.key)) {
        e.preventDefault()
        scrollToIndex(indexRef.current - 1)
      } else if (e.key === 'Escape') {
        requestClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [scrollToIndex, stepHorizontal, requestClose])

  const goToChapter = useCallback(
    (ch: number) => {
      if (ch < 1 || ch > totalChapters) return
      commitDwell()
      indexRef.current = 0
      setActiveIndex(0)
      scrollerRef.current?.scrollTo({ top: 0 })
      onChapterChange(ch)
    },
    [commitDwell, onChapterChange, totalChapters]
  )

  // ── 눈금자 스크럽 — 탭/드래그한 x 위치의 절로 즉시 점프 ──
  const scrubTo = useCallback((clientX: number) => {
    const el = rulerRef.current
    const count = versesRef.current.length
    if (!el || !count) return
    const rect = el.getBoundingClientRect()
    const ratio = (clientX - rect.left) / rect.width
    const idx = Math.max(0, Math.min(count - 1, Math.floor(ratio * count)))
    const scroller = scrollerRef.current
    if (scroller?.clientHeight) scroller.scrollTo({ top: idx * scroller.clientHeight })
  }, [])

  const totalVerses = verses.length
  // 화면에 적는 '전체 N절'은 슬라이드 수가 아니라 장의 마지막 절 번호다
  // (병합 구간이 있으면 슬라이드가 한둘 적다 — 성경책 절 수와 맞춘다)
  const lastVerseNo = verses.length ? verses[verses.length - 1].verse : 0
  const isEndSlide = activeIndex >= totalVerses && totalVerses > 0
  const currentVerse = verses[Math.min(activeIndex, Math.max(0, totalVerses - 1))]
  const currentBookmark = currentVerse ? bookmarksByVerse.get(currentVerse.id) ?? null : null
  const hasNextChapter = chapter < totalChapters

  const handleBookmark = () => {
    if (isEndSlide || !currentVerse) return
    if (!loggedIn) {
      showToast('로그인 후 이용할 수 있어요', 'error')
      return
    }
    setShowBookmark(true)
  }

  const hstepClass = (i: number) =>
    hstep?.leave === i ? ' is-hleave' : hstep?.enter === i ? ' is-henter' : ''

  // 눈금자 간격 — 절 수가 많은 장(시 119편 176절)도 한 줄에 들어가게 좁힌다
  const tickGap = totalVerses > 90 ? 0 : totalVerses > 45 ? 1 : 2

  return createPortal(
    <div
      className={`focus-overlay${hstep ? ' is-hstep' : ''}`}
      data-tint={tint}
      style={{ '--focus-scale': IMMERSIVE_SCALES[scaleIdx], '--hdir': hstep?.dir ?? 1 } as CSSProperties}
      role="dialog"
      aria-label="집중 읽기"
    >
      {/* 절 스크롤러 — 한 절 = 한 화면 */}
      <div ref={scrollerRef} className="focus-scroller" onScroll={handleScroll}>
        {isLoading && (
          <div className="focus-loading">
            <div className="focus-loading__spinner" />
          </div>
        )}

        {verses.map((v, i) => {
          // ✓ 읽음 배지는 "예전에 읽었던 절"에만 — 이번 세션에서 기록된 절은
          // 제외해서, 읽는 도중 배지가 나타나며 집중을 깨는 일이 없게 한다
          const isRead = readSet.has(v.id) && !markedRef.current.has(v.id)
          const lengthClass =
            v.text.length > 150 ? ' is-vlong' : v.text.length > 90 ? ' is-long' : ''
          const hasCommentary = commentaryVerseSet.has(v.verse)
          return (
            <section key={v.id} className={`focus-slide${hstepClass(i)}`}>
              <div className={`focus-slide__inner${i === activeIndex ? ' is-active' : ''}`}>
                {/* 절 번호는 작고 연하게 — 본문보다 먼저 시선을 끌지 않도록 라벨 수준으로.
                    읽음 표시는 번호 옆에 점 하나로만 */}
                <span className="focus-slide__meta">
                  <span className="focus-slide__num">{verseNumberLabel(v)}절</span>
                  {isRead && (
                    <span className="focus-slide__read" title="읽은 절">
                      <span className="material-icons-round" aria-hidden>
                        check
                      </span>
                      읽음
                    </span>
                  )}
                </span>
                {/* 본문을 탭하면 보조 도구(해석)가 접혔다 펼쳐진다 — 평소엔 본문만 */}
                <p
                  className={`focus-slide__text${lengthClass}${hasCommentary ? ' has-tools' : ''}`}
                  onClick={hasCommentary && i === activeIndex ? () => setToolsOpen(o => !o) : undefined}
                >
                  {paintJesusWords(v.text, jesusRangesOf(v.verse, v.text))}
                </p>
                {/* 역본 라벨은 두지 않는다 — 개역개정 단일 역본이라 무정보 반복.
                    역본 표기는 본문이 앱 밖으로 나가는 복사·공유 경로에서만 붙는다 */}
                {/* 해석 진입점 — 등록된 절에만. 접혀 있을 땐 본문 아래 아주 작은 점으로만
                    "더 있음"을 알리고, 본문을 탭하면 칩이 펼쳐진다(집중 우선) */}
                {hasCommentary && (
                  <div className={`focus-slide__tools${toolsOpen && i === activeIndex ? ' is-open' : ''}`}>
                    <span className="focus-slide__more" aria-hidden />
                    <button
                      type="button"
                      className="focus-slide__commentary"
                      onClick={() => setCommentaryVerse(v.verse)}
                      aria-label={`${verseNumberLabel(v)}절 해석 보기`}
                      tabIndex={toolsOpen && i === activeIndex ? 0 : -1}
                    >
                      <span className="material-icons-round" aria-hidden>
                        menu_book
                      </span>
                      해석 보기
                    </button>
                  </div>
                )}
              </div>
            </section>
          )
        })}

        {/* 장 끝 카드 — 마지막 절에서 한 번 더 쓸어올리면 도착한다 */}
        {totalVerses > 0 && (
          <section className={`focus-slide${hstepClass(verses.length)}`}>
            <div className={`focus-slide__inner${isEndSlide ? ' is-active' : ''}`}>
              {/* 장 끝 버튼 = 뭉글뭉글한 잉크 알약(2026-12-17 B안) — 홈 '나누기'(.ink-btn, #ink-btn-goo)와 같은 짜임:
                  goo로 둥글게 녹이고 → 저주파로 크게 일렁이고 → 옅은 둘레 번짐을 밑에 깐다 */}
              <svg width="0" height="0" className="focus-end__defs" aria-hidden>
                <filter id="focus-end-goo" x="-20%" y="-30%" width="140%" height="160%">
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
              </svg>
              {/* 장 끝 = 황금빛 십자가의 빈티지 성경 수채 삽화(2026-12-17, 덮어 둔 성경과 비교 후 채택).
                  집중 읽기는 라이트에서도 늘 어두운 몰입 배경이라 어두운 판 한 장만 쓴다 —
                  남색 바탕은 투명·가장자리 원형 페이드로 오버레이에 녹였다 */}
              <img
                className="focus-end__art"
                src="/images/bible/focus-end-bible-gold.webp"
                alt=""
                width={360}
                height={360}
                decoding="async"
                fetchPriority="low"
                draggable={false}
              />
              <h3 className="focus-end__title">
                {bookName} {chapter}장 끝
              </h3>
              <p className="focus-end__sub">
                {hasNextChapter
                  ? '숨 한 번 고르고, 이어서 읽어볼까요'
                  : `${bookName}의 마지막 장까지 다 읽었어요 🎉`}
              </p>
              {hasNextChapter ? (
                <button type="button" className="focus-end__next" onClick={() => goToChapter(chapter + 1)}>
                  {focusEndInk}
                  {chapter + 1}장 이어 읽기
                  <span className="material-icons-round" aria-hidden>
                    arrow_downward
                  </span>
                </button>
              ) : (
                <button type="button" className="focus-end__next" onClick={requestClose}>
                  {focusEndInk}
                  집중 읽기 마치기
                </button>
              )}
              {hasNextChapter && (
                <button type="button" className="focus-end__close" onClick={requestClose}>
                  오늘은 여기까지
                </button>
              )}
            </div>
          </section>
        )}
      </div>

      {/* 상단 바 */}
      <header className="focus-top">
        <button type="button" className="focus-top__btn" onClick={requestClose} aria-label="집중 읽기 닫기">
          <span className="material-icons-round">close</span>
        </button>
        <div className="focus-top__title">
          <span className="focus-top__mode">집중 읽기</span>
          <span className="focus-top__book">
            {bookName} {chapter}장
          </span>
        </div>
        {/* 글자 크기 — 오버레이 안에서는 Aa 패널이 없으므로 여기서 바로 키운다 */}
        <div className="focus-top__size" role="group" aria-label="글자 크기">
          <button
            type="button"
            className="focus-top__btn focus-top__btn--size"
            onClick={() => stepScale(-1)}
            disabled={scaleIdx === 0}
            aria-label="글자 작게"
            title="글자 작게"
          >
            <span className="focus-top__size-glyph is-small" aria-hidden>가</span>
          </button>
          <button
            type="button"
            className="focus-top__btn focus-top__btn--size"
            onClick={() => stepScale(1)}
            disabled={scaleIdx === IMMERSIVE_SCALES.length - 1}
            aria-label="글자 크게"
            title="글자 크게"
          >
            <span className="focus-top__size-glyph is-large" aria-hidden>가</span>
          </button>
        </div>
        <button
          type="button"
          className={`focus-top__btn${currentBookmark ? ' is-on' : ''}`}
          onClick={handleBookmark}
          aria-label="이 절 북마크"
          title="이 절 북마크"
        >
          <span className="material-icons-round">
            {currentBookmark ? 'bookmark' : 'bookmark_border'}
          </span>
        </button>
      </header>

      {/* 좌우 화살표 — 데스크톱·접근성 보조 이동 수단 */}
      <button
        type="button"
        className="focus-arrow focus-arrow--prev"
        onClick={() => stepHorizontal(-1)}
        disabled={activeIndex === 0}
        aria-label="이전 절"
      >
        <span className="material-icons-round">chevron_left</span>
      </button>
      <button
        type="button"
        className="focus-arrow focus-arrow--next"
        onClick={() => stepHorizontal(1)}
        disabled={isEndSlide}
        aria-label="다음 절"
      >
        <span className="material-icons-round">chevron_right</span>
      </button>

      {/* 첫 진입 힌트 */}
      {hint !== 'off' && (
        <div className={`focus-hint${hint === 'leaving' ? ' is-leaving' : ''}`}>
          <span className="material-icons-round" aria-hidden>
            {finePointer ? 'arrow_downward' : 'arrow_upward'}
          </span>
          {finePointer ? '방향키 ↓ · 스페이스 · 마우스 휠로 다음 절' : '위로 쓸어올려 다음 절로'}
        </div>
      )}

      {/* 하단 — 절 눈금자 + 현재 위치 + 장 이동 */}
      <footer className="focus-bottom">
        {totalVerses > 0 && (
          <div
            ref={rulerRef}
            className="focus-ruler"
            style={{ gap: tickGap }}
            role="slider"
            aria-label="절 위치"
            aria-valuemin={1}
            aria-valuemax={totalVerses}
            aria-valuenow={currentVerse?.verse ?? 1}
            onPointerDown={e => {
              scrubbingRef.current = true
              e.currentTarget.setPointerCapture(e.pointerId)
              scrubTo(e.clientX)
            }}
            onPointerMove={e => {
              if (scrubbingRef.current) scrubTo(e.clientX)
            }}
            onPointerUp={() => {
              scrubbingRef.current = false
            }}
            onPointerCancel={() => {
              scrubbingRef.current = false
            }}
          >
            {verses.map((v, i) => (
              <span
                key={v.id}
                className={`focus-ruler__tick${i < activeIndex ? ' is-past' : ''}${
                  i === activeIndex ? ' is-current' : ''
                }${readSet.has(v.id) ? ' is-read' : ''}`}
              />
            ))}
          </div>
        )}

        <div className="focus-bottom__row">
          <button
            type="button"
            className="focus-chapter-btn"
            onClick={() => goToChapter(chapter - 1)}
            disabled={chapter <= 1}
          >
            <span className="focus-chapter-btn__num">{chapter - 1}</span>
            <span className="focus-chapter-btn__label">이전 장</span>
          </button>

          <div className="focus-bottom__ref">
            {isEndSlide
              ? `${bookName} ${chapter}장 · ${lastVerseNo}절 끝`
              : currentVerse
                ? `${bookName} ${chapter}:${verseNumberLabel(currentVerse)} · 전체 ${lastVerseNo}절`
                : `${bookName} ${chapter}장`}
          </div>

          <button
            type="button"
            className="focus-chapter-btn"
            onClick={() => goToChapter(chapter + 1)}
            disabled={!hasNextChapter}
          >
            <span className="focus-chapter-btn__num">{chapter + 1}</span>
            <span className="focus-chapter-btn__label">다음 장</span>
          </button>
        </div>
      </footer>

      {/* 말씀 해석 — 일반 읽기와 같은 하단 시트 재사용. 오버레이(z-9980) 안에
          렌더되므로 시트의 z-[110]은 이 스택 컨텍스트 안에서 최상단이 된다.
          뒤로가기는 useModalBackButton 중첩 스택이 시트만 먼저 닫아준다 */}
      {commentaryVerse != null && (
        <BibleCommentaryPanel
          bookNumber={bookNumber}
          chapter={chapter}
          bookNameKo={bookName}
          focusVerse={commentaryVerse}
          totalVerses={totalVerses}
          verseTexts={verseTextMap}
          onClose={() => setCommentaryVerse(null)}
        />
      )}

      {/* 절 북마크(형광펜·노트·즐겨찾기) — 일반 읽기와 같은 모달 재사용 */}
      {showBookmark && currentVerse && (
        <VerseBookmarkModal
          verseId={currentVerse.id}
          verseReference={`${bookName} ${chapter}:${verseNumberLabel(currentVerse)}`}
          verseText={currentVerse.text}
          existing={currentBookmark}
          onClose={() => setShowBookmark(false)}
        />
      )}
    </div>,
    document.body
  )
}

export default FocusReading
