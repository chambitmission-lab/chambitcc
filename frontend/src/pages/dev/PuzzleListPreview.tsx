// dev — 말씀 퍼즐 카드 오른쪽(장 목록) 개편 시안 비교 (/#/dev/puzzle-list?v=a|b|c|d|now&state=progress|done)
// 왼쪽 그림은 그대로 두고, 오른쪽 패널만 바꿔 본다. 표본 = 창조 퍼즐.
import { useId, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Puzzle, PuzzlePiece } from '../../api/puzzles'
import { PUZZLE_IMAGES } from '../../api/puzzles'
import { PuzzleCard } from '../../components/puzzle/PuzzleTab'
import { buildEdges, MARGIN, piecePath } from '../../components/puzzle/jigsaw'
import '../../components/puzzle/PuzzleTab.css'
import '../../pages/Garden/Garden.css'
import './puzzleListPreview.css'
import './puzzleListPartsPreview.css'

// [책 번호, 책, 장, 한 줄, 절 수] — 칸 순서(가운데 = 핵심 장)
const PIECES: Array<[number, string, number, string, number]> = [
  [1, '창세기', 2, '에덴동산과 첫 사람', 25],
  [19, '시편', 8, '주의 이름이 온 땅에 아름다워', 9],
  [19, '시편', 19, '하늘이 하나님의 영광을', 14],
  [19, '시편', 104, '주께서 지으신 것이 어찌 많은지', 35],
  [1, '창세기', 1, '빛이 있으라', 31],
  [18, '욥기', 38, '내가 땅의 기초를 놓을 때', 41],
  [23, '이사야', 40, '땅 끝까지 창조하신 이', 31],
  [43, '요한복음', 1, '태초에 말씀이 계시니라', 51],
  [51, '골로새서', 1, '만물이 그로 말미암아', 29],
]

const makePuzzle = (state: string): Puzzle => {
  const done = state === 'done'
  const on = new Set(done ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [1, 4, 5, 8])
  const pieces: PuzzlePiece[] = PIECES.map(([book, book_name, chapter, label, total], index) => ({
    index, book, book_name, chapter, label,
    total_verses: total,
    read_verses: on.has(index) ? total : index === 7 ? 18 : index === 2 ? 5 : 0,
    collected: on.has(index),
  }))
  const count = pieces.filter((p) => p.collected).length
  return {
    key: 'creation',
    title: '천지를 지으시다',
    subtitle: '빛이 있으라 하시니 빛이 있었고',
    title_key: 'puzzle_creation',
    verse: { book: 1, chapter: 1, verse: 1, book_name: '창세기', text: '태초에 하나님이 천지를 창조하시니라' },
    pieces,
    collected_count: count,
    total_pieces: 9,
    ready: count === 9 && !done,
    completed: done,
    completed_at: done ? new Date().toISOString() : null,
    best_seconds: done ? 21 : null,
  }
}

const EDGES = buildEdges('creation')
const IMG = PUZZLE_IMAGES.creation
const fmt = (s: number) => `${Math.floor(s / 60)}분 ${String(s % 60).padStart(2, '0')}초`
const ref = (p: PuzzlePiece) => `${p.book_name} ${p.chapter}장`

