import { useMemo } from 'react'
import { useAuth } from '../../../hooks/useAuth'
import { useBookReadingProgress } from '../../../hooks/useBibleReading'
import './BookFinishCard.css'

/**
 * 책 마지막 장 끝 — "한 권 완주" 카드 (bfin- 접두사).
 * 장 끝 도장 바로 아래에서 책 단위 성취를 보여 주고, 다음 책 이어 읽기 / 성경 목록으로 길을 연다.
 * 마지막 장 끝에서 › 가 꺼져 막다른 길이던 자리를 대신한다.
 */

// 장 구슬로 보여 줄 최대 장 수 — 넘으면(시편·이사야 등) 진행 막대로 바꾼다
const MAX_BEADS = 50
const RING_R = 26
const RING_C = 2 * Math.PI * RING_R

/** 목적격 조사 — 받침 있으면 '을'(요한복음을), 없으면 '를'(창세기를) */
const eulReul = (word: string) => {
  const last = word.charCodeAt(word.length - 1)
  if (last < 0xac00 || last > 0xd7a3) return '를'
  return (last - 0xac00) % 28 === 0 ? '를' : '을'
}

/** 잉크 필터 — /bible 이어 읽기 카드(ResumeReadingCard #resume-ink-*)와 같은 값.
 *  goo = 뭉글뭉글한 방울·알약(둥글게 녹이고 → 일렁이고 → 둘레 번짐), pen = 붓으로 그은 선, wash = 옅게 번진 얼룩 */
const inkDefs = (
  <svg width="0" height="0" className="bfin__defs" aria-hidden>
    <filter id="bfin-ink-goo" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b" />
      <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" result="goo" />
      <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="4" result="n" />
      <feDisplacementMap in="goo" in2="n" scale="8" xChannelSelector="R" yChannelSelector="G" result="rough" />
      <feGaussianBlur in="rough" stdDeviation="4" result="halo" />
      <feComponentTransfer in="halo" result="bleed">
        <feFuncA type="linear" slope="0.38" />
      </feComponentTransfer>
      <feMerge>
        <feMergeNode in="bleed" />
        <feMergeNode in="rough" />
      </feMerge>
    </filter>
    <filter id="bfin-ink-pen" x="-15%" y="-15%" width="130%" height="130%">
      <feTurbulence type="fractalNoise" baseFrequency="0.1" numOctaves="2" seed="7" />
      <feDisplacementMap in="SourceGraphic" scale="3.5" />
    </filter>
    <filter id="bfin-ink-wash" x="-15%" y="-40%" width="130%" height="180%">
      <feTurbulence type="fractalNoise" baseFrequency="0.07 0.12" numOctaves="2" seed="11" result="n" />
      <feDisplacementMap in="SourceGraphic" in2="n" scale="6" result="rough" />
      <feGaussianBlur in="rough" stdDeviation="0.6" />
    </filter>
  </svg>
)

/** 버튼 뒤 잉크 면 + 튄 잔점(잔점은 goo 문턱에 지워지지 않게 필터 밖) */
const buttonInk = (
  <>
    <span className="bfin__blot" aria-hidden>
      <i className="bfin__blot-body" />
    </span>
    <i className="bfin__dot" aria-hidden style={{ width: 7, height: 7, right: -9, top: -5 }} />
    <i className="bfin__dot" aria-hidden style={{ width: 5, height: 5, left: -8, bottom: 12 }} />
    <i className="bfin__dot" aria-hidden style={{ width: 4, height: 4, right: 26, bottom: -9 }} />
  </>
)

interface NextBook {
  name: string
  chapterCount: number
  testament: 'OLD' | 'NEW'
}

interface Props {
  bookId: number
  bookName: string
  totalChapters: number
  currentChapter: number
  /** 지금 장을 다 읽었는지 — 서버 책 진행률보다 최신이라 덮어쓴다. null = 모름(비로그인) */
  currentChapterDone: boolean | null
  nextBook: NextBook | null
  onNextBook: () => void
  onPickBook: () => void
  onChapterChange: (chapter: number) => void
}

