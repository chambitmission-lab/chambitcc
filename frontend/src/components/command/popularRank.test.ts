// "많이 찾는" 순위 — 볼 수 없는 메뉴를 걸러낸 뒤 번호·오르내림 다시 세기
import { describe, expect, it } from 'vitest'
import type { CmdkPopularItem } from '../../api/cmdk'
import { rankVisible } from './popularRank'

const item = (rank: number, key: string, prev_rank?: number | null): CmdkPopularItem =>
  ({ rank, key, kind: 'page', label: key, count: 1, trend: 'same', delta: 0, ...(prev_rank === undefined ? {} : { prev_rank }) })

describe('rankVisible', () => {
  it('걸러진 항목을 빼고 보이는 것끼리 오르내림을 센다', () => {
    // 서버 순위 1·3위(지난주 2·1위)가 회원 전용이라 걸러진 뒤 남은 것
    const visible = [item(2, '/worship', 4), item(4, '/visit', 3), item(5, '/news', null)]
    expect(rankVisible(visible, 10).map((x) => [x.key, x.rank, x.trend, x.delta])).toEqual([
      ['/worship', 1, 'up', 1],
      ['/visit', 2, 'down', 1],
      ['/news', 3, 'new', 0],
    ])
  })

  it('자른 뒤에 밀려난 항목도 지난주 자리 계산에는 넣는다', () => {
    const visible = [item(1, '/a', 2), item(2, '/b', 1)]
    expect(rankVisible(visible, 1)).toMatchObject([{ key: '/a', rank: 1, trend: 'up', delta: 1 }])
  })

  it('prev_rank 가 없는 옛 응답은 서버 오르내림을 그대로 둔다', () => {
    const old = { ...item(3, '/a'), trend: 'up' as const, delta: 2 }
    expect(rankVisible([old], 10)).toMatchObject([{ rank: 1, trend: 'up', delta: 2 }])
  })
})
