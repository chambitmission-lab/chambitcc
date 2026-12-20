import { useState } from 'react'
import { formatDotDate } from '../../utils/dateUtils'
import { Markdown } from '../../utils/markdown'
import {
  parseCommentary,
  stripLeadingHeading,
  titleEchoesScripture,
} from './commentaryContent'
import type { BibleCommentary } from '../../types/bibleCommentary'

interface BibleCommentaryItemProps {
  commentary: BibleCommentary
  isAdmin: boolean
  /** 이 해석이 다루는 실제 성경 본문. 없으면 해석 본문에서 뽑아낸 인용으로 대신한다 */
  scriptureText?: string | null
  /** 목차형 요약 해석 안에 들어갈 때 — 절 범위·제목은 목차 행이 이미 보여 주므로 본문만 그린다 */
  bare?: boolean
  onEdit?: (commentary: BibleCommentary) => void
  onDelete?: (commentary: BibleCommentary) => void
}

const formatRange = (c: BibleCommentary) =>
  c.verse_start === c.verse_end
    ? `${c.verse_start}절`
    : `${c.verse_start}-${c.verse_end}절`

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥']

/** 이보다 길면 접어두고 펼치게 한다 — 요약 해석은 본문이 열 절을 넘기도 한다 */
const SCRIPTURE_CLAMP = 180

/** 잉크 필터 — 성경 지도(#bmap-ink-*)·완주 카드(#bfin-ink-*)와 같은 붓 결.
 *  패널(BibleCommentaryPanel)이 한 번만 그린다. pen = 붓으로 그은 선의 일렁임 */
export const CommentaryInkDefs = () => (
  <svg width="0" height="0" className="cmt-ink-defs" aria-hidden>
    <filter id="cmt-ink-pen" x="-200%" y="-4%" width="500%" height="108%">
      <feTurbulence type="fractalNoise" baseFrequency="0.06 0.11" numOctaves="2" seed="7" result="n" />
      <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" result="rough" />
      <feGaussianBlur in="rough" stdDeviation="0.35" />
    </filter>
    {/* goo = 뭉글뭉글한 잉크 면(둥글게 녹이고 → 일렁이고 → 둘레 번짐) — 완주 카드 #bfin-ink-goo 와 같은 값 */}
    <filter id="cmt-ink-goo" x="-20%" y="-20%" width="140%" height="140%">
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
  </svg>
)

const ScriptureBlock = ({ text }: { text: string }) => {
  const [expanded, setExpanded] = useState(false)
  const long = text.length > SCRIPTURE_CLAMP

  return (
    <div className="cmt-scripture-block mt-3 pl-4">
      {/* 세로 붓 선 — 꾹 눌러 찍은 머리 → 붓이 마르며 가늘어지는 꼬리 + 튄 잔점 */}
      <span className="cmt-ink-rule" aria-hidden>
        <i />
      </span>
      <i className="cmt-ink-dot" aria-hidden />
      <p
        className={`commentary-scripture cmt-scripture text-[15.5px] leading-[1.8] text-ink-strong ${
          long && !expanded ? 'line-clamp-4' : ''
        }`}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="cmt-expand mt-1 text-[12.5px] font-bold"
          style={{ color: 'var(--genre)' }}
        >
          {expanded ? '본문 접기' : '본문 전체 보기'}
        </button>
      )}
    </div>
  )
}

interface CommentaryAdminActionsProps {
  commentary: BibleCommentary
  onEdit?: (commentary: BibleCommentary) => void
  onDelete?: (commentary: BibleCommentary) => void
}

/** 관리자용 수정·삭제 버튼 — 지면형·목차형 해석이 함께 쓴다 */
export const CommentaryAdminActions = ({ commentary, onEdit, onDelete }: CommentaryAdminActionsProps) => (
  <div className="flex gap-1.5 justify-end mt-4">
    {onEdit && (
      <button
        onClick={() => onEdit(commentary)}
        className="inline-flex items-center gap-1 px-3 h-8 rounded-full text-[12px] font-bold bg-[var(--brand-soft)] text-brand border border-[var(--brand-soft-strong)] hover:bg-[var(--brand-soft-strong)] transition-colors"
      >
        <span className="material-icons-round text-[15px]">edit</span>
        수정
      </button>
    )}
    {onDelete && (
      <button
        onClick={() => onDelete(commentary)}
        className="inline-flex items-center gap-1 px-3 h-8 rounded-full text-[12px] font-bold bg-red-500/8 dark:bg-red-500/10 text-red-600 dark:text-red-300 border border-red-500/20 dark:border-red-400/30 hover:bg-red-500/15 dark:hover:bg-red-500/20 transition-colors"
      >
        <span className="material-icons-round text-[15px]">delete_outline</span>
        삭제
      </button>
    )}
  </div>
)

