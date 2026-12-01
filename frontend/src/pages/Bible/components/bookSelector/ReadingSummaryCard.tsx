import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import type { BibleBook } from '../../../../types/bible'
import type { ReadingProgressResponse } from '../../../../api/bibleReading'
import { PUZZLE_IMAGES, PUZZLE_THUMBS, type Puzzle } from '../../../../api/puzzles'
import { isApiError } from '../../../../api/utils/request'
import { useStartReadingCycle } from '../../../../hooks/useBibleReading'
import { usePuzzles } from '../../../../hooks/usePuzzles'
import { alertDialog, confirmDialog } from '../../../../utils/confirmDialog'
import { preloadBudget, scheduleAfterFirstScreen } from '../../../../utils/idlePreload'
import { lazyModal } from '../../../../utils/lazyModal'
import { MapTrifold } from '../../../../components/icons/phosphor'
import { pctLabel, type BookInfoMap } from '../readingProgressInfo'
import { useVerseScroll } from '../../hooks/useVerseScroll'
import type { BookSelectorLang, BookSelectorTexts } from './bookSelectorTexts'
import { buildSummaryStats } from './readingPosition'
import { pickHeroScene, type HeroMode } from './pictureScroll'

// 지도 보기는 토글해야 나온다 — 청크는 요약 카드가 뜬 뒤 유휴 시간에(그리고 버튼에 손이 닿는 순간) 미리 받아 둔다
const BibleProgressMap = lazyModal(() => import('../BibleProgressMap'))
const preloadProgressMap = () => void BibleProgressMap.preload()

interface ReadingSummaryCardProps {
  books: BibleBook[]
  infoMap: BookInfoMap
  /** 읽기 진행률 원본 — 없으면(비로그인·로딩 전) 카드를 그리지 않는다 */
  progress: ReadingProgressResponse['data'] | undefined
  /** progress 쿼리가 로딩 중(로그인 상태 한정) — 카드 자리에 스켈레톤을 세운다 */
  progressPending: boolean | undefined
  currentBookNumber: number | undefined
  /** 지도에서 책을 골랐을 때 */
  onMapSelect: (book: BibleBook) => void
  language: BookSelectorLang
  t: BookSelectorTexts
}

const MODE_LABEL: Record<HeroMode, 'scenePassed' | 'sceneAhead' | 'sceneCollecting' | 'sceneAllDone'> = {
  passed: 'scenePassed',
  ahead: 'sceneAhead',
  collecting: 'sceneCollecting',
  allDone: 'sceneAllDone',
}

/**
 * 그림 위 3×3 조각 가림막 — 모은 조각은 맑게, 못 모은 조각은 흐린 종이빛.
 * 칸마다 backdrop-filter(90개)를 걸었더니 모바일에서 이 카드를 지날 때 스크롤이 끊겼다.
 * 지금은 타일당 흐린 그림 한 겹(정적 filter) + 종이 격자 + 모은 칸만 뚫어 보이는 맑은 그림 한 겹(mask).
 */
const PieceVeil = ({ puzzle, src }: { puzzle: Puzzle; src: string }) => {
  const bg = { backgroundImage: `url(${src})` }
  const mask = puzzle.pieces
    .map((piece, i) =>
      piece.collected ? `linear-gradient(#000,#000) ${(i % 3) * 50}% ${Math.floor(i / 3) * 50}% / 33.5% 33.5% no-repeat` : '',
    )
    .filter(Boolean)
    .join(', ')
  return (
    <span className="pscroll-veil" aria-hidden="true">
      <span className="pscroll-veil__blur" style={bg} />
      <span className="pscroll-veil__grid">
        {puzzle.pieces.map(piece => (
          <span key={piece.index} className="pscroll-veil__cell" />
        ))}
      </span>
      {mask && <span className="pscroll-veil__clear" style={{ ...bg, mask, WebkitMask: mask } as CSSProperties} />}
    </span>
  )
}

/**
 * 성경 읽기 현황 — "그림 두루마리"(2026-11-30 P1, /#/dev/reading-summary).
 * 숫자·막대 대신 말씀 퍼즐 그림 10장(천지창조→빈 무덤의 아침)이 주인공이다: 위는 지금 읽는 책의 장면을 크게,
 * 아래는 10장면 필름 — 읽어서 모은 조각만큼 그림이 맑아진다. 진행률(%)·장 수는 그림 위·아래에 한 번씩만.
 * 조각 수는 /puzzles(퍼즐 탭과 같은 쿼리·캐시). 퍼즐을 못 받으면 예전 함께 걷는 길 삽화로 물러선다.
 */
