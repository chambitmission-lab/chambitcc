import { describe, expect, it } from 'vitest'
import type { YegrinaRoom } from '../../types/yegrina'
import { applyRoomAction, movedOrder, roomRank, shownRooms } from './yegrinaRooms'

const room = (slug: string, extra: Partial<YegrinaRoom> = {}): YegrinaRoom => ({
  slug, name: slug, name_en: null, layout: 'text', is_hidden: false, count: 1, can_delete: false, ...extra,
})
const ROOMS = [room('today'), room('photo', { layout: 'photo' }), room('empty', { count: 0 }), room('hidden', { is_hidden: true }), room('hometown')]
const slugs = (rooms: YegrinaRoom[]) => rooms.map((r) => r.slug)

describe('방', () => {
  it('빈 방·숨긴 방·나의 살던 곳은 글모음에 없다', () => {
    expect(slugs(shownRooms(ROOMS))).toEqual(['today', 'photo'])
  })
  it('사진이 먼저인 글과 방 없는 글이 하루의 앞에 온다', () => {
    expect(['hidden', 'today', 'photo', null].sort((a, b) => roomRank(ROOMS, a) - roomRank(ROOMS, b))).toEqual(['photo', null, 'today', 'hidden'])
  })
  it('차례를 한 칸 옮기고 끝에서는 그대로 둔다', () => {
    expect(movedOrder(ROOMS, 'photo', -1).slice(0, 2)).toEqual(['photo', 'today'])
    expect(movedOrder(ROOMS, 'today', -1)).toEqual(slugs(ROOMS))
    expect(slugs(applyRoomAction(ROOMS, { type: 'order', slugs: ['empty', 'today'] }))).toEqual(['empty', 'today', 'photo', 'hidden', 'hometown'])
  })
})
