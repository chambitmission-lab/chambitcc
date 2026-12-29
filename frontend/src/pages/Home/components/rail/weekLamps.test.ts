import { describe, expect, it } from 'vitest'
import { lampDays } from './weekLamps'

const day = (n: number, prayers = 0, amens = 0) => ({ date: `2026-12-${n}`, prayers, amens })

describe('이번 주 등불', () => {
  it('기도나 아멘이 하나라도 있는 날만 켜지고, 오지 않은 날은 따로 둔다', () => {
    const days = lampDays([day(28, 1), day(29), day(30, 0, 2), day(31), day(32), day(33), day(34)], 3)
    expect(days.map((d) => d.state)).toEqual(['lit', 'unlit', 'lit', 'unlit', 'future', 'future', 'future'])
    expect(days.findIndex((d) => d.isToday)).toBe(3)
    expect(days[2].count).toBe(2)
  })
})