/**
 * 말씀 해석 한 건.
 *
 * 카드가 아니라 한 편의 지면으로 그린다 — 테두리 대신 여백으로 나누고, 색은 책 장르
 * 액센트 하나만 쓴다. 저장된 본문은 같은 말을 여러 번 되풀이하는 정형문이라
 * parseCommentary가 성경 본문·요지·관찰·적용으로 나눠준 뒤에야 읽을 만해진다.
 * 강조는 emphasis="plain" — 금빛 글로우는 문장 단위로 칠해지면 오히려 눈을 지치게 한다.
 */
const BibleCommentaryItem = ({
  commentary,
  isAdmin,
  scriptureText,
  bare = false,
  onEdit,
  onDelete,
}: BibleCommentaryItemProps) => {
  // ★ 는 저장 본문의 "핵심" 표시 — 이 지면에는 받아 줄 자리가 없어 걷어낸다
  const parsed = parseCommentary(commentary.content.replace(/★\s?/g, ''), !!commentary.title)
  const scripture = scriptureText?.trim() || parsed.scripture
  // 절별 해석은 제목이 성경 본문 전문이라, 본문 블록과 나란히 두면 같은 문장이 두 번 보인다
  const title =
    commentary.title &&
    !titleEchoesScripture(commentary.title, scripture, commentary.scope)
      ? commentary.title
      : null

  const prose = (source: string, extraClass: string) => (
    <div className={`book-intro-prose cmt-prose text-[15px] leading-[1.85] text-ink ${extraClass}`}>
      <Markdown
        source={commentary.title ? stripLeadingHeading(source) : source}
        emphasis="plain"
      />
    </div>
  )

  return (
    <article
      className={bare ? '' : 'py-5 first:pt-1'}
      data-commentary-id={bare ? undefined : commentary.id}
    >
      {!bare && (
        <div className="flex items-baseline gap-2">
          <span
            className="cmt-meta text-[11.5px] font-bold tracking-[0.1em] shrink-0"
            style={{ color: 'var(--genre)' }}
          >
            {formatRange(commentary)}
          </span>
          {commentary.category && (
            <span className="cmt-meta cmt-meta--soft text-[11.5px] font-semibold text-ink-muted">
              {commentary.category}
            </span>
          )}
          {isAdmin && (
            <span className="ml-auto text-[11px] text-ink-muted tabular-nums shrink-0">
              {formatDotDate(commentary.updated_at)}
            </span>
          )}
        </div>
      )}

      {!bare && title && (
        <h4 className="cmt-item-title mt-1.5 text-[17px] font-bold tracking-[-0.02em] leading-[1.35] text-ink-strong">
          {title}
        </h4>
      )}

      {scripture && <ScriptureBlock text={scripture} />}

      {parsed.lead && (
        <p className="cmt-lead mt-3.5 text-[15px] leading-[1.7] font-semibold text-ink-strong">
          {parsed.lead}
        </p>
      )}

      {parsed.preface && prose(parsed.preface, parsed.lead ? 'mt-3' : 'mt-3.5')}

      {/* 800자 통짜 문단을 "첫째/둘째"에서 갈라 만든 관찰 블록 */}
      {parsed.observations.map((obs, i) => (
        <section key={`obs-${i}`} className="mt-4">
          <div className="flex items-baseline gap-1.5">
            <span
              className="cmt-obs-head text-[14px] font-bold shrink-0 leading-[1.5]"
              style={{ color: 'var(--genre)' }}
            >
              {CIRCLED[i] ?? '·'}
            </span>
            {obs.heading && (
              <h5 className="cmt-obs-head text-[14px] font-bold tracking-[-0.01em] text-ink-strong leading-[1.5]">
                {obs.heading}
              </h5>
            )}
          </div>
          <div className="book-intro-prose cmt-prose mt-1 pl-[1.35rem] text-[15px] leading-[1.85] text-ink">
            <Markdown source={obs.text} emphasis="plain" />
          </div>
        </section>
      ))}

      {parsed.body && prose(parsed.body, 'mt-4')}

      {parsed.closing && (
        <div className="cmt-scripture-block cmt-ink-soft mt-4 pl-3.5">
          {/* 맺음 문단 — 본문 인용과 같은 붓 선, 한 톤 옅고 가늘게 */}
          <span className="cmt-ink-rule" aria-hidden>
            <i />
          </span>
          <p className="cmt-lead text-[15px] leading-[1.75] font-semibold text-ink-strong">
            {parsed.closing}
          </p>
        </div>
      )}

      {parsed.application && (
        <section
          className="mt-4 rounded-2xl px-4 py-3.5"
          style={{ background: 'var(--genre-soft)' }}
        >
          <p
            className="cmt-meta flex items-center gap-1.5 text-[11.5px] font-bold tracking-[0.06em] mb-1"
            style={{ color: 'var(--genre)' }}
          >
            <span className="material-icons-round text-[15px]">wb_twilight</span>
            오늘의 적용
          </p>
          <p className="cmt-prose text-[14.5px] leading-[1.7] text-ink">{parsed.application}</p>
        </section>
      )}

      {isAdmin && (
        <CommentaryAdminActions commentary={commentary} onEdit={onEdit} onDelete={onDelete} />
      )}
    </article>
  )
}

export default BibleCommentaryItem
