import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useModalBackButton } from '../../../hooks/useModalBackButton'
import { usePassageVerses } from '../hooks/usePassageVerses'
import { useFeedTextScale, type FeedTextScale } from '../../../utils/feedTextScale'
import { SheetGrabber } from '../../../components/common/SheetGrabber'
import { canonicalBookName } from '../../Sermon/utils/sermonMeta'
import { chapterVerse, formatRef, groupByBook, type CrossLink } from '../data/crossRefs'

// 포털 시트라 <main data-text-scale> 를 상속받지 못한다 — GlossarySheet 와 같은 값으로 직접 세팅
const TEXT_MUL: Record<FeedTextScale, number> = { base: 1, large: 1.1, xlarge: 1.2 }

const KIND_LABEL: Record<CrossLink['kind'], string> = {
  quotes: '이 말씀이 인용한 구약',
  quotedBy: '이 말씀을 인용한 신약',
  parallel: '같은 사건을 기록한 다른 복음서',
}

const KIND_ICON: Record<CrossLink['kind'], string> = {
  quotes: 'history_edu',
  quotedBy: 'east',
  parallel: 'view_column',
}

/** 좌우로 이만큼 밀면 이전/다음 연결로 넘긴다 */
const SWIPE_PX = 50

interface CrossRefSheetProps {
  /** 넘겨 볼 연결 묶음 — 하나면 넘김 UI 없이 그 본문만 */
  links: CrossLink[]
  /** 처음 펼칠 위치 */
  initialIndex?: number
  onClose: () => void
}

/**
 * 연결 구절 칩을 탭하면 열리는 하단 시트 — 건너가지 않고도 그 본문을 바로 읽어 보게 하고,
 * 더 읽고 싶으면 그 자리로 이동한다. 대상 본문은 읽기 화면이 받아 둔 장이면 요청 없이 그 캐시에서 꺼낸다.
 * 연결이 여럿이면(“신약 8곳에서 인용”) 책별로 묶은 목록에서 고르거나 좌우로 넘겨 읽는다.
 */
