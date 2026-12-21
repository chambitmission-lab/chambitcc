import { describe, expect, it } from 'vitest'
import { MOMENT_GROUPS, feastOf, pickMoment } from './momentVerses'

const at = (y: number, m: number, d: number, h: number) => new Date(y, m - 1, d, h, 0, 0)

describe('pickMoment — 날씨·절기·시간대로 말씀 권하기', () => {
  it('눈 오는 대림절 저녁에는 눈 말씀이 먼저 온다', () => {
    const m = pickMoment(at(2026, 12, 21, 19), 'snow')
    expect(m.labelKo).toBe('눈 내리는 대림절 저녁')
    expect(m.id).toBe('snow')
    expect(MOMENT_GROUPS.snow).toContain(m.verses[m.start])
    // 이어서 대림절·저녁·겨울 말씀으로 넘어간다
    expect(m.verses.some((v) => v.refLabel === '이사야 9:6')).toBe(true)
    expect(m.verses.some((v) => v.refLabel === '시편 141:2')).toBe(true)
  })

  it('성탄절에는 비가 와도 성탄 말씀이 먼저다', () => {
    const m = pickMoment(at(2026, 12, 25, 9), 'rain')
    expect(m.id).toBe('christmas')
    expect(m.labelKo).toBe('비 오는 성탄절 아침')
    expect(MOMENT_GROUPS.christmas).toContain(m.verses[m.start])
  })

  it('날씨를 못 받아도 절기·시간대·계절로 고른다', () => {
    const m = pickMoment(at(2026, 7, 15, 5), null)
    expect(m.labelKo).toBe('여름 새벽')
    expect(m.id).toBe('dawn')
    expect(m.verses.length).toBeGreaterThan(3)
  })

  it('맑은 밤에는 별 말씀, 맑은 낮에는 하늘 말씀', () => {
    expect(pickMoment(at(2026, 10, 6, 22), 'clear').id).toBe('clearNight')
    expect(pickMoment(at(2026, 10, 6, 13), 'clear').id).toBe('clearDay')
    expect(pickMoment(at(2026, 10, 6, 13), 'cloudy').id).toBe('cloudy')
    expect(pickMoment(at(2026, 10, 6, 13), 'drizzle').labelKo).toBe('비 오는 가을 낮')
  })

  it('절기 경계', () => {
    expect(feastOf(at(2026, 11, 28, 12))).toBeNull()
    expect(feastOf(at(2026, 11, 29, 12))).toBe('advent')
    expect(feastOf(at(2026, 12, 24, 12))).toBe('christmas')
    expect(feastOf(at(2026, 12, 26, 12))).toBe('yearEnd')
    expect(feastOf(at(2027, 1, 1, 12))).toBe('newYear')
    expect(feastOf(at(2027, 1, 8, 12))).toBeNull()
    // 2027 부활절 3/28, 추수감사주일 2026-11-15
    expect(feastOf(at(2027, 3, 26, 12))).toBe('holyWeek')
    expect(feastOf(at(2027, 3, 28, 12))).toBe('easter')
    expect(feastOf(at(2026, 11, 15, 12))).toBe('thanksgiving')
    expect(feastOf(at(2026, 11, 16, 12))).toBeNull()
  })

  it('한 줄 안에 같은 말씀이 두 번 나오지 않고, 순번은 줄 안에 있다', () => {
    const conditions = [null, 'clear', 'cloudy', 'fog', 'drizzle', 'rain', 'snow', 'thunder'] as const
    for (let day = 0; day < 366; day += 5) {
      for (const h of [2, 5, 9, 13, 18, 22]) {
        for (const c of conditions) {
          const m = pickMoment(new Date(2026, 0, 1 + day, h), c)
          expect(new Set(m.verses.map((v) => v.refLabel)).size).toBe(m.verses.length)
          expect(m.start).toBeLessThan(m.verses.length)
          expect(m.verses[m.start].text.length).toBeGreaterThan(10)
        }
      }
    }
  })
})
