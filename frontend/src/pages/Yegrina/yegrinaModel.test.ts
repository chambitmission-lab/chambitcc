import { describe, expect, it } from 'vitest'
import type { YegrinaPost } from '../../types/yegrina'
import { adoptSaved, buildOrder, dateLabel, dayParts, groupDays, monthCells, monthEnd, moveSlot, photoSources, pickMemory, type PhotoSlot } from './yegrinaModel'

const post = (id: number, taken_on: string): YegrinaPost => ({
  id, taken_on, title: '', body: null, place: null, room: null, album: null, is_published: true, photos: [],
})
const fresh = (name: string): PhotoSlot => ({ kind: 'new', file: { name } as File, url: name })
const saved = (id: number): PhotoSlot => ({ kind: 'saved', id, url: String(id) })
const photo = (id: number) => ({ id, url: `u${id}`, thumb_url: null, sort_order: id })

describe('예그리나 모델', () => {
  it('날짜를 시간대 보정 없이 읽는다', () => {
    expect(dayParts('2026-12-22')).toEqual({ year: 2026, month: 12, day: 22, weekday: 2 })
  })

  it('날짜를 요일까지 적는다', () => {
    expect(dateLabel('2026-12-20', true)).toBe('2026년 12월 20일 주일')
    expect(dateLabel('2026-12-20', false, false)).toBe('December 20, 2026')
  })

  it('달력은 1일의 요일만큼 비우고 말일까지 채운다', () => {
    const cells = monthCells('2028-02')
    expect(cells.indexOf('2028-02-01')).toBe(2)
    expect(cells.at(-1)).toBe('2028-02-29')
  })

  it('달의 마지막 날을 안다', () => {
    expect(monthEnd('2028-02')).toBe('2028-02-29')
    expect(monthEnd('2026-12')).toBe('2026-12-31')
  })

  it('하루씩 묶고, 덜 온 마지막 날은 미룬다', () => {
    const posts = [post(3, '2026-12-23'), post(2, '2026-12-23'), post(1, '2026-12-20')]
    expect(groupDays(posts, false).map((d) => [d.date, d.posts.length])).toEqual([['2026-12-23', 2], ['2026-12-20', 1]])
    expect(groupDays(posts, true).map((d) => d.date)).toEqual(['2026-12-23'])
    // 하루에 다 받지 못할 만큼 쓰신 날은 온 만큼 보인다
    expect(groupDays(posts.slice(0, 2), true)).toHaveLength(1)
  })

  it('사진을 끌어 옮긴 자리에 둔다', () => {
    const slots = [saved(1), saved(2), saved(3)]
    expect(moveSlot(slots, 0, 2)).toEqual([saved(2), saved(3), saved(1)])
    expect(moveSlot(slots, 2, 0)).toEqual([saved(3), saved(1), saved(2)])
  })

  it('몇 해 전 이맘때는 해를 넘어서도 가장 가까운 날을 고른다', () => {
    const posts = [post(1, '2026-01-01'), post(2, '2025-12-10'), post(3, '2024-01-02'), post(4, '2023-07-01')]
    expect(pickMemory(posts, '2026-12-30')?.id).toBe(3)
    expect(pickMemory(posts, '2026-04-01')).toBeNull()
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

describe('사진 고르기', () => {
  const photo = { id: 1, url: 'full', thumb_url: 'thumb', sort_order: 1 }
  it('크기를 알면 사본의 실제 폭을 적고 자리를 잡는다', () => {
    // 세로 사진의 사본은 긴 변(세로)이 480 이라 폭은 더 좁다
    expect(photoSources({ ...photo, width: 1000, height: 1500 })).toEqual({ srcSet: 'thumb 320w, full 1000w', width: 1000, height: 1500 })
  })
  it('크기를 모르는 옛 사진과 사본이 없는 작은 사진', () => {
    expect(photoSources(photo)).toEqual({ srcSet: 'thumb 480w, full 1600w', width: undefined, height: undefined })
    expect(photoSources({ ...photo, thumb_url: null, width: 300, height: 200 }).srcSet).toBeUndefined()
  })
})