const CrossRefSheet = ({ links, initialIndex = 0, onClose }: CrossRefSheetProps) => {
  useModalBackButton(onClose)
  const navigate = useNavigate()
  const textScale = useFeedTextScale()
  const [index, setIndex] = useState(() => Math.min(Math.max(initialIndex, 0), links.length - 1))
  const link = links[index]
  const { target } = link
  const { verses, isLoading } = usePassageVerses(target)
  const many = links.length > 1
  const touchX = useRef<number | null>(null)

  const go = (delta: number) => setIndex((i) => Math.min(Math.max(i + delta, 0), links.length - 1))

  // PC — ←/→ 로 넘긴다
  useEffect(() => {
    if (!many) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(i - 1, 0))
      else if (e.key === 'ArrowRight') setIndex((i) => Math.min(i + 1, links.length - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [many, links.length])

  const goToPassage = () => {
    onClose()
    navigate(`/bible/${target.b}/${target.c}?verse=${target.v}`)
  }

  const navBtn =
    'w-12 h-12 lg:w-[52px] lg:h-[52px] shrink-0 rounded-xl flex items-center justify-center bg-[var(--ig-secondary-background)] text-ink transition-colors hover:bg-[var(--brand-soft)] disabled:opacity-35 disabled:pointer-events-none'

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/50 sheet-backdrop sm:p-4"
      style={{ '--text-mul': TEXT_MUL[textScale] } as CSSProperties}
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-md lg:max-w-lg sheet-rise bg-background-light dark:bg-card-dark rounded-t-3xl sm:rounded-3xl overflow-hidden border border-black/[0.04] dark:border-white/[0.08] shadow-[0_-12px_40px_rgba(0,0,0,0.5)] sm:shadow-[0_12px_40px_rgba(0,0,0,0.6)]"
        onClick={(e) => e.stopPropagation()}
      >
        <SheetGrabber onClose={onClose} className="w-10 h-1 rounded-full bg-black/10 dark:bg-white/15 absolute left-1/2 -translate-x-1/2 top-2 sm:hidden" />

        <div className="relative z-10 px-5 pt-6 pb-5 lg:px-6 lg:pt-7 lg:pb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 lg:w-12 lg:h-12 rounded-xl flex items-center justify-center bg-[var(--brand-soft)] text-brand shrink-0">
              <span className="material-icons-round text-[22px] lg:text-[26px]">{KIND_ICON[link.kind]}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-brand text-[10.5px] lg:text-[length:calc(13px*var(--text-mul,1))] font-bold tracking-[0.06em]">
                {KIND_LABEL[link.kind]}
                {many && (
                  <span className="ml-1.5 tabular-nums">
                    · {index + 1} / {links.length}
                  </span>
                )}
              </p>
              <h3 className="text-ink-strong text-[18px] lg:text-[length:calc(21px*var(--text-mul,1))] font-bold tracking-[-0.015em] truncate">
                {formatRef(target)}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="w-9 h-9 lg:w-11 lg:h-11 rounded-full flex items-center justify-center text-gray-500 dark:text-white/55 hover:bg-gray-100 dark:hover:bg-white/[0.06] transition-colors shrink-0"
            >
              <span className="material-icons-round text-[20px]">close</span>
            </button>
          </div>

          {/* 여럿이면 책끼리 묶은 목록 — “마태복음 5:43 · 19:19 · 22:39” 에서 바로 고른다 */}
          {many && (
            <div className="mt-3.5 flex flex-wrap gap-1.5" role="tablist" aria-label="연결 구절 목록">
              {groupByBook(links).map((book) => (
                <div
                  key={book.book}
                  className="inline-flex items-center gap-0.5 rounded-[10px] bg-black/[0.04] dark:bg-white/[0.06] pl-2.5 pr-1 py-1 text-[12.5px] lg:text-[length:calc(14px*var(--text-mul,1))]"
                >
                  <span className="mr-1 text-ink-muted font-medium">{book.name}</span>
                  {book.items.map(({ link: l, index: i }) => (
                    <button
                      key={i}
                      type="button"
                      role="tab"
                      aria-selected={i === index}
                      aria-label={formatRef(l.target)}
                      onClick={() => setIndex(i)}
                      className={`min-h-[30px] rounded-md px-1.5 font-bold tabular-nums transition-colors ${
                        i === index ? 'bg-brand text-white' : 'text-brand hover:bg-[var(--brand-soft)]'
                      }`}
                    >
                      {chapterVerse(l)}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* 여럿을 넘길 땐 문구 줄을 늘 한 줄로 잡아 둔다 — 있다 없다 하면 시트 높이가 출렁인다 */}
          {(link.label || many) && (
            <p
              className={`mt-3 text-[13px] lg:text-[length:calc(15px*var(--text-mul,1))] font-semibold text-ink-muted break-keep ${
                many ? 'truncate' : ''
              }`}
              title={many ? link.label : undefined}
            >
              {link.label ? (link.kind === 'parallel' ? link.label : `“${link.label}”`) : '\u00a0'}
            </p>
          )}

          {/* 대상 본문 — 길면(평행 본문은 10절 넘기도) 시트 안에서만 스크롤. 여럿이면 좌우로 밀어 넘긴다 */}
          <div
            key={index /* 넘길 때마다 칸 스크롤을 맨 위로 */}
            className={`mt-3 overflow-y-auto rounded-xl bg-[var(--ig-secondary-background)] px-4 py-3 ${
              // 여럿이면 본문 칸 높이를 고정 — 구절마다 길이가 달라도 시트가 들락날락하지 않게(넘치면 칸 안에서 스크롤)
              many
                ? 'h-[min(32dvh,calc(11rem*var(--text-mul,1)))] lg:h-[min(38dvh,calc(13rem*var(--text-mul,1)))]'
                : 'max-h-[min(45dvh,22rem)]'
            }`}
            onTouchStart={many ? (e) => (touchX.current = e.touches[0].clientX) : undefined}
            onTouchEnd={
              many
                ? (e) => {
                    if (touchX.current === null) return
                    const dx = e.changedTouches[0].clientX - touchX.current
                    touchX.current = null
                    if (Math.abs(dx) >= SWIPE_PX) go(dx < 0 ? 1 : -1)
                  }
                : undefined
            }
          >
            {isLoading ? (
              <p className="text-[13px] text-ink-muted">본문을 불러오는 중…</p>
            ) : verses.length ? (
              verses.map((v) => (
                <p
                  key={v.id}
                  className="text-[14.5px] lg:text-[length:calc(17px*var(--text-mul,1))] leading-[1.8] text-ink break-keep [&+&]:mt-1.5"
                >
                  <sup className="mr-1 text-[10.5px] font-bold text-brand">{v.verse}</sup>
                  {v.text}
                </p>
              ))
            ) : (
              <p className="text-[13px] text-ink-muted">본문을 불러오지 못했어요.</p>
            )}
          </div>

          <div className="mt-4 flex items-stretch gap-2">
            {many && (
              <button type="button" className={navBtn} onClick={() => go(-1)} disabled={index === 0} aria-label="이전 연결 구절">
                <span className="material-icons-round text-[22px]">chevron_left</span>
              </button>
            )}
            <button
              type="button"
              onClick={goToPassage}
              className="min-w-0 flex-1 flex items-center gap-2 rounded-xl bg-[var(--brand-soft)] px-3.5 py-3 lg:min-h-[52px] lg:px-4 text-left transition-colors hover:bg-[var(--brand-soft-strong)]"
            >
              <span className="material-icons-round text-[17px] text-brand shrink-0">auto_stories</span>
              <span className="min-w-0 flex-1 truncate text-[12.5px] lg:text-[length:calc(15px*var(--text-mul,1))] font-bold text-brand">
                {many ? `${canonicalBookName(target.b)} ${target.c}장 앞뒤로 읽기` : `${formatRef(target)} 앞뒤로 읽으러 가기`}
              </span>
              <span className="material-icons-round text-[18px] text-brand shrink-0">chevron_right</span>
            </button>
            {many && (
              <button
                type="button"
                className={navBtn}
                onClick={() => go(1)}
                disabled={index === links.length - 1}
                aria-label="다음 연결 구절"
              >
                <span className="material-icons-round text-[22px]">chevron_right</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default CrossRefSheet
