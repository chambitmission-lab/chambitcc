import { describe, expect, it } from 'vitest'
import type { PlanDay, PlanDetail } from '../../../../types/biblePlan'
import { albumIndexOf, artForPassage, buildAlbums, focusDayNumber, rangeLabel, todayDayNumber } from './planAlbums'

const day = (n: number, book: number, ch: number, name: string): PlanDay => ({
  id: n,
  day_number: n,
  title: `${n}`,
  passages: [{ book_number: book, chapter_start: ch, chapter_end: ch, book_name_ko: name, reference: `${name} ${ch}장` }],
  completed: false,
})

describe('buildAlbums', () => {
  it('책이 바뀔 때마다 새 앨범', () => {
    const days = [day(1, 1, 1, '창세기'), day(2, 1, 2, '창세기'), day(3, 2, 1, '출애굽기')]
    const a = buildAlbums(days, 'bible-365')
    expect(a.map((x) => [x.name, x.start, x.end])).toEqual([
      ['창세기', 0, 2],
      ['출애굽기', 2, 3],
    ])
    expect(a[0].range).toBe('창세기 1–2장')
    expect(a[0].art).toBe('creation')
  })

  it('개관 플랜은 10막 — 90일이 빈틈없이 덮인다', () => {
    const days = Array.from({ length: 90 }, (_, i) => day(i + 1, 1, 1, '창세기'))
    const a = buildAlbums(days, 'overview-90')
    expect(a).toHaveLength(10)
    expect(a[3]).toMatchObject({ label: '4막', name: '구원과 언약', start: 13, end: 24, art: 'red-sea' })
    expect(a[9].gold).toBe(true)
    expect(albumIndexOf(a, 21)).toBe(3)
  })

  it('개관 플랜 일정이 어긋나면 책 단위로 물러선다', () => {
    const days = Array.from({ length: 30 }, (_, i) => day(i + 1, 1, 1, '창세기'))
    expect(buildAlbums(days, 'overview-90')).toHaveLength(1)
  })
})

describe('artForPassage', () => {
  it('시대별 그림', () => {
    expect(artForPassage(1, 7).art).toBe('noah')
    expect(artForPassage(1, 22).art).toBe('abraham')
    expect(artForPassage(19).art).toBe('david')
    expect(artForPassage(66)).toEqual({ art: 'creation', gold: true })
  })
})

describe('rangeLabel', () => {
  it('여러 책이면 화살표', () => {
    expect(rangeLabel([day(1, 2, 1, '출애굽기'), day(2, 4, 14, '민수기')])).toBe('출애굽기 1장 → 민수기 14장')
  })
})

describe('focus / today', () => {
  const base = { days: [day(1, 1, 1, '창세기'), day(2, 1, 2, '창세기')] } as PlanDetail
  it('미구독은 첫날, 구독은 current_day, 완주는 마지막 날', () => {
    expect(focusDayNumber({ ...base, progress: null })).toBe(1)
    const p = { subscribed: true, current_day: 2, completed_days: 1, total_days: 2, percent: 50, streak_count: 1, best_streak: 1, completed_today: false }
    expect(focusDayNumber({ ...base, progress: p })).toBe(2)
    expect(todayDayNumber({ ...base, progress: p })).toBe(2)
    expect(focusDayNumber({ ...base, progress: { ...p, status: 'completed' } })).toBe(2)
    expect(todayDayNumber({ ...base, progress: { ...p, status: 'completed' } })).toBeNull()
  })
  it('달력 플랜의 오늘은 today_day', () => {
    const p = { subscribed: true, current_day: 1, today_day: 2, completed_days: 0, total_days: 2, percent: 0, streak_count: 0, best_streak: 0, completed_today: false }
    expect(todayDayNumber({ ...base, schedule_mode: 'calendar', progress: p })).toBe(2)
  })
})
