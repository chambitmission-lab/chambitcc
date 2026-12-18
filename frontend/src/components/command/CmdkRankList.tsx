// ⌘K 첫 화면 "많이 찾는" 순위표 — 열 때 10위→1위 순으로 발표하고, 오르내린 줄은 어제 자리에서 미끄러져 온다.
import { EntryIcon } from './CmdkRow'
import type { IndexedRow, Row, RowOf, Trend } from './cmdkRows'

// 순위 첫 등장 연출 박자(ms) — 아래 줄부터 STEP 간격으로 떠오르고, 1위는 한 박자(FIRST_BEAT) 쉬었다 톡. 자리 바꿈 시각은 CSS(0.64s)
const INTRO_STEP = 45
const INTRO_FIRST_BEAT = 140

const TrendMark = ({ trend, delta }: { trend: Trend; delta: number }) =>
  trend === 'new' ? <span className="cmdk-trend cmdk-trend--up">NEW</span>
  : trend === 'up' ? <span className="cmdk-trend cmdk-trend--up">▲{delta}</span>
  : trend === 'down' ? <span className="cmdk-trend cmdk-trend--down">▼{delta}</span>
  : <span className="cmdk-trend">–</span>

interface Props {
  rows: IndexedRow<RowOf<'popular'>>[]
  cursor: number
  /** 첫 등장 연출이 끝났는가 — 끝나면 다시 돌지 않는다 */
  introDone: boolean
  /** 어제 순위와 견줄 수 있는가 — 없으면 오르내림을 그리지 않는다 */
  hasTrendBaseline: boolean
  onHover: (row: Row, idx: number) => void
  onRun: (row: Row) => void
}

const CmdkRankList = ({ rows, cursor, introDone, hasTrendBaseline, onHover, onRun }: Props) => {
  const n = rows.length
  return (
    <div
      className="grid grid-cols-2 lg:grid-cols-1 gap-x-1"
      // 자리 바꿈 거리 = 한 줄 높이 × 칸 수. 줄 높이는 글자 크기 설정마다 달라 처음 그릴 때 잰다
      ref={(el) => { const first = el?.firstElementChild as HTMLElement | null; if (el && first) el.style.setProperty('--cmdk-row-h', `${first.offsetHeight}px`) }}
    >
      {rows.map(({ row, idx }) => {
        // 순위 발표 — 아래 줄부터 떠오르고 1위는 마지막에. 순위 없는 "자주 찾는"은 위에서부터 차례로
        const delay = row.rank === 0 ? (idx - (rows[0]?.idx ?? 0)) * 35
          : row.rank === 1 ? (n - 1) * INTRO_STEP + INTRO_FIRST_BEAT
          : (n - row.rank) * INTRO_STEP
        // 자리 바꿈 — 오른 줄은 어제 자리(아래)에서, 내린 줄은 위에서 지금 자리로 온다. 목록 밖으로는 안 나가게 자른다
        const shift = introDone || row.rank === 0 || !hasTrendBaseline ? 0
          : row.trend === 'up' ? Math.min(row.delta, n - row.rank)
          : row.trend === 'down' ? -Math.min(row.delta, row.rank - 1)
          : 0
        // 숫자 칸은 제자리, 이름만 미끄러진다(순위표 숫자가 섞여 보이지 않게)
        const move = shift > 0 ? ' cmdk-rank-label--from-below' : shift < 0 ? ' cmdk-rank-label--from-above' : ''
        return (
          <button
            key={row.id}
            type="button"
            data-idx={idx}
            onMouseEnter={() => onHover(row, idx)}
            onClick={() => onRun(row)}
            className={`cmdk-rank${introDone ? '' : ' cmdk-rank--intro'}${shift ? ' cmdk-rank--moved' : ''}${idx === cursor ? ' is-active' : ''}`}
            style={{ animationDelay: `${delay}ms` }}
          >
            {row.rank > 0
              ? <span className={`cmdk-rank-no${row.rank <= 3 ? ' is-top' : ''}${row.rank === 1 ? ' is-first' : ''}`} style={{ animationDelay: `${delay}ms` }}>{row.rank}</span>
              : <span className="cmdk-rank-no text-ink-muted">{row.entry ? <EntryIcon entry={row.entry} className="w-[18px] h-[18px]" /> : null}</span>}
            <span className="flex-1 min-w-0 flex">
              <span className={`cmdk-rank-label${move}`} style={shift ? { ['--cmdk-shift' as string]: Math.abs(shift) } : undefined}>{row.label}</span>
            </span>
            {row.rank > 0 && hasTrendBaseline && <TrendMark trend={row.trend} delta={row.delta} />}
          </button>
        )
      })}
    </div>
  )
}

export default CmdkRankList
