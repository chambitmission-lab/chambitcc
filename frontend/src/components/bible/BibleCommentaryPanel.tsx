import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  useChapterCommentaries,
  useCreateCommentary,
  useDeleteCommentary,
  useUpdateCommentary,
} from '../../hooks/useBibleCommentary'
import { useModalBackButton } from '../../hooks/useModalBackButton'
import { showToast } from '../../utils/toast'
import type {
  BibleCommentary,
  BibleCommentaryCreateRequest,
} from '../../types/bibleCommentary'
import { lazyModal } from '../../utils/lazyModal'
// 관리자 전용 에디터(20KB)는 열 때만
const BibleCommentaryEditor = lazyModal(() => import('./BibleCommentaryEditor'))
import BibleCommentaryItem, { CommentaryInkDefs } from './BibleCommentaryItem'
import CommentarySummaryFlow, { type ScriptureVerse } from './CommentarySummaryFlow'
import { genreStyle } from './bookGenre'
import { confirmDialog } from '../../utils/confirmDialog'
import { can } from '../../utils/access'
import './BibleCommentaryPanel.css'
import { SheetGrabber } from '../common/SheetGrabber'

interface BibleCommentaryPanelProps {
  bookNumber: number
  chapter: number
  bookNameKo: string
  /** 패널이 열려있을 때 표시할 절 번호 (이 절을 포함하는 해석만 보여줌). null 이면 장 전체 */
  focusVerse: number | null
  /** PC 도킹 패널 전용 — 본문에서 지금 읽는 절. 장 전체 해석일 때 이 절을 덮는 해석으로 따라간다 */
  followVerse?: number | null
  totalVerses?: number
  /** 절 번호 → 본문. 해석 위에 실제 말씀을 띄우는 데 쓴다 */
  verseTexts?: Map<number, string>
  onClose: () => void
}

