import { describe, expect, it } from 'vitest'
import { deriveHeroSlot, getHeroSet, resolveHero } from './homeHero'

describe('deriveHeroSlot', () => {
  it('다크 테마의 20시~새벽 4시 전은 밤 슬롯', () => {
    expect(deriveHeroSlot(20, true)).toBe('night')
    expect(deriveHeroSlot(23, true)).toBe('night')
    expect(deriveHeroSlot(3, true)).toBe('night')
  })

  it('라이트 테마는 밤에도 저녁 사진을 그대로 쓴다', () => {
    expect(deriveHeroSlot(23, false)).toBe('evening')
    expect(deriveHeroSlot(3, false)).toBe('evening')
  })

  it('밤 시간대 밖에서는 테마와 무관하게 묵상 시간대를 따른다', () => {
    expect(deriveHeroSlot(19, true)).toBe('evening')
    expect(deriveHeroSlot(9, true)).toBe(deriveHeroSlot(9, false))
    expect(deriveHeroSlot(14, true)).toBe(deriveHeroSlot(14, false))
  })
})

describe('getHeroSet', () => {
  it('대림절·성탄 시기는 성탄 세트', () => {
    expect(getHeroSet(new Date(2026, 11, 9))).toBe('christmas')
    expect(getHeroSet(new Date(2026, 11, 25))).toBe('christmas')
  })

  it('주현절 당일(1/6)까지 성탄 세트', () => {
    expect(getHeroSet(new Date(2027, 0, 6))).toBe('christmas')
  })

  it('성탄 시기가 지난 겨울은 겨울 세트', () => {
    expect(getHeroSet(new Date(2027, 0, 20))).toBe('winter')
  })

  it('그 밖에는 자연 계절', () => {
    expect(getHeroSet(new Date(2026, 6, 15))).toBe('summer')
    expect(getHeroSet(new Date(2026, 9, 15))).toBe('autumn')
  })
})

describe('resolveHero', () => {
  it('교회 전경은 자연 계절 × 테마로 고른다(시간대 무관)', () => {
    const noon = new Date(2026, 6, 15, 12)
    const midnight = new Date(2026, 6, 15, 23)
    expect(resolveHero(noon, false).key).toBe('church-summer-day')
    expect(resolveHero(midnight, false).key).toBe('church-summer-day')
    expect(resolveHero(noon, true).key).toBe('church-summer-night')
  })

  it('대림절에도 교회 전경은 겨울 사진', () => {
    expect(resolveHero(new Date(2026, 11, 9, 10), true).key).toBe('church-winter-night')
  })

  it('낮·밤 사진이 서로 다른 파일', () => {
    const d = new Date(2026, 3, 15, 12)
    const light = resolveHero(d, false).src
    const dark = resolveHero(d, true).src
    expect(light).toBeTruthy()
    expect(dark).toBeTruthy()
    expect(light).not.toBe(dark)
  })
})