const ReadingSummaryCard = ({
  books,
  infoMap,
  progress,
  progressPending,
  currentBookNumber,
  onMapSelect,
  language,
  t,
}: ReadingSummaryCardProps) => {
  const navigate = useNavigate()
  const [showMap, setShowMap] = useState(false)
  const mapPanelRef = useRef<HTMLDivElement>(null)
  const { scrollVerseIntoView } = useVerseScroll()

  // 모바일 — 지도는 카드 맨 아래에 펼쳐져 화면 밖에 생기기 쉽다. 열었을 때 패널 머리가 화면 아래쪽에 묻혀 있으면
  // 패널 머리까지 한 번 내려 준다(PC는 2단이라 이미 보인다). 짧은 거리라 smooth, 모션 줄이기면 즉시.
  useEffect(() => {
    if (!showMap) return
    if (window.matchMedia('(min-width: 1024px)').matches) return
    // 지도는 lazy 청크라 첫 프레임엔 패널이 비어 있다(여백 14px뿐). 그때 내리면 문서 끝에 막혀
    // 덜 내려가거나 아예 안 움직이고, 지도는 뒤늦게 화면 밖에 그려져 "눌러도 반응 없음"이 됐다.
    // 지도가 실제로 그려져 패널에 높이가 생긴 뒤에 한 번만 내린다.
    const el = mapPanelRef.current
    if (!el) return
    // 지도는 몇 단계에 걸쳐 커진다 — 커지는 도중에 내리면 그 순간의 문서 끝에서 멈춘다.
    // 높이 변화가 잠깐(120ms) 멎은 뒤에 내린다.
    let timer = 0
    const settle = () => {
      window.clearTimeout(timer)
      if (el.offsetHeight < 80) return
      timer = window.setTimeout(() => {
        ro.disconnect()
        if (el.getBoundingClientRect().top < window.innerHeight * 0.35) return
        // 브라우저 smooth scrollIntoView 는 실기기(모바일)에서 소리 없이 무시된다 — PC 에선 되는데
        // 폰에선 "눌러도 그대로"였다. 절 스크롤과 같은 rAF 엔진으로 직접 움직인다(헤더 아래 72px).
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        scrollVerseIntoView(el, 'start', reduce, 72)
      }, 120)
    }
    const ro = new ResizeObserver(settle)
    ro.observe(el)
    settle()
    return () => {
      ro.disconnect()
      window.clearTimeout(timer)
    }
  }, [showMap, scrollVerseIntoView])

  // 지도 청크 선로드 — 요약 카드(토글 버튼)가 보이는 동안 3G 이하가 아니면 유휴 시간에 받는다
  useEffect(() => {
    if (preloadBudget() !== 'full') return
    return scheduleAfterFirstScreen(preloadProgressMap, { settleMs: 1000 })
  }, [])

  const summaryStats = useMemo(() => buildSummaryStats(progress, t), [progress, t])
  const overallStat = summaryStats[0]

  // 퍼즐 — 진행률이 있을 때(=로그인)만. 퍼즐 탭과 같은 키라 한쪽에서 받으면 다른 쪽은 캐시로 뜬다
  const puzzlesQuery = usePuzzles(!!progress)
  const puzzles = puzzlesQuery.data?.puzzles
  const hero = useMemo(() => (puzzles ? pickHeroScene(puzzles, currentBookNumber) : null), [puzzles, currentBookNumber])

  // 통독 회차 — 진행률은 현재 회차 기준. 완독한 뒤에만 다음 회차를 열 수 있다(서버도 409 로 막는다)
  const cycle = progress?.cycle
  const startCycle = useStartReadingCycle()
  const handleStartCycle = async () => {
    if (!cycle || startCycle.isPending) return
    const next = cycle.current_cycle + 1
    const ok = await confirmDialog({
      title: t.cycleConfirmTitle(next),
      message: t.cycleConfirmMessage,
      description: t.cycleConfirmDescription,
      confirmText: t.cycleConfirmOk,
      tone: 'brand',
    })
    if (!ok) return
    try {
      await startCycle.mutateAsync(undefined)
    } catch (error) {
      // 409 면 mutation onError 가 이미 읽기 캐시를 다시 맞췄다 — 버튼도 새 진행률에 따라 사라진다
      await alertDialog({ message: isApiError(error, 409) ? t.cycleStartConflict : t.cycleStartFailed })
    }
  }

  if (summaryStats.length === 0 || !overallStat) {
    if (!progressPending) return null
    return (
      <div className="reading-summary reading-summary--scroll" aria-hidden="true">
        <div className="pscroll-hero is-skel" />
        <div className="pscroll-film">
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} className="pscroll-tile is-skel" />
          ))}
        </div>
      </div>
    )
  }

  const currentBook = currentBookNumber ? books.find(b => b.book_number === currentBookNumber) : undefined
  const bookName = (b: { book_name_ko: string; book_name_en?: string | null }) =>
    language === 'en' && b.book_name_en ? b.book_name_en : b.book_name_ko
  const chip = currentBook ? t.sceneReading(bookName(currentBook), cycle?.current_cycle ?? 1) : t.summaryTitle

  // 그림 위 두 줄 — 머리(지나온/다가오는 장면) + 장소(책 장 · 조각 이름) 또는 조각 수
  const heroPlace = hero
    ? hero.piece
      ? t.scenePlace(
          language === 'en' ? (books.find(b => b.book_number === hero.piece!.book)?.book_name_en ?? hero.piece.book_name) : hero.piece.book_name,
          hero.piece.chapter,
          hero.piece.label,
        )
      : t.scenePieces(hero.puzzle.collected_count, hero.puzzle.total_pieces)
    : null
  const heroArt = hero ? PUZZLE_IMAGES[hero.puzzle.key] : undefined
  const readyCount = puzzles?.filter(p => p.ready).length ?? 0
  const left = overallStat.total - overallStat.read
  const pct = pctLabel(overallStat.rate)

  return (
    <section className="reading-summary reading-summary--scroll" aria-label={t.summaryTitle}>
      <div
        className={`pscroll-hero${hero ? '' : puzzlesQuery.isPending ? ' is-skel' : ' is-fallback'}`}
        style={heroArt ? { backgroundImage: `url(${heroArt})` } : undefined}
      >
        <div className="pscroll-hero__shade" aria-hidden="true" />
        <div className="pscroll-hero__top">
          <span className="pscroll-chip">{chip}</span>
          <button
            type="button"
            className={`pscroll-map${showMap ? ' is-on' : ''}`}
            aria-pressed={showMap}
            onClick={() => setShowMap(v => !v)}
            onPointerEnter={preloadProgressMap}
            onTouchStart={preloadProgressMap}
            onFocus={preloadProgressMap}
          >
            <MapTrifold size="1.05em" weight="duotone" color="currentColor" aria-hidden="true" />
            {t.mapToggle}
          </button>
        </div>
        <div className="pscroll-hero__text">
          {hero && (
            <>
              <p className="pscroll-hero__kicker">
                <span className="pscroll-hero__mode">{t[MODE_LABEL[hero.mode]]}</span>
                {heroPlace && <span className="pscroll-hero__place">{heroPlace}</span>}
              </p>
              <h2 className="pscroll-hero__title">{hero.puzzle.title}</h2>
            </>
          )}
        </div>
        <div
          className="pscroll-hero__pct"
          aria-label={`${cycle && cycle.current_cycle > 1 ? t.cycleLabel(cycle.current_cycle) : t.overallLabel} ${pct}%`}
        >
          {pct}
          <small>%</small>
        </div>
      </div>

      {/* 10장면 필름 — 누르면 말씀 퍼즐(맞추기)로. 지금 큰 그림으로 띄운 장면엔 브랜드 링, 다 모은 그림엔 금빛 테두리 */}
      {puzzles && puzzles.length > 0 && (
        <button
          type="button"
          className="pscroll-film"
          aria-label={`${t.sceneFilmLabel} · ${t.sceneSummary(readyCount, puzzles.length)}`}
          onClick={() => navigate('/garden?tab=puzzle')}
        >
          {puzzles.map(p => (
            <span
              key={p.key}
              className={`pscroll-tile${p.ready ? ' is-done' : ''}${hero?.puzzle.key === p.key ? ' is-current' : ''}`}
              style={{ backgroundImage: `url(${PUZZLE_THUMBS[p.key]})` }}
              title={`${p.title} · ${t.scenePieces(p.collected_count, p.total_pieces)}`}
            >
              {!p.ready && <PieceVeil puzzle={p} src={PUZZLE_THUMBS[p.key]} />}
            </span>
          ))}
        </button>
      )}

      <div className="pscroll-foot">
        <span>{puzzles && puzzles.length > 0 ? t.sceneSummary(readyCount, puzzles.length) : t.summarySubtitle}</span>
        <span className="pscroll-foot__count">
          <b>{overallStat.detail}</b>
          {left > 0 ? ` · ${t.remaining} ${left.toLocaleString()}${overallStat.unit}` : ` · ${t.allComplete}`}
        </span>
      </div>

      {/* 완독한 회차 — 통독 횟수와 다음 회차 시작. 버튼은 휴지 상태라 중립색 */}
      {cycle?.current_completed && (
        <div className="reading-hero__cycle pscroll-cycle">
          <span className="reading-hero__cycle-done">{t.cycleDone(cycle.completed_count)}</span>
          <button
            type="button"
            className="reading-hero__cycle-btn"
            onClick={handleStartCycle}
            disabled={startCycle.isPending}
          >
            {t.cycleStart(cycle.current_cycle + 1)}
          </button>
        </div>
      )}

      {showMap && (
        <div ref={mapPanelRef} className="pscroll-map-panel">
          <BibleProgressMap
            books={books}
            infoMap={infoMap}
            onBookSelect={onMapSelect}
            currentBookNumber={currentBookNumber}
          />
        </div>
      )}
    </section>
  )
}

export default ReadingSummaryCard
