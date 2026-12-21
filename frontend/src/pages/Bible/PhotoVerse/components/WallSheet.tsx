// 교회 카드 벽 — 성도들이 건 말씀 카드를 모아 보고, 한 장을 크게 본다.
// 크게 본 카드에서 '이 스타일로 나도 만들기'를 누르면 그 룩(사진·말씀 제외)이 내 편집기에 담긴다.
// 크게 본 카드 아래에서 좋아요와 짧은 댓글을 남긴다 — 좋아요는 수만, 댓글은 쓴 사람 이름이 보인다.

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { WALL_COMMENT_MAX, countPhotoVerse } from '../../../../api/photoVerse'
import type { WallCard, WallComment } from '../../../../api/photoVerse'
import { useModalBackButton } from '../../../../hooks/useModalBackButton'
import { can } from '../../../../utils/access'
import { confirmDialog } from '../../../../utils/confirmDialog'
import { decodeRemix } from '../remix'
import type { RemixStyle } from '../remix'
import type { PhotoVerseTexts } from '../texts'
import { useWall, useWallComments, useWallMutations, wallCards } from '../useWall'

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
  const { remove, like, comment, uncomment, report } = useWallMutations()
  const comments = useWallComments(open?.id ?? null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [isAdmin] = useState(() => can('admin:access'))
  useModalBackButton(onClose)

  useEffect(() => {
    countPhotoVerse('wall:view')
  }, [])

  const remix = open ? decodeRemix(open.remix) : null

  // 좋아요 — 누르는 즉시 바뀌고, 서버가 거절하면 되돌린다
  const toggleLike = async (card: WallCard) => {
    const on = !card.liked
    setOpen({ ...card, liked: on, like_count: Math.max(0, card.like_count + (on ? 1 : -1)) })
    try {
      const res = await like(card.id, on)
      setOpen((cur) => (cur && cur.id === card.id ? { ...cur, ...res } : cur))
      if (on) countPhotoVerse('wall:like')
    } catch (err) {
      setOpen((cur) => (cur && cur.id === card.id ? { ...cur, liked: card.liked, like_count: card.like_count } : cur))
      onToast(err instanceof Error ? err.message : t.wallFailed)
    }
  }

  const sendComment = async (e: FormEvent, card: WallCard) => {
    e.preventDefault()
    const body = draft.trim()
    if (!body || sending) return
    setSending(true)
    try {
      await comment(card.id, body)
      setDraft('')
      setOpen((cur) => (cur && cur.id === card.id ? { ...cur, comment_count: cur.comment_count + 1 } : cur))
      countPhotoVerse('wall:comment')
    } catch (err) {
      onToast(err instanceof Error ? err.message : t.wallCommentFailed)
    } finally {
      setSending(false)
    }
  }

  const removeComment = async (card: WallCard, c: WallComment) => {
    if (!(await confirmDialog({ message: t.wallCommentDeleteAsk, confirmText: t.wallCommentDeleteYes, tone: 'danger' }))) return
    try {
      await uncomment(card.id, c.id)
      setOpen((cur) => (cur && cur.id === card.id ? { ...cur, comment_count: Math.max(0, cur.comment_count - 1) } : cur))
    } catch (err) {
      onToast(err instanceof Error ? err.message : t.wallFailed)
    }
  }

  const reportComment = async (card: WallCard, c: WallComment) => {
    if (!(await confirmDialog({ message: t.wallCommentReportAsk, confirmText: t.wallCommentReportYes, tone: 'danger' }))) return
    try {
      await report(card.id, c.id)
      countPhotoVerse('wall:report')
      onToast(t.wallCommentReported)
    } catch (err) {
      onToast(err instanceof Error ? err.message : t.wallFailed)
    }
  }

  const openCard = (card: WallCard | null) => {
    setDraft('')
    setOpen(card)
  }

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
            <button type="button" className="pv-wall-back" onClick={() => openCard(null)}>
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
            <button
              type="button"
              className={`pv-wall-like${open.liked ? ' pv-wall-like--on' : ''}`}
              aria-pressed={open.liked}
              onClick={() => void toggleLike(open)}
            >
              <span className="material-icons-round" aria-hidden="true">{open.liked ? 'favorite' : 'favorite_border'}</span>
              <span>{open.liked ? t.wallLiked : t.wallLike}</span>
              {open.like_count > 0 && <span className="pv-wall-like__count">{open.like_count}</span>}
            </button>
            {remix && (
              <button type="button" className="pv-confirm brand-gradient" onClick={() => onUseStyle(remix)}>
                {t.wallUseStyle}
              </button>
            )}
            <section className="pv-wall-comments" aria-label={t.wallCommentsTitle(open.comment_count)}>
              <h3 className="pv-wall-comments__title">{t.wallCommentsTitle(comments.data?.length ?? open.comment_count)}</h3>
              {comments.data && comments.data.length === 0 && <p className="pv-wall-comments__empty">{t.wallCommentEmpty}</p>}
              {comments.data && comments.data.length > 0 && (
                <ul className="pv-wall-comments__list">
                  {comments.data.map((c) => (
                    <li key={c.id} className="pv-wall-comment">
                      <p className="pv-wall-comment__head">
                        <b>{c.author_name}</b>
                        {dayLabel(c.created_at, lang) && <span>{dayLabel(c.created_at, lang)}</span>}
                      </p>
                      <p className="pv-wall-comment__body">{c.body}</p>
                      {c.can_delete && (
                        <button
                          type="button"
                          className="pv-wall-comment__del"
                          aria-label={t.wallCommentDelete}
                          onClick={() => void removeComment(open, c)}
                        >
                          <span className="material-icons-round text-[18px]">close</span>
                        </button>
                      )}
                      {/* 지울 수 있는 사람(쓴 사람·카드 주인·관리자)에겐 지우기만 — 나머지에겐 신고 */}
                      {c.can_report && !c.can_delete && (
                        <button type="button" className="pv-wall-comment__report" onClick={() => void reportComment(open, c)}>
                          {t.wallCommentReport}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <form className="pv-wall-comments__form" onSubmit={(e) => void sendComment(e, open)}>
                <input
                  type="text"
                  value={draft}
                  maxLength={WALL_COMMENT_MAX}
                  placeholder={t.wallCommentPlaceholder}
                  aria-label={t.wallCommentPlaceholder}
                  enterKeyHint="send"
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button type="submit" disabled={!draft.trim() || sending}>
                  {t.wallCommentSend}
                </button>
              </form>
              <p className="pv-wall-comments__note">{t.wallCommentNote}</p>
            </section>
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
                    onClick={() => openCard(card)}
                  >
                    <img src={card.thumb_url ?? card.image_url} alt="" loading="lazy" decoding="async" />
                    {(card.like_count > 0 || card.comment_count > 0) && (
                      <span className="pv-wall-cell__react" aria-hidden="true">
                        {card.like_count > 0 && (
                          <span>
                            <span className="material-icons-round">favorite</span>
                            {card.like_count}
                          </span>
                        )}
                        {card.comment_count > 0 && (
                          <span>
                            <span className="material-icons-round">chat_bubble_outline</span>
                            {card.comment_count}
                          </span>
                        )}
                      </span>
                    )}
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
