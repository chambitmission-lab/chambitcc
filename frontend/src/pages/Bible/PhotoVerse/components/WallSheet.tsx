// 교회 카드 벽 — 성도들이 건 말씀 카드를 모아 보고, 한 장을 크게 본다.
// 크게 본 카드에서 '이 스타일로 나도 만들기'를 누르면 그 룩(사진·말씀 제외)이 내 편집기에 담긴다.

import { useEffect, useState } from 'react'
import { countPhotoVerse } from '../../../../api/photoVerse'
import type { WallCard } from '../../../../api/photoVerse'
import { useModalBackButton } from '../../../../hooks/useModalBackButton'
import { can } from '../../../../utils/access'
import { confirmDialog } from '../../../../utils/confirmDialog'
import { decodeRemix } from '../remix'
import type { RemixStyle } from '../remix'
import type { PhotoVerseTexts } from '../texts'
import { useWall, useWallMutations, wallCards } from '../useWall'

interface WallSheetProps {
  t: PhotoVerseTexts
  lang: 'ko' | 'en'
  /** 인트로에서 누른 카드 — 없으면 목록부터 */
  initial: WallCard | null
  onUseStyle: (remix: RemixStyle) => void
  onToast: (msg: string) => void
  onClose: () => void
}

const dayLabel = (iso: string | null, lang: 'ko' | 'en'): string => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(lang === 'ko' ? 'ko-KR' : 'en-US', { month: 'long', day: 'numeric' })
}

const WallSheet = ({ t, lang, initial, onUseStyle, onToast, onClose }: WallSheetProps) => {
  const [mine, setMine] = useState(false)
  const [open, setOpen] = useState<WallCard | null>(initial)
  const [busy, setBusy] = useState(false)
  const wall = useWall(mine, true)
  const cards = wallCards(wall.data)
  const { remove } = useWallMutations()
  const [isAdmin] = useState(() => can('admin:access'))
  useModalBackButton(onClose)

  useEffect(() => {
    countPhotoVerse('wall:view')
  }, [])

  const remix = open ? decodeRemix(open.remix) : null

  const takeDown = async (card: WallCard) => {
    if (busy) return
    if (!(await confirmDialog({ message: t.wallTakeDownAsk, confirmText: t.wallTakeDownYes, tone: 'danger' }))) return
    setBusy(true)
    try {
      await remove(card.id)
      setOpen(null)
      onToast(t.wallTakenDown)
    } catch (err) {
      onToast(err instanceof Error ? err.message : t.wallFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pv-sheet-overlay" onClick={onClose}>
      <div
        className="pv-sheet pv-wall-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t.wallTitle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pv-sheet__handle" aria-hidden="true" />
        <div className="pv-sheet__header">
          {open ? (
            <button type="button" className="pv-wall-back" onClick={() => setOpen(null)}>
              <span className="material-icons-round text-[18px]">arrow_back</span>
              {t.wallBack}
            </button>
          ) : (
            <h2 className="pv-sheet__title">{t.wallTitle}</h2>
          )}
          <button type="button" className="pv-sheet__close" aria-label={t.wallClose} onClick={onClose}>
            <span className="material-icons-round">close</span>
          </button>
        </div>

        {open ? (
          <div className="pv-sheet__body pv-wall-detail">
            <img
              className="pv-wall-detail__img"
              src={open.image_url}
              alt={open.verse_text ? `${open.verse_text} (${open.ref_label})` : open.ref_label}
              style={open.width && open.height ? { aspectRatio: `${open.width} / ${open.height}` } : undefined}
            />
            <p className="pv-wall-detail__ref">{open.ref_label}</p>
            <p className="pv-wall-detail__by">
              {open.author_name ?? t.wallAnonymous}
              {dayLabel(open.created_at, lang) && <> · {dayLabel(open.created_at, lang)}</>}
            </p>
            {remix && (
              <button type="button" className="pv-confirm brand-gradient" onClick={() => onUseStyle(remix)}>
                {t.wallUseStyle}
              </button>
            )}
            {(open.is_mine || isAdmin) && (
              <button type="button" className="pv-wall-detail__down" disabled={busy} onClick={() => void takeDown(open)}>
                {t.wallTakeDown}
              </button>
            )}
          </div>
        ) : (
          <div className="pv-sheet__body">
            <div className="pv-seg pv-seg--wide" role="radiogroup" aria-label={t.wallTitle}>
              {([false, true] as const).map((m) => (
                <button
                  key={String(m)}
                  type="button"
                  role="radio"
                  aria-checked={mine === m}
                  className={`pv-seg__item${mine === m ? ' pv-seg__item--active' : ''}`}
                  onClick={() => setMine(m)}
                >
                  {m ? t.wallTabMine : t.wallTabAll}
                </button>
              ))}
            </div>
            {wall.isLoading ? (
              <p className="pv-sheet__hint">{t.wallLoading}</p>
            ) : wall.isError ? (
              <p className="pv-sheet__hint">{t.wallFailed}</p>
            ) : cards.length === 0 ? (
              <p className="pv-sheet__hint">{mine ? t.wallMineEmpty : t.wallEmpty}</p>
            ) : (
              <div className="pv-wall-grid">
                {cards.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    className="pv-wall-cell"
                    aria-label={`${card.ref_label} · ${card.author_name ?? t.wallAnonymous}`}
                    onClick={() => setOpen(card)}
                  >
                    <img src={card.thumb_url ?? card.image_url} alt="" loading="lazy" decoding="async" />
                  </button>
                ))}
              </div>
            )}
            {wall.hasNextPage && (
              <button
                type="button"
                className="pv-wall-more"
                disabled={wall.isFetchingNextPage}
                onClick={() => void wall.fetchNextPage()}
              >
                {wall.isFetchingNextPage ? t.wallLoading : t.wallMore}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default WallSheet
