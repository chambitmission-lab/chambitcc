// /garden?tab=puzzle — 말씀 퍼즐 목록. 모은 조각만 선명하게 보이고, 아직 못 모은 칸엔 읽을 장이 적혀 있다.
// 9조각을 다 모으면 "퍼즐 맞추기"가 열린다. 맞추기 화면(PuzzleBoard)은 열 때만 불러온다.
import { lazy, Suspense, useEffect, useId, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { PUZZLE_IMAGES, type Puzzle, type PuzzlePiece, type PuzzlesPayload } from '../../api/puzzles'
import { buildEdges, MARGIN, piecePath, type PieceEdges } from './jigsaw'
import { puzzleKeys, usePuzzles } from '../../hooks/usePuzzles'
import { getRole } from '../../utils/access'
import './PuzzleTab.css'

const PuzzleBoard = lazy(() => import('./PuzzleBoard'))

const formatTime = (s: number) => `${Math.floor(s / 60)}분 ${String(s % 60).padStart(2, '0')}초`
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const refOf = (p: PuzzlePiece) => `${p.book_name} ${p.chapter}장`
const POS_NAMES = ['왼쪽 위', '위', '오른쪽 위', '왼쪽', '가운데', '오른쪽', '왼쪽 아래', '아래', '오른쪽 아래']
/** 버튼 위에 흩어 놓는 조각 세 개(왼쪽 위·가운데·오른쪽 아래) */
const SCATTER = [0, 4, 8]

/** 진짜 직소 모양 조각 — 모은 조각은 그림의 그 자리, 못 모은 조각은 흐린 빈 자리(점선) */
const PieceThumb: React.FC<{ p: PuzzlePiece; edges: PieceEdges[]; img: string; on: boolean; size: number; className?: string }> = ({
  p,
  edges,
  img,
  on,
  size,
  className = '',
}) => {
  const id = `pzt-clip-${useId().replace(/:/g, '')}`
  const d = piecePath(edges[p.index])
  return (
    <svg
      className={`pzt-thumb ${on ? 'is-on' : ''} ${className}`}
      viewBox={`${-MARGIN} ${-MARGIN} ${1 + MARGIN * 2} ${1 + MARGIN * 2}`}
      width={size}
      height={size}
      aria-hidden
    >
      <defs>
        <clipPath id={id}>
          <path d={d} />
        </clipPath>
      </defs>
      <path d={d} className="pzt-thumb-bed" />
      <image
        href={img}
        x={-(p.index % 3)}
        y={-Math.floor(p.index / 3)}
        width={3}
        height={3}
        preserveAspectRatio="xMidYMid slice"
        clipPath={`url(#${id})`}
        className="pzt-thumb-img"
      />
      <path d={d} className="pzt-thumb-edge" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export const PuzzleCard: React.FC<{ puzzle: Puzzle; onPlay: (preview: boolean) => void; canPreview: boolean }> = ({
  puzzle,
  onPlay,
  canPreview,
}) => {
  const navigate = useNavigate()
  const img = PUZZLE_IMAGES[puzzle.key]
  const edges = useMemo(() => buildEdges(puzzle.key), [puzzle.key])
  // 오른쪽에서 가리킨 장 → 왼쪽 그림 같은 칸에 빛 테두리
  const [hot, setHot] = useState<number | null>(null)
  const hover = (i: number) => ({ onMouseEnter: () => setHot(i), onMouseLeave: () => setHot(null) })
  const read = (p: PuzzlePiece) => navigate(`/bible/${p.book}/${p.chapter}`)

  // 다음 조각 = 읽다 만 장 먼저, 없으면 칸 순서대로 첫 빈 조각
  const next = puzzle.completed
    ? undefined
    : (puzzle.pieces.find((p) => !p.collected && p.read_verses > 0) ?? puzzle.pieces.find((p) => !p.collected))
  const best = puzzle.best_seconds ?? 0
  const v = puzzle.verse

  return (
    <article className={`pzt-card ${puzzle.completed ? 'is-completed' : ''}`}>
      {/* 왼쪽 그림 — 번진 배경 위 둥근 액자. 완성이면 한 장으로(칸 이음매 없이) */}
      <div className="pzt-artwrap" style={{ ['--pzt-art' as string]: `url(${img})` }}>
        <div
          className={`pzt-art ${puzzle.completed ? 'is-whole' : ''}`}
          style={puzzle.completed ? { backgroundImage: `url(${img})` } : undefined}
        >
          <div className="pzt-grid" role="img" aria-label={`${puzzle.title} 그림, ${puzzle.total_pieces}조각 중 ${puzzle.collected_count}조각 모음`}>
            {puzzle.pieces.map((p) => (
              <div key={p.index} className={`pzt-cell ${p.collected ? 'is-on' : ''} ${hot === p.index ? 'is-hot' : ''}`}>
                <span
                  className="pzt-cell-img"
                  aria-hidden
                  style={{
                    backgroundImage: `url(${img})`,
                    backgroundPosition: `${(p.index % 3) * 50}% ${Math.floor(p.index / 3) * 50}%`,
                  }}
                />
                {!p.collected && <span className="pzt-cell-label">{refOf(p)}</span>}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="pzt-body">
        <div className="pzt-titlebar">
          <div>
            <h2 className="pzt-title">{puzzle.title}</h2>
            <p className="pzt-sub">{puzzle.subtitle}</p>
          </div>
          <span className="pzt-stat">
            <b>{puzzle.collected_count}</b>/{puzzle.total_pieces}
          </span>
        </div>

        {next ? (
          // 모으는 중 — 할 일은 다음 조각 하나만 크게
          <button type="button" className="pzt-next" onClick={() => read(next)} {...hover(next.index)}>
            <PieceThumb p={next} edges={edges} img={img} on={false} size={64} />
            <span className="pzt-next-text">
              <span className="pzt-eyebrow">다음 조각</span>
              <b>{refOf(next)}</b>
              <span>{next.label}</span>
              {next.read_verses > 0 && (
                <span className="pzt-next-bar">
                  <span className="pzt-next-track">
                    <i style={{ width: `${(next.read_verses / next.total_verses) * 100}%` }} />
                  </span>
                  <em>
                    {next.read_verses}/{next.total_verses}절
                  </em>
                </span>
              )}
            </span>
            <span className="pzt-next-go">{next.read_verses > 0 ? '이어 읽기' : '읽기'}</span>
          </button>
        ) : (
          // 다 모음·완성 — 그림 하늘 위 말씀(말씀은 맞춘 뒤에만 공개)
          <div className="pzt-sky" style={{ backgroundImage: `url(${img})` }}>
            <span className="pzt-sky-pill">
              {puzzle.completed ? `완성${puzzle.best_seconds ? ` · 최고 기록 ${formatTime(best)}` : ''}` : '조각이 다 모였어요'}
            </span>
            {puzzle.completed && v.text ? (
              <>
                <p>{v.text}</p>
                <span className="pzt-sky-ref">
                  {v.book_name} {v.chapter}:{v.verse}
                </span>
              </>
            ) : (
              <p>이제 직접 맞춰 볼까요?</p>
            )}
          </div>
        )}

        {(puzzle.ready || puzzle.completed) && (
          <button type="button" className="pzt-play" onClick={() => onPlay(false)}>
            <span className="pzt-play-text">
              <b>{puzzle.completed ? '다시 맞추기' : '퍼즐 맞추기'}</b>
              <span>{puzzle.completed ? (puzzle.best_seconds ? `최고 기록 ${clock(best)}` : '한 번 더 맞춰 보기') : '조각 9개 준비 완료'}</span>
            </span>
            <span className="pzt-play-scatter" aria-hidden>
              {SCATTER.map((i, k) => (
                <PieceThumb key={i} p={puzzle.pieces[i]} edges={edges} img={img} on size={44} className={`s${k}`} />
              ))}
            </span>
            <span className="material-icons-round pzt-play-arrow" aria-hidden>arrow_forward</span>
          </button>
        )}

        <div className="pzt-pieces">
          <h3>아홉 조각</h3>
          {/* 그림 속 자리 그대로 3×3 */}
          <div className="pzt-tiles">
            {puzzle.pieces.map((p) => (
              <button
                key={p.index}
                type="button"
                className={`pzt-tile ${p.collected ? 'is-on' : ''} ${next?.index === p.index ? 'is-next' : ''}`}
                onClick={() => read(p)}
                {...hover(p.index)}
                title={`${POS_NAMES[p.index]} 조각 · ${p.label}`}
                aria-label={`${refOf(p)}, ${p.label}, ${p.collected ? '모음' : p.read_verses > 0 ? `${p.read_verses}/${p.total_verses}절 읽음` : '아직 안 읽음'}`}
              >
                <PieceThumb p={p} edges={edges} img={img} on={p.collected} size={38} />
                <span className="pzt-tile-text">
                  <small>{p.book_name}</small>
                  <b>
                    {p.chapter}
                    <em>장</em>
                  </b>
                </span>
              </button>
            ))}
          </div>
        </div>

        {canPreview && !puzzle.ready && !puzzle.completed && (
          <button type="button" className="pzt-preview" onClick={() => onPlay(true)}>
            관리자 · 미리 맞춰보기(기록 안 됨)
          </button>
        )}
      </div>
    </article>
  )
}

export const PuzzleTab: React.FC = () => {
  const { data, isLoading, error } = usePuzzles()
  const qc = useQueryClient()
  const [playing, setPlaying] = useState<{ key: string; preview: boolean } | null>(null)
  const canPreview = getRole() === 'admin'

  // 탭에서 본 조각은 서버가 '알림'으로 표시했으니 캐시에서도 비운다(같은 조각 쪽지 중복 방지)
  useEffect(() => {
    if (!data?.newly_collected?.length) return
    qc.setQueryData<PuzzlesPayload>(puzzleKeys.list(), (prev) => (prev ? { ...prev, newly_collected: [] } : prev))
  }, [data, qc])

  if (isLoading) {
    return (
      <div className="pzt" aria-busy="true">
        <div className="pzt-card is-skeleton">
          <div className="pzt-art" />
          <div className="pzt-body">
            <span className="pzt-skel" />
            <span className="pzt-skel is-short" />
          </div>
        </div>
      </div>
    )
  }
  if (error || !data) {
    return <p className="pzt-empty">퍼즐을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
  }

  const current = playing ? data.puzzles.find((p) => p.key === playing.key) : null

  return (
    <div className="pzt">
      <p className="pzt-intro">
        성경 속 큰 사건을 담은 그림이 아홉 조각으로 흩어져 있어요. 그 사건과 이어진 장을 끝까지 읽으면 조각이 모이고,
        다 모으면 직접 맞춰 칭호를 받을 수 있어요.
      </p>
      {data.puzzles.map((p) => (
        <PuzzleCard
          key={p.key}
          puzzle={p}
          canPreview={canPreview}
          onPlay={(preview) => setPlaying({ key: p.key, preview })}
        />
      ))}
      <p className="pzt-more">
        {data.puzzles.filter((p) => p.completed).length}/{data.puzzles.length} 완성 · 열 개를 모두 맞추면 '구속사 퍼즐 마스터' 칭호를 받아요.
      </p>

      {current && (
        <Suspense fallback={null}>
          <PuzzleBoard puzzle={current} preview={playing!.preview} onClose={() => setPlaying(null)} />
        </Suspense>
      )}
    </div>
  )
}