/** 진짜 조각 모양 썸네일 — 모은 조각은 그림 그 자리, 못 모은 조각은 빈 자리(점선) */
const PieceThumb: React.FC<{ p: PuzzlePiece; size: number; on: boolean }> = ({ p, size, on }) => {
  const id = useId().replace(/:/g, '')
  const c = p.index % 3
  const r = Math.floor(p.index / 3)
  const d = piecePath(EDGES[p.index])
  const vb = `${-MARGIN} ${-MARGIN} ${1 + MARGIN * 2} ${1 + MARGIN * 2}`
  return (
    <svg className={`pzl-thumb ${on ? 'is-on' : ''}`} viewBox={vb} width={size} height={size} aria-hidden>
      <defs>
        <clipPath id={id}>
          <path d={d} />
        </clipPath>
      </defs>
      <path d={d} className="pzl-thumb-bed" />
      <image href={IMG} x={-c} y={-r} width={3} height={3} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} className="pzl-thumb-img" />
      <path d={d} className="pzl-thumb-edge" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** 왼쪽 그림 — 지금 그대로 + 오른쪽에서 가리킨 칸만 빛 테두리 */
const Art: React.FC<{ puzzle: Puzzle; hot: number | null; mode?: string }> = ({ puzzle, hot, mode = '0' }) =>
  mode === '0' ? <ArtInner puzzle={puzzle} hot={hot} /> : (
    <div className={`pzl-artwrap m${mode}`} style={{ ['--art' as string]: `url(${IMG})` }}>
      <ArtInner puzzle={puzzle} hot={hot} />
    </div>
  )

const ArtInner: React.FC<{ puzzle: Puzzle; hot: number | null }> = ({ puzzle, hot }) => (
  <div className={`pzt-art ${puzzle.completed ? 'pzl-art-whole' : ''}`} style={puzzle.completed ? { backgroundImage: `url(${IMG})` } : undefined}>
    <div className="pzt-grid">
      {puzzle.pieces.map((p) => (
        <div key={p.index} className={`pzt-cell ${p.collected || puzzle.completed ? 'is-on' : ''} ${hot === p.index ? 'pzl-hot' : ''}`}>
          <span
            className="pzt-cell-img"
            style={{ backgroundImage: `url(${IMG})`, backgroundPosition: `${(p.index % 3) * 50}% ${Math.floor(p.index / 3) * 50}%` }}
          />
          {!p.collected && !puzzle.completed && <span className="pzt-cell-label">{ref(p)}</span>}
        </div>
      ))}
    </div>
    {puzzle.completed && (
      <div className="pzt-art-verse">
        <p>{puzzle.verse.text}</p>
        <span>창세기 1:1</span>
      </div>
    )}
  </div>
)

const PlayButton: React.FC<{ puzzle: Puzzle; quiet?: boolean }> = ({ puzzle, quiet }) =>
  puzzle.ready || puzzle.completed ? (
    <button type="button" className={`pzl-play ${quiet ? 'is-quiet' : ''}`}>
      <span className="material-icons-round" aria-hidden>extension</span>
      {puzzle.completed ? '다시 맞추기' : '퍼즐 맞추기'}
    </button>
  ) : null

const statusText = (p: PuzzlePiece) =>
  p.collected ? null : p.read_verses > 0 ? `${p.read_verses}/${p.total_verses}절` : '읽기'

/* ───────────── A. 조각 판 — 목록이 곧 퍼즐판 ───────────── */
const PanelA: React.FC<{ puzzle: Puzzle; hot: number | null; setHot: (n: number | null) => void }> = ({ puzzle, hot, setHot }) => {
  const [sel, setSel] = useState<number>(() => puzzle.pieces.find((p) => !p.collected)?.index ?? 4)
  const cur = puzzle.pieces[sel]
  return (
    <div className="pzl-body pzl-a">
      <header className="pzl-head">
        <div>
          <h2>{puzzle.title}</h2>
          <p>{puzzle.subtitle}</p>
        </div>
        <span className="pzl-count"><b>{puzzle.collected_count}</b>/9 조각</span>
      </header>

      <svg className="pzl-tray" viewBox="-30 -30 360 360" role="group" aria-label="조각 판">
        {puzzle.pieces.map((p) => {
          const c = p.index % 3
          const r = Math.floor(p.index / 3)
          const st = statusText(p)
          const active = sel === p.index
          return (
            <g
              key={p.index}
              className={`pzl-tray-piece ${p.collected ? 'is-on' : ''} ${active ? 'is-sel' : ''} ${hot === p.index ? 'is-hot' : ''}`}
              transform={`translate(${(c + 0.5) * 100} ${(r + 0.5) * 100}) scale(0.92)`}
              onMouseEnter={() => setHot(p.index)}
              onMouseLeave={() => setHot(null)}
              onClick={() => setSel(p.index)}
            >
              <path d={piecePath(EDGES[p.index])} transform="translate(-50 -50) scale(100)" vectorEffect="non-scaling-stroke" />
              <text x="0" y={st ? -8 : -2} className="pzl-tray-book">{p.book_name}</text>
              <text x="0" y={st ? 14 : 20} className="pzl-tray-ch">{p.chapter}장</text>
              {st && <text x="0" y="33" className="pzl-tray-st">{st}</text>}
              {p.collected && <text x="0" y="36" className="pzl-tray-st material-icons-round">check</text>}
            </g>
          )
        })}
      </svg>

      <div className="pzl-a-detail">
        <div className="pzl-a-detail-text">
          <span className="pzl-a-pos">{['왼쪽 위', '위', '오른쪽 위', '왼쪽', '가운데', '오른쪽', '왼쪽 아래', '아래', '오른쪽 아래'][cur.index]} 조각{cur.index === 4 ? ' · 중심 장면' : ''}</span>
          <b>{ref(cur)}</b>
          <span>{cur.label}</span>
        </div>
        {cur.collected ? (
          <span className="pzl-a-done"><span className="material-icons-round">check_circle</span>모음</span>
        ) : (
          <button type="button" className="pzl-a-go">{cur.read_verses > 0 ? '이어 읽기' : '읽으러 가기'}</button>
        )}
      </div>

      {puzzle.completed && <p className="pzl-note">완성했어요 · 최고 기록 {fmt(puzzle.best_seconds ?? 0)}</p>}
      <PlayButton puzzle={puzzle} />
    </div>
  )
}

/* ───────────── B. 조각 썸네일 목록 — 정돈된 한 줄씩 ───────────── */
const PanelB: React.FC<{ puzzle: Puzzle; setHot: (n: number | null) => void }> = ({ puzzle, setHot }) => (
  <div className="pzl-body pzl-b">
    <header className="pzl-head">
      <div>
        <h2>{puzzle.title}</h2>
        <p>{puzzle.subtitle}</p>
      </div>
      <span className="pzl-count"><b>{puzzle.collected_count}</b>/9</span>
    </header>
    <div className="pzl-b-meter" aria-hidden>
      {puzzle.pieces.map((p) => <PieceThumb key={p.index} p={p} size={30} on={p.collected} />)}
    </div>
    {puzzle.completed ? (
      <p className="pzl-note">완성했어요 · 최고 기록 {fmt(puzzle.best_seconds ?? 0)}</p>
    ) : (
      <p className="pzl-note">장을 끝까지 읽으면 그 자리 조각이 채워져요.</p>
    )}
    <ul className="pzl-b-list">
      {puzzle.pieces.map((p) => {
        const st = statusText(p)
        return (
          <li key={p.index}>
            <button type="button" className={`pzl-b-row ${p.collected ? 'is-on' : ''}`} onMouseEnter={() => setHot(p.index)} onMouseLeave={() => setHot(null)}>
              <PieceThumb p={p} size={42} on={p.collected} />
              <span className="pzl-b-text">
                <b>{ref(p)}{p.index === 4 && <em>중심</em>}</b>
                <span>{p.label}</span>
              </span>
              {st ? <span className={`pzl-b-st ${p.read_verses > 0 ? 'is-mid' : ''}`}>{st}</span> : <span className="material-icons-round pzl-b-chev">chevron_right</span>}
            </button>
          </li>
        )
      })}
    </ul>
    <PlayButton puzzle={puzzle} />
  </div>
)

/* ───────────── C. 말씀이 지나는 길 — 성경 순서 오솔길 ───────────── */
const PanelC: React.FC<{ puzzle: Puzzle; setHot: (n: number | null) => void }> = ({ puzzle, setHot }) => {
  const ordered = useMemo(() => [...puzzle.pieces].sort((a, b) => a.book - b.book || a.chapter - b.chapter), [puzzle])
  const groups = [
    { name: '구약', items: ordered.filter((p) => p.book <= 39) },
    { name: '신약', items: ordered.filter((p) => p.book > 39) },
  ]
  return (
    <div className="pzl-body pzl-c">
      <header className="pzl-head">
        <div>
          <span className="pzl-eyebrow">이 장면이 성경을 지나는 길</span>
          <h2>{puzzle.title}</h2>
        </div>
        <span className="pzl-count"><b>{puzzle.collected_count}</b>/9</span>
      </header>
      <div className="pzl-c-trail">
        {groups.map((g) => (
          <section key={g.name}>
            <h3>{g.name} <span>{g.items.filter((p) => p.collected).length}/{g.items.length}</span></h3>
            <ol>
              {g.items.map((p) => {
                const st = statusText(p)
                return (
                  <li key={p.index} className={p.collected ? 'is-on' : ''} onMouseEnter={() => setHot(p.index)} onMouseLeave={() => setHot(null)}>
                    <span className="pzl-c-node"><PieceThumb p={p} size={34} on={p.collected} /></span>
                    <button type="button" className="pzl-c-row">
                      <span className="pzl-c-text">
                        <b>{ref(p)}{p.index === 4 && <em>중심 장면</em>}</b>
                        <span>{p.label}</span>
                      </span>
                      {st && <span className={`pzl-c-st ${p.read_verses > 0 ? 'is-mid' : ''}`}>{st}</span>}
                    </button>
                  </li>
                )
              })}
            </ol>
          </section>
        ))}
      </div>
      {puzzle.completed && <p className="pzl-note">완성했어요 · 최고 기록 {fmt(puzzle.best_seconds ?? 0)}</p>}
      <PlayButton puzzle={puzzle} />
    </div>
  )
}

/* ───────────── D. 다음 한 장 — 할 일 하나만 크게 ─────────────
   부품별 시안: btn(맞추기 버튼) · chip(아홉 조각) · vs(완성 말씀 카드) — 0 = 1차 시안 그대로 */
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const BOOK_ORDER = (a: PuzzlePiece, b: PuzzlePiece) => a.book - b.book || a.chapter - b.chapter
const POS_NAMES = ['왼쪽 위', '위', '오른쪽 위', '왼쪽', '가운데', '오른쪽', '왼쪽 아래', '아래', '오른쪽 아래']

/** 그림 전체를 3×3 미니 조각으로 — 버튼 안 썸네일 */
const MiniBoard: React.FC<{ size: number }> = ({ size }) => (
  <span className="pzl-mini" style={{ width: size, height: size }} aria-hidden>
    {Array.from({ length: 9 }, (_, i) => (
      <i key={i} style={{ backgroundImage: `url(${IMG})`, backgroundPosition: `${(i % 3) * 50}% ${Math.floor(i / 3) * 50}%` }} />
    ))}
  </span>
)

const DButton: React.FC<{ puzzle: Puzzle; kind: string }> = ({ puzzle, kind }) => {
  if (!puzzle.ready && !puzzle.completed) return null
  const label = puzzle.completed ? '다시 맞추기' : '퍼즐 맞추기'
  const best = puzzle.best_seconds ?? 0
  if (kind === '1')
    return (
      <button type="button" className="pzl-btn1">
        <MiniBoard size={44} />
        <span className="pzl-btn1-text">
          <b>{label}</b>
          <span>{puzzle.completed ? `내 기록 ${clock(best)} · 더 빨리 맞춰 볼까요?` : '아홉 조각이 다 모였어요'}</span>
        </span>
        <span className="material-icons-round" aria-hidden>arrow_forward</span>
      </button>
    )
  if (kind === '2')
    return (
      <button type="button" className="pzl-btn2">
        <span className="material-icons-round" aria-hidden>extension</span>
        {label}
      </button>
    )
  if (kind === '3')
    return (
      <button type="button" className="pzl-btn3">
        <span className="material-icons-round" aria-hidden>extension</span>
        <b>{label}</b>
        {puzzle.completed && (
          <span className="pzl-btn3-time"><span className="material-icons-round" aria-hidden>timer</span>{clock(best)}</span>
        )}
      </button>
    )
  if (kind.startsWith('4'))
    return (
      <button type="button" className={`pzl-btn4 tone-${kind.slice(1) || 'base'}`}>
        <span className="pzl-btn4-text">
          <b>{label}</b>
          <span>{puzzle.completed ? `최고 기록 ${clock(best)}` : '조각 9개 준비 완료'}</span>
        </span>
        <span className="pzl-btn4-scatter" aria-hidden>
          {[0, 4, 8].map((i, k) => (
            <svg key={i} viewBox="-0.3 -0.3 1.6 1.6" className={`s${k}`}>
              {kind === '4c' ? (
                <>
                  <defs>
                    <clipPath id={`btn4c-${i}`}><path d={piecePath(EDGES[i])} /></clipPath>
                  </defs>
                  <image href={IMG} x={-(i % 3)} y={-Math.floor(i / 3)} width={3} height={3} preserveAspectRatio="xMidYMid slice" clipPath={`url(#btn4c-${i})`} />
                  <path d={piecePath(EDGES[i])} className="edge" vectorEffect="non-scaling-stroke" />
                </>
              ) : (
                <path d={piecePath(EDGES[i])} />
              )}
            </svg>
          ))}
        </span>
        <span className="material-icons-round pzl-btn4-arrow" aria-hidden>arrow_forward</span>
      </button>
    )
  return <PlayButton puzzle={puzzle} />
}

const DChips: React.FC<{ puzzle: Puzzle; kind: string; nextIdx?: number; setHot: (n: number | null) => void }> = ({ puzzle, kind, nextIdx, setHot }) => {
  const hover = (i: number) => ({ onMouseEnter: () => setHot(i), onMouseLeave: () => setHot(null) })
  const cls = (p: PuzzlePiece) => `${p.collected ? 'is-on' : ''} ${nextIdx === p.index ? 'is-next' : ''}`

  if (kind === '1')
    return (
      <div className="pzl-ch1">
        {puzzle.pieces.map((p) => (
          <button key={p.index} type="button" className={`pzl-ch1-tile ${cls(p)}`} {...hover(p.index)} title={`${POS_NAMES[p.index]} 조각 · ${p.label}`}>
            <PieceThumb p={p} size={38} on={p.collected} />
            <span>
              <small>{p.book_name}</small>
              <b>{p.chapter}<em>장</em></b>
            </span>
          </button>
        ))}
      </div>
    )
  if (kind === '2') {
    const sorted = [...puzzle.pieces].sort(BOOK_ORDER)
    return (
      <div className="pzl-ch2">
        {[{ n: '구약', t: 'ot', items: sorted.filter((p) => p.book <= 39) }, { n: '신약', t: 'nt', items: sorted.filter((p) => p.book > 39) }].map((g) => (
          <div key={g.n} className={`pzl-ch2-row is-${g.t}`}>
            <span className="pzl-ch2-label">{g.n}</span>
            <div className="pzl-ch2-chips">
              {g.items.map((p) => (
                <button key={p.index} type="button" className={`pzl-ch2-chip ${cls(p)}`} {...hover(p.index)} title={p.label}>
                  {p.book_name}
                  <b>{p.chapter}</b>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    )
  }
  if (kind === '3')
    return (
      <div className="pzl-ch3">
        {puzzle.pieces.map((p) => (
          <button
            key={p.index}
            type="button"
            className={`pzl-ch3-tile ${cls(p)}`}
            {...hover(p.index)}
            title={p.label}
            style={p.collected ? { backgroundImage: `url(${IMG})`, backgroundPosition: `${(p.index % 3) * 50}% ${Math.floor(p.index / 3) * 50}%` } : undefined}
          >
            <span>{p.book_name} <b>{p.chapter}</b></span>
          </button>
        ))}
      </div>
    )
  if (kind === '4') {
    const sorted = [...puzzle.pieces].sort(BOOK_ORDER)
    const books: Array<{ name: string; book: number; items: PuzzlePiece[] }> = []
    for (const p of sorted) {
      const last = books[books.length - 1]
      if (last && last.book === p.book) last.items.push(p)
      else books.push({ name: p.book_name, book: p.book, items: [p] })
    }
    return (
      <ul className="pzl-ch4">
        {books.map((b) => (
          <li key={b.book} className={b.book > 39 ? 'is-nt' : 'is-ot'}>
            <span className="pzl-ch4-book">{b.name}</span>
            <span className="pzl-ch4-nums">
              {b.items.map((p) => (
                <button key={p.index} type="button" className={`pzl-ch4-num ${cls(p)}`} {...hover(p.index)} title={`${ref(p)} · ${p.label}`}>
                  {p.chapter}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <div className="pzl-d-chips">
      {puzzle.pieces.map((p) => (
        <button key={p.index} type="button" className={`pzl-d-chip ${cls(p)}`} {...hover(p.index)} title={p.label}>
          <PieceThumb p={p} size={22} on={p.collected} />
          {ref(p)}
        </button>
      ))}
    </div>
  )
}

const DVerse: React.FC<{ puzzle: Puzzle; kind: string }> = ({ puzzle, kind }) => {
  const best = puzzle.best_seconds ?? 0
  const head = puzzle.completed ? `완성 · 최고 기록 ${fmt(best)}` : '조각이 다 모였어요'
  const text = '빛이 있으라 하시매 빛이 있었고'
  const at = '창세기 1:3'
  if (kind === '1')
    return (
      <div className="pzl-vs1">
        <span className="pzl-vs1-pill">{head}</span>
        <p>{text}</p>
        <span className="pzl-vs-ref">{at}</span>
      </div>
    )
  if (kind === '2')
    return (
      <div className="pzl-vs2" style={{ backgroundImage: `url(${IMG})` }}>
        <span className="pzl-vs2-pill">{head}</span>
        <p>{text}</p>
        <span className="pzl-vs-ref">{at}</span>
      </div>
    )
  if (kind === '3')
    return (
      <div className="pzl-vs3">
        <div className="pzl-vs3-stat">
          <span>{puzzle.completed ? '최고 기록' : '준비 완료'}</span>
          <b>{puzzle.completed ? clock(best) : '9/9'}</b>
          <small>{puzzle.completed ? '분:초' : '조각'}</small>
        </div>
        <div className="pzl-vs3-verse">
          <p>{text}</p>
          <span className="pzl-vs-ref">{at}</span>
        </div>
      </div>
    )
  if (kind === '4')
    return (
      <div className="pzl-vs4">
        <span className="pzl-vs4-quote" aria-hidden>“</span>
        <p>{text}</p>
        <span className="pzl-vs-ref">{at}</span>
        {puzzle.completed && (
          <span className="pzl-vs4-stamp" aria-label={head}>
            <small>완성</small>
            <b>{clock(best)}</b>
          </span>
        )}
      </div>
    )
  return (
    <div className="pzl-d-verse">
      <span className="pzl-eyebrow">{head}</span>
      <p>“{text}”</p>
      <span>{at}</span>
    </div>
  )
}

const PanelD: React.FC<{ puzzle: Puzzle; setHot: (n: number | null) => void; btn: string; chip: string; vs: string }> = ({ puzzle, setHot, btn, chip, vs }) => {
  const next = puzzle.pieces.find((p) => !p.collected && p.read_verses > 0) ?? puzzle.pieces.find((p) => !p.collected)
  return (
    <div className="pzl-body pzl-d">
      <header className="pzl-head">
        <div>
          <h2>{puzzle.title}</h2>
          <p>{puzzle.subtitle}</p>
        </div>
        <span className="pzl-count"><b>{puzzle.collected_count}</b>/9</span>
      </header>

      {next ? (
        <button type="button" className="pzl-d-next" onMouseEnter={() => setHot(next.index)} onMouseLeave={() => setHot(null)}>
          <PieceThumb p={next} size={64} on={false} />
          <span className="pzl-d-next-text">
            <span className="pzl-eyebrow">다음 조각</span>
            <b>{ref(next)}</b>
            <span>{next.label}</span>
            {next.read_verses > 0 && (
              <span className="pzl-d-bar"><i style={{ width: `${(next.read_verses / next.total_verses) * 100}%` }} /><em>{next.read_verses}/{next.total_verses}절</em></span>
            )}
          </span>
          <span className="pzl-d-go">{next.read_verses > 0 ? '이어 읽기' : '읽기'}</span>
        </button>
      ) : (
        <DVerse puzzle={puzzle} kind={vs} />
      )}
      <DButton puzzle={puzzle} kind={btn} />

      <div className="pzl-d-all">
        <h3>아홉 조각</h3>
        <DChips puzzle={puzzle} kind={chip} nextIdx={next?.index} setHot={setHot} />
      </div>
    </div>
  )
}

const VARIANTS = [
  { v: 'a', name: 'A 조각 판', desc: '목록 대신 3×3 조각 판. 그림 속 자리와 1:1로 맞고, 누르면 아래에 그 장 안내' },
  { v: 'b', name: 'B 조각 목록', desc: '체크박스 → 실제 조각 모양 썸네일. 회색 상자 없이 얇은 줄로 정돈' },
  { v: 'c', name: 'C 말씀이 지나는 길', desc: '성경 순서(구약→신약) 오솔길. 한 장면이 성경 전체를 꿰는 이야기' },
  { v: 'd', name: 'D 다음 한 장', desc: '할 일은 다음 조각 하나만 크게, 나머지 아홉은 작은 칩으로' },
  { v: 'now', name: '지금', desc: '현재 화면' },
]

const PuzzleListPreview: React.FC = () => {
  const [params, setParams] = useSearchParams()
  const v = params.get('v') ?? 'a'
  const state = params.get('state') ?? 'progress'
  const puzzle = useMemo(() => makePuzzle(state), [state])
  const [hot, setHot] = useState<number | null>(null)
  const set = (k: string, val: string) => {
    const next = new URLSearchParams(params)
    next.set(k, val)
    setParams(next)
  }
  const meta = VARIANTS.find((x) => x.v === v) ?? VARIANTS[0]

  return (
    <div className="garden-page pzl-page">
      <div className="pzl-switch">
        {VARIANTS.map((x) => (
          <button key={x.v} type="button" className={x.v === v ? 'is-on' : ''} onClick={() => set('v', x.v)}>{x.name}</button>
        ))}
        <span className="pzl-switch-gap" />
        {[['progress', '모으는 중'], ['done', '완성']].map(([s, label]) => (
          <button key={s} type="button" className={s === state ? 'is-on' : ''} onClick={() => set('state', s)}>{label}</button>
        ))}
      </div>
      <p className="pzl-desc">{meta.desc}</p>
      {v === 'd' && (
        <div className="pzl-parts">
          {[
            ['btn', '맞추기 버튼', ['지금', '1 그림 버튼', '2 조각 탭', '3 잉크+기록', '4 흩어진 조각', '4a 새벽빛', '4b 브랜드 솔리드', '4c 그림 조각', '4d 금빛 완성']],
            ['chip', '아홉 조각', ['지금', '1 자리 타일', '2 구약·신약', '3 그림 조각', '4 책별 묶음']],
            ['vs', '말씀 카드', ['지금', '1 새벽빛 명조', '2 그림 하늘', '3 기록 크게', '4 완성 도장']],
            ['art', '왼쪽 그림', ['지금', '1 액자형', '2 번진 배경']],
          ].map(([k, title, opts]) => (
            <div key={k as string} className="pzl-switch">
              <span className="pzl-parts-title">{title as string}</span>
              {(opts as string[]).map((o, i) => (
                <button key={o} type="button" className={(params.get(k as string) ?? '1') === String(i) ? 'is-on' : ''} onClick={() => set(k as string, String(i))}>{o}</button>
              ))}
            </div>
          ))}
        </div>
      )}

      {v === 'now' ? (
        <PuzzleCard puzzle={puzzle} canPreview={false} onPlay={() => {}} />
      ) : (
        <article className={`pzl-card ${puzzle.completed ? 'is-completed pzt-card' : 'pzt-card'}`} key={v + state}>
          <Art puzzle={puzzle} hot={hot} mode={v === 'd' ? params.get('art') ?? '1' : '0'} />
          {v === 'a' && <PanelA puzzle={puzzle} hot={hot} setHot={setHot} />}
          {v === 'b' && <PanelB puzzle={puzzle} setHot={setHot} />}
          {v === 'c' && <PanelC puzzle={puzzle} setHot={setHot} />}
          {v === 'd' && <PanelD puzzle={puzzle} setHot={setHot} btn={({ '5': '4a', '6': '4b', '7': '4c', '8': '4d' } as Record<string, string>)[params.get('btn') ?? '1'] ?? params.get('btn') ?? '1'} chip={params.get('chip') ?? '1'} vs={params.get('vs') ?? '1'} />}
        </article>
      )}
    </div>
  )
}

export default PuzzleListPreview
