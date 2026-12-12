import type { CmdkPopularItem } from '../../api/cmdk'

/**
 * 볼 수 있는 항목만 남긴 순위에 1위부터 번호를 다시 매기고, 오르내림도 보이는 것끼리 다시 센다.
 * 서버 순위엔 이 사람이 볼 수 없는 메뉴(회원 전용 등)가 끼어 있어, 그대로 쓰면 ▲▼ 숫자가 화면 순위와 어긋난다.
 * 지난주 자리 = 보이는 항목 가운데 지난주에 나보다 앞섰던 것의 수 + 1.
 * prev_rank 가 없는 응답(옛 서버·옛 저장분)은 서버가 준 오르내림을 그대로 둔다.
 */
export const rankVisible = (visible: CmdkPopularItem[], limit: number): CmdkPopularItem[] =>
  visible.slice(0, limit).map((x, i) => {
    const rank = i + 1
    const mine = x.prev_rank
    if (mine === undefined) return { ...x, rank }
    if (mine === null) return { ...x, rank, trend: 'new', delta: 0 }
    const prev = 1 + visible.filter((y) => typeof y.prev_rank === 'number' && y.prev_rank < mine).length
    if (prev > rank) return { ...x, rank, trend: 'up', delta: prev - rank }
    if (prev < rank) return { ...x, rank, trend: 'down', delta: rank - prev }
    return { ...x, rank, trend: 'same', delta: 0 }
  })
