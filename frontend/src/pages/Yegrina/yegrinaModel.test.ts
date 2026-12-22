import { describe, expect, it } from 'vitest'
import type { YegrinaPost } from '../../types/yegrina'
import { adoptSaved, buildOrder, dayParts, groupByMonth, type PhotoSlot } from './yegrinaModel'

const post = (id: number, taken_on: string): YegrinaPost => ({
  id, taken_on, title: '', body: null, place: null, is_published: true, photos: [],
})
const fresh = (name: string): PhotoSlot => ({ kind: 'new', file: { name } as File, url: name })
const saved = (id: number): PhotoSlot => ({ kind: 'saved', id, url: String(id) })
const photo = (id: number) => ({ id, url: `u${id}`, thumb_url: null, sort_order: id })

describe('예그리나 모델', () => {
  it('날짜를 시간대 보정 없이 읽는다', () => {
    expect(dayParts('2026-12-22')).toEqual({ year: 2026, month: 12, day: 22, weekday: 2 })
  })

  it('달별로 묶되 해가 다르면 나눈다', () => {
    const got = groupByMonth([post(1, '2026-12-22'), post(2, '2026-12-01'), post(3, '2025-12-31')])
    expect(got.map((c) => [c.key, c.posts.map((p) => p.id)])).toEqual([['2026-12', [1, 2]], ['2025-12', [3]]])
  })

  it('나눠 올려도 고른 순서가 남는다', () => {
    const [a, b, c] = [fresh('a'), fresh('b'), fresh('c')]
    let slots: PhotoSlot[] = [a, saved(7), b, c]

    const first = buildOrder(slots, [a, b])
    expect(first.order).toEqual(['new:0', '7', 'new:1'])
    slots = adoptSaved(slots, first.sent, [photo(10), photo(7), photo(11)])
    expect(slots.map((s) => (s.kind === 'saved' ? s.id : s.url))).toEqual([10, 7, 11, 'c'])

    expect(buildOrder(slots, [c]).order).toEqual(['10', '7', '11', 'new:0'])
  })
})