const BookFinishCard = ({
  bookId,
  bookName,
  totalChapters,
  currentChapter,
  currentChapterDone,
  nextBook,
  onNextBook,
  onPickBook,
  onChapterChange,
}: Props) => {
  const { isLoggedIn } = useAuth()
  const loggedIn = isLoggedIn()
  const { data: bookProgress } = useBookReadingProgress(bookId, loggedIn)

  const doneSet = useMemo(() => {
    const set = new Set<number>()
    bookProgress?.chapters?.forEach(c => {
      if (c.completed) set.add(c.chapter)
    })
    if (currentChapterDone === true) set.add(currentChapter)
    if (currentChapterDone === false) set.delete(currentChapter)
    return set
  }, [bookProgress, currentChapter, currentChapterDone])

  const hasProgress = loggedIn && !!bookProgress
  const done = doneSet.size
  const complete = hasProgress && done >= totalChapters
  const firstUnread = useMemo(() => {
    for (let ch = 1; ch <= totalChapters; ch++) if (!doneSet.has(ch)) return ch
    return null
  }, [doneSet, totalChapters])

  const title = complete
    ? `${bookName}${eulReul(bookName)} 다 읽었어요`
    : `${bookName} 마지막 장까지 왔어요`
  const sub = !hasProgress
    ? `총 ${totalChapters}장 · 마지막 장이에요`
    : complete
      ? `${totalChapters}장 모두 읽음 · 한 권을 마쳤어요`
      : `${totalChapters}장 중 ${done}장 읽음`

  return (
    <section className={`bfin${complete ? ' bfin--complete' : ''}`} aria-label={title}>
      {inkDefs}
      {/* 넓은 화면(카드 폭 기준)에선 왼쪽 제목·진행 | 오른쪽 이어서 읽기 */}
      <div className="bfin__layout">
      <div className="bfin__head">
        {hasProgress && (
          <div className="bfin__ring" aria-hidden>
            {/* 완주 = 꾹 떨어진 잉크 방울 + 흰 체크, 읽는 중 = 붓으로 그은 진행 원 */}
            {complete ? (
              <>
                <span className="bfin__blob"><i /></span>
                <i className="bfin__dot" style={{ width: 6, height: 6, right: -3, top: 2 }} />
                <i className="bfin__dot" style={{ width: 4, height: 4, left: -4, bottom: 8 }} />
                <i className="bfin__dot" style={{ width: 3.5, height: 3.5, right: 4, bottom: -4 }} />
              </>
            ) : (
            <svg viewBox="0 0 64 64">
              <circle className="bfin__ring-track" cx="32" cy="32" r={RING_R} />
              <circle
                className="bfin__ring-fill"
                cx="32"
                cy="32"
                r={RING_R}
                strokeDasharray={RING_C}
                strokeDashoffset={RING_C * (1 - Math.min(1, done / totalChapters))}
              />
            </svg>
            )}
            {complete ? (
              <svg className="bfin__ring-check" viewBox="0 0 24 24">
                <path d="M5 12.5l4.2 4.2L19 7" />
              </svg>
            ) : (
              <span className="bfin__ring-num">
                {done}
                <small>/{totalChapters}</small>
              </span>
            )}
          </div>
        )}
        <div className="bfin__titles">
          <span className="bfin__eyebrow">
            <i className="bfin__eyebrow-wash" aria-hidden />
            {complete ? '한 권 완주' : '책의 끝'}
          </span>
          <h3 className="bfin__title">{title}</h3>
          <p className="bfin__sub">{sub}</p>
        </div>
      </div>

      {/* 장 구슬 — 안 읽은 장을 누르면 그 장으로 바로 간다 */}
      {hasProgress && !complete && (
        totalChapters <= MAX_BEADS ? (
          <div className="bfin__beads" role="list">
            {Array.from({ length: totalChapters }, (_, i) => i + 1).map(ch => {
              const read = doneSet.has(ch)
              return (
                <button
                  key={ch}
                  type="button"
                  role="listitem"
                  className={`bfin__bead${read ? ' is-read' : ''}${ch === currentChapter ? ' is-here' : ''}`}
                  onClick={() => onChapterChange(ch)}
                  aria-label={`${ch}장 ${read ? '읽음' : '안 읽음'}`}
                >
                  {ch}
                </button>
              )
            })}
          </div>
        ) : (
          <div className="bfin__bar" aria-hidden>
            <i style={{ width: `${(done / totalChapters) * 100}%` }} />
          </div>
        )
      )}

      {hasProgress && !complete && firstUnread !== null && (
        <button type="button" className="bfin__fill-gap" onClick={() => onChapterChange(firstUnread)}>
          안 읽은 {firstUnread}장부터 채우기
        </button>
      )}

      <div className="bfin__actions">
        {nextBook && (
          <button type="button" className="bfin__next" onClick={onNextBook}>
            {buttonInk}
            <span className="bfin__next-text">
              <span className="bfin__next-kicker">이어서 읽기</span>
              <span className="bfin__next-name">{nextBook.name} 1장</span>
              <span className="bfin__next-meta">
                {nextBook.testament === 'NEW' ? '신약' : '구약'} · {nextBook.chapterCount}장
              </span>
            </span>
            <span className="bfin__next-arrow" aria-hidden>
              <svg viewBox="0 0 24 24">
                <path d="M5 12h13M13 6l6 6-6 6" />
              </svg>
            </span>
          </button>
        )}
        <button
          type="button"
          className={`bfin__list${nextBook ? '' : ' bfin__list--solo'}`}
          onClick={onPickBook}
        >
          {!nextBook && buttonInk}
          <svg viewBox="0 0 24 24" aria-hidden>
            <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
            <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
            <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
            <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
          </svg>
          {nextBook ? '다른 책 고르기' : '성경 목록으로'}
        </button>
      </div>
      </div>
    </section>
  )
}

export default BookFinishCard
