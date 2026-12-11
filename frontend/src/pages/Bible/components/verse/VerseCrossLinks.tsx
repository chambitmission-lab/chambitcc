import type { MouseEvent } from 'react'
import { chapterVerse, formatRef, groupByBook, type CrossLink } from '../../data/crossRefs'

type Kind = CrossLink['kind']

const KIND_PREFIX: Record<Kind, string> = {
  quotes: '구약 인용',
  quotedBy: '신약에서 인용',
  parallel: '다른 복음서',
}

const KIND_ICON: Record<Kind, string> = {
  quotes: 'history_edu',
  quotedBy: 'east',
  parallel: 'view_column',
}

/** 3곳 이상일 때 접힌 요약 칩 문구 — "신약 8곳에서 인용" */
const KIND_SUMMARY: Record<Kind, (n: number) => string> = {
  quotes: (n) => `구약 ${n}곳 인용`,
  quotedBy: (n) => `신약 ${n}곳에서 인용`,
  parallel: (n) => `다른 복음서 ${n}곳`,
}

/** 이 개수부터는 칩을 펼치지 않고 요약 칩 하나로 접는다 */
const COLLAPSE_AT = 3

interface VerseCrossLinksProps {
  links: CrossLink[]
  /** 이어읽기 문단 안이면 인라인 아이콘 하나로 줄인다 (문단을 칩으로 끊지 않게) */
  inline?: boolean
  /** 시트를 연다 — 같은 묶음 안에서 넘겨 볼 수 있게 묶음 전체와 시작 위치를 넘긴다 */
  onOpen: (links: CrossLink[], index: number) => void
}

/** 종류별로 묶는다 (처음 나온 순서 유지) */
const groupByKind = (links: CrossLink[]) => {
  const groups = new Map<Kind, CrossLink[]>()
  for (const l of links) {
    const g = groups.get(l.kind)
    if (g) g.push(l)
    else groups.set(l.kind, [l])
  }
  return [...groups.entries()]
}

/**
 * 절 아래 연결 구절 — 종류마다 개수에 따라 모양이 바뀐다.
 *  - 1곳: 칩 하나 "구약 인용 · 이사야 7:14"
 *  - 2곳: 머리표 한 번 + 책별 칩 "다른 복음서 2 │ 마가복음 4:35-41 │ 누가복음 8:22-25"
 *  - 3곳 이상: 요약 칩 하나 "신약 8곳에서 인용 · 마태복음 외" → 시트에서 넘겨 읽기
 * 이어읽기에선 절 끝에 작은 고리 아이콘만 두고, 누르면 모든 연결을 시트에서 넘겨 본다.
 */
const VerseCrossLinks = ({ links, inline, onOpen }: VerseCrossLinksProps) => {
  if (!links.length) return null

  if (inline) {
    return (
      <button
        type="button"
        className="verse-crosslink-inline"
        onClick={(e) => {
          e.stopPropagation()
          onOpen(links, 0)
        }}
        title={
          links.length > 1
            ? `연결 구절 ${links.length}곳`
            : `${KIND_PREFIX[links[0].kind]} · ${formatRef(links[0].target)}`
        }
        aria-label={links.length > 1 ? `연결 구절 ${links.length}곳 보기` : `연결 구절 ${formatRef(links[0].target)} 보기`}
      >
        <span className="material-icons-round" aria-hidden>link</span>
      </button>
    )
  }

  return (
    <div className="verse-crosslinks">
      {groupByKind(links).map(([kind, group]) => {
        const open = (index: number) => (e: MouseEvent) => {
          e.stopPropagation()
          onOpen(group, index)
        }

        if (group.length === 1) {
          return (
            <button key={kind} type="button" className="verse-crosslink" onClick={open(0)}>
              <span className="verse-crosslink__kind">{KIND_PREFIX[kind]}</span>
              <span className="verse-crosslink__ref">{formatRef(group[0].target)}</span>
            </button>
          )
        }

        if (group.length >= COLLAPSE_AT) {
          const books = groupByBook(group)
          return (
            <button
              key={kind}
              type="button"
              className="verse-crosslink verse-crosslink--summary"
              onClick={open(0)}
              aria-label={`${KIND_SUMMARY[kind](group.length)} — 모두 보기`}
            >
              <span className="material-icons-round verse-crosslink__icon" aria-hidden>{KIND_ICON[kind]}</span>
              <span className="verse-crosslink__summary">{KIND_SUMMARY[kind](group.length)}</span>
              <span className="verse-crosslink__more">
                {books[0].name}
                {books.length > 1 ? ' 외' : ''}
              </span>
              <span className="material-icons-round verse-crosslink__chev" aria-hidden>chevron_right</span>
            </button>
          )
        }

        // 2곳 — 머리표 한 번 + 책별 칩
        return (
          <div key={kind} className="verse-crosslink-group">
            <span className="verse-crosslink-group__head">
              <span className="material-icons-round verse-crosslink__icon" aria-hidden>{KIND_ICON[kind]}</span>
              {KIND_PREFIX[kind]}
              <span className="verse-crosslink-group__count">{group.length}</span>
            </span>
            {groupByBook(group).map((book) =>
              book.items.length === 1 ? (
                <button
                  key={book.book}
                  type="button"
                  className="verse-crosslink verse-crosslink--book"
                  onClick={open(book.items[0].index)}
                >
                  <span className="verse-crosslink__book">{book.name}</span>
                  <span className="verse-crosslink__ref">{chapterVerse(book.items[0].link)}</span>
                </button>
              ) : (
              <span key={book.book} className="verse-crosslink verse-crosslink--book">
                <span className="verse-crosslink__book">{book.name}</span>
                {book.items.map(({ link, index }, i) => (
                  <span key={index} className="verse-crosslink__seg">
                    {i > 0 && <span className="verse-crosslink__dot" aria-hidden>·</span>}
                    <button
                      type="button"
                      className="verse-crosslink__ref"
                      onClick={open(index)}
                      aria-label={`${KIND_PREFIX[kind]} ${formatRef(link.target)} 보기`}
                    >
                      {chapterVerse(link)}
                    </button>
                  </span>
                ))}
              </span>
              ),
            )}
          </div>
        )
      })}
    </div>
  )
}

export default VerseCrossLinks