const BibleCommentaryPanel = ({
  bookNumber,
  chapter,
  bookNameKo,
  focusVerse,
  followVerse,
  totalVerses,
  verseTexts,
  onClose,
}: BibleCommentaryPanelProps) => {
  const admin = can('bible:edit')
  const { data, isLoading } = useChapterCommentaries(bookNumber, chapter)

  const createMutation = useCreateCommentary()
  const updateMutation = useUpdateCommentary()
  const deleteMutation = useDeleteCommentary()

  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<BibleCommentary | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // 모바일/브라우저 뒤로가기로 홈까지 나가버리지 않고 이 패널만 닫히도록 처리
  useModalBackButton(onClose)

  const { summaries, verses, total } = useMemo(() => {
    const all = data?.items ?? []
    const filtered =
      focusVerse == null
        ? all
        : all.filter(
            (c) => c.verse_start <= focusVerse && c.verse_end >= focusVerse,
          )
    return {
      summaries: filtered.filter((c) => c.scope === 'summary'),
      verses: filtered.filter((c) => c.scope !== 'summary'),
      total: filtered.length,
    }
  }, [data, focusVerse])

  // ── 본문 따라가기 ──
  // 본문의 읽는 절이 다른 해석 구간으로 넘어갈 때만 패널을 옮긴다(같은 구간 안에서는 가만히).
  // 요약 해석을 먼저 잡고, 없으면 절별 해석. 패널 위에 마우스가 있으면 해석을 읽는 중이므로
  // (낭독 자동 스크롤이 본문을 내리는 경우 포함) 미뤘다가 마우스가 나갈 때 따라잡는다.
  const panelRef = useRef<HTMLElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const followedIdRef = useRef<number | null>(null)
  const followTargetId = useMemo(() => {
    if (followVerse == null || focusVerse != null) return null
    const covers = (c: BibleCommentary) =>
      c.verse_start <= followVerse && c.verse_end >= followVerse
    return (summaries.find(covers) ?? verses.find(covers))?.id ?? null
  }, [followVerse, focusVerse, summaries, verses])

  // ── 요약 해석 목차 ──
  // 한 번에 한 장면만 펼친다. undefined = 아직 손대지 않음(첫 장면을 펼쳐 둔다), null = 전부 접음
  const [openSummaryId, setOpenSummaryId] = useState<number | null | undefined>(undefined)
  const resolvedOpenId = openSummaryId === undefined ? (summaries[0]?.id ?? null) : openSummaryId
  const toggleSummary = useCallback(
    (id: number) => setOpenSummaryId(resolvedOpenId === id ? null : id),
    [resolvedOpenId],
  )

  const syncFollow = useCallback(() => {
    const scroller = scrollerRef.current
    if (!scroller || followTargetId == null || followedIdRef.current === followTargetId) return
    // 첫 위치 잡기는 예외 — 해석 버튼이 패널 자리에 있어 열자마자는 늘 hover 상태다
    if (followedIdRef.current != null && panelRef.current?.matches(':hover')) return
    if (!scroller.querySelector(`[data-commentary-id="${followTargetId}"]`)) return
    followedIdRef.current = followTargetId
    // 따라간 곳이 요약 해석이면 그 장면을 펼친다. 앞 장면이 접히며 자리가 바뀌므로
    // 펼침을 먼저 그리고, 위치는 그다음 프레임에 잰다
    const isSummary = summaries.some((c) => c.id === followTargetId)
    const scrollToTarget = () => {
      const el = scroller.querySelector<HTMLElement>(`[data-commentary-id="${followTargetId}"]`)
      if (!el) return
      const isFirst = el === scroller.querySelector('[data-commentary-id]')
      const top = isFirst
        ? 0
        : scroller.scrollTop + el.getBoundingClientRect().top - scroller.getBoundingClientRect().top
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      scroller.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' })
    }
    requestAnimationFrame(() => {
      if (isSummary) setOpenSummaryId(followTargetId)
      requestAnimationFrame(scrollToTarget)
    })
  }, [followTargetId, summaries])

  useEffect(() => {
    syncFollow()
  }, [syncFollow])

  const headerLabel =
    focusVerse != null
      ? `${bookNameKo} ${chapter}:${focusVerse}`
      : `${bookNameKo} ${chapter}장`

  /** 해석이 덮는 절 범위의 본문을 이어 붙인다 — 해석 위에 띄울 "읽는 말씀" */
  const scriptureFor = (c: BibleCommentary): string | null => {
    if (!verseTexts?.size) return null
    const parts: string[] = []
    for (let v = c.verse_start; v <= c.verse_end; v += 1) {
      const text = verseTexts.get(v)?.trim()
      if (text) parts.push(text)
    }
    return parts.length > 0 ? parts.join(' ') : null
  }

  /** 같은 범위를 절 번호와 함께 — 목차형 요약 해석의 본문 판이 쓴다 */
  const versesFor = (c: BibleCommentary): ScriptureVerse[] => {
    if (!verseTexts?.size) return []
    const out: ScriptureVerse[] = []
    for (let v = c.verse_start; v <= c.verse_end; v += 1) {
      const text = verseTexts.get(v)?.trim()
      if (text) out.push({ verse: v, text })
    }
    return out
  }

  const handleCreateClick = () => {
    setEditing(null)
    setErrorMessage(null)
    setEditorOpen(true)
  }

  const handleEditClick = (c: BibleCommentary) => {
    setEditing(c)
    setErrorMessage(null)
    setEditorOpen(true)
  }

  const handleDelete = async (c: BibleCommentary) => {
    if (
      !(await confirmDialog({
        title: '해석 삭제',
        message: '이 해석을 삭제할까요?',
        description: c.title || c.content.slice(0, 30),
        confirmText: '삭제',
        icon: 'delete_outline',
      }))
    ) {
      return
    }
    try {
      await deleteMutation.mutateAsync({
        id: c.id,
        bookNumber: c.book_number,
        chapter: c.chapter,
      })
      showToast('해석이 삭제되었습니다', 'success')
    } catch (e) {
      const msg = e instanceof Error ? e.message : '삭제 실패'
      showToast(msg, 'error')
    }
  }

  const handleSave = async (payload: BibleCommentaryCreateRequest) => {
    try {
      setErrorMessage(null)
      if (editing) {
        await updateMutation.mutateAsync({
          id: editing.id,
          payload: {
            verse_start: payload.verse_start,
            verse_end: payload.verse_end,
            title: payload.title,
            category: payload.category,
            content: payload.content,
          },
        })
        showToast('해석이 수정되었습니다', 'success')
      } else {
        await createMutation.mutateAsync(payload)
        showToast('해석이 추가되었습니다', 'success')
      }
      setEditorOpen(false)
      setEditing(null)
    } catch (e) {
      const msg = e instanceof Error ? e.message : '저장 실패'
      setErrorMessage(msg)
    }
  }

  return (
    <>
      {/* PC(lg+)에선 모달이 아니라 우측 도킹 패널 — 배경을 투명·통과 처리해
          본문을 읽고 절을 탭하면서 해석을 나란히 볼 수 있다 (본문 컬럼은 BibleStudy가 비켜줌).
          블러 없이 스크림만 — 전체화면 backdrop-filter는 긴 절 목록 위에서 저사양 폰의 열림을
          무겁게 한다(장 선택 시트와 같은 처방). 등장은 다른 성경 시트와 같은 공용 전환 */}
      <div
        className="sheet-backdrop fixed inset-0 bg-black/60 z-[110] flex items-end sm:items-center justify-center sm:p-4 overflow-hidden lg:top-14 lg:bg-transparent lg:pointer-events-none lg:items-stretch lg:justify-end lg:p-0"
        onClick={onClose}
        role="presentation"
      >
        <section
          ref={panelRef}
          onMouseLeave={syncFollow}
          className="cmt-panel sheet-rise relative w-full sm:max-w-[560px] bg-surface-container rounded-t-[28px] sm:rounded-[28px] overflow-hidden border-t sm:border border-[var(--card-border)] shadow-[0_-16px_48px_rgba(0,0,0,0.35)] flex flex-col lg:pointer-events-auto lg:w-[400px] xl:w-[430px] lg:max-w-none lg:!max-h-none lg:rounded-none lg:border-0 lg:border-l lg:shadow-[-12px_0_40px_rgba(0,0,0,0.25)]"
          style={{ ...genreStyle(bookNumber), maxHeight: 'calc(var(--vvh, 100dvh) * 0.92)' }}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label={`${headerLabel} 말씀 해석`}
        >
          <CommentaryInkDefs />
          {/* 헤더 — 색은 책 장르 액센트 하나로 통일해서 권 개관 시트와 같은 결로 읽힌다 */}
          <div className="relative shrink-0 flex items-center gap-3 px-5 pt-5 pb-3.5 border-b border-[var(--card-border)]">
            <SheetGrabber onClose={onClose} className="w-9 h-1 rounded-full bg-[var(--text-muted)]/40 absolute left-1/2 -translate-x-1/2 top-2 sm:hidden" />
            <div className="min-w-0 flex-1">
              <p
                className="cmt-kicker text-[11px] font-bold tracking-[0.14em]"
                style={{ color: 'var(--genre)' }}
              >
                말씀 해석
              </p>
              <h3 className="cmt-head-title text-ink-strong text-[19px] font-bold tracking-[-0.025em] truncate">
                {headerLabel}
              </h3>
            </div>
            <button
              onClick={onClose}
              aria-label="닫기"
              className="cmt-close w-9 h-9 rounded-full flex items-center justify-center text-ink-muted hover:bg-[var(--surface-inset)] transition-colors shrink-0"
            >
              <span className="material-icons-round text-[20px]">close</span>
            </button>
          </div>

          {/* 본문 */}
          <div ref={scrollerRef} className="flex-1 overflow-y-auto overscroll-contain px-6 pb-6">
            {isLoading && (
              <div className="text-center py-10 text-ink-muted">
                <span className="material-icons-round animate-spin text-[28px]">refresh</span>
                <p className="cmt-note mt-2 text-[13.5px]">해석 불러오는 중...</p>
              </div>
            )}

            {!isLoading && total === 0 && (
              <div className="text-center py-12 px-4 text-ink-muted">
                <span className="material-icons-round text-[40px] opacity-40">auto_stories</span>
                <p className="cmt-empty mt-2 text-[15px] text-ink">아직 등록된 해석이 없습니다</p>
                {admin && (
                  <p className="mt-1 text-[13px]">
                    아래 버튼으로 첫 해석을 추가해보세요
                  </p>
                )}
              </div>
            )}

            {!isLoading && summaries.length > 0 && (
              <section>
                <SectionLabel text="요약 해석" count={summaries.length} />
                <CommentarySummaryFlow
                  summaries={summaries}
                  openId={resolvedOpenId}
                  onToggle={toggleSummary}
                  isAdmin={admin}
                  versesFor={versesFor}
                  onEdit={handleEditClick}
                  onDelete={handleDelete}
                />
              </section>
            )}

            {!isLoading && verses.length > 0 && (
              <section>
                <SectionLabel text="절별 해석" count={verses.length} />
                <div className="divide-y divide-[var(--card-border)]">
                  {verses.map((c) => (
                    <BibleCommentaryItem
                      key={c.id}
                      commentary={c}
                      isAdmin={admin}
                      scriptureText={scriptureFor(c)}
                      onEdit={handleEditClick}
                      onDelete={handleDelete}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* 관리자: 해석 추가 */}
          {admin && (
            <div className="shrink-0 px-6 py-3 border-t border-[var(--card-border)] bg-surface-container">
              <button
                onClick={handleCreateClick}
                className="cmt-ink-btn w-full inline-flex items-center justify-center gap-1.5 h-12 text-white text-[14px] font-bold"
              >
                {/* 버튼 면 = 뭉글한 잉크(번짐은 필터가 그리므로 그림자 없음) + 튄 잔점(필터 밖) */}
                <span className="cmt-ink-btn__blot" aria-hidden>
                  <i />
                </span>
                <i className="cmt-ink-btn__dot" aria-hidden style={{ width: 6, height: 6, right: -7, top: -5 }} />
                <i className="cmt-ink-btn__dot" aria-hidden style={{ width: 4, height: 4, left: -6, bottom: 9 }} />
                <i className="cmt-ink-btn__dot" aria-hidden style={{ width: 3.5, height: 3.5, right: 38, bottom: -7 }} />
                <span className="material-icons-round text-[19px]">add</span>
                해석 추가
              </button>
            </div>
          )}
        </section>
      </div>

      {editorOpen && (
        <BibleCommentaryEditor
          bookNumber={bookNumber}
          chapter={chapter}
          totalVerses={totalVerses}
          initialVerseStart={focusVerse ?? 1}
          initialVerseEnd={focusVerse ?? 1}
          existing={editing}
          saving={createMutation.isPending || updateMutation.isPending}
          errorMessage={errorMessage}
          onSave={handleSave}
          onClose={() => {
            setEditorOpen(false)
            setEditing(null)
          }}
        />
      )}
    </>
  )
}

interface SectionLabelProps {
  text: string
  count: number
}

/** 요약/절별 해석 그룹을 구분하는 규칙선 머리글 — 아이콘 칩 대신 지면 구분자로 */
const SectionLabel = ({ text, count }: SectionLabelProps) => (
  <div className="flex items-center gap-2.5 pt-6 pb-1">
    <span className="cmt-section text-[12px] font-bold tracking-[0.08em] text-ink-strong shrink-0">
      {text}
    </span>
    <span className="cmt-section-count text-[11.5px] text-ink-muted tabular-nums shrink-0">{count}</span>
    <span className="flex-1 h-px" style={{ background: 'var(--genre-line)' }} />
  </div>
)

export default BibleCommentaryPanel
