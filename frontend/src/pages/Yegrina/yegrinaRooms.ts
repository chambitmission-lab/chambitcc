// 글모음의 방 — 이름과 차례는 서버(yegrina_rooms)에 있고, 여기서는 찾고 추린다
import type { YegrinaRoom, YegrinaRoomAction } from '../../types/yegrina'

/** '나의 살던 곳' — 글모음이 아니라 가족소개에서 보여 준다 */
export const HOMETOWN = 'hometown'
/** 새 글이 처음 놓이는 방 */
export const FIRST_ROOM = 'today'
/** 백엔드 schemas/yegrina.py 의 YEGRINA_ROOM_NAME_MAX */
export const ROOM_NAME_MAX = 20

export const findRoom = (rooms: YegrinaRoom[], slug: string | null | undefined): YegrinaRoom | undefined =>
  slug ? rooms.find((r) => r.slug === slug) : undefined

export const roomName = (room: YegrinaRoom, ko: boolean): string => (ko ? room.name : (room.name_en ?? room.name))

/** 글모음에 보이는 방 — 글이 있고 숨기지 않은 방 */
export const shownRooms = (rooms: YegrinaRoom[]): YegrinaRoom[] =>
  rooms.filter((r) => r.slug !== HOMETOWN && !r.is_hidden && r.count > 0)

/** 하루 안에서 읽는 차례 — 사진이 먼저인 글이 앞, 나머지는 방이 놓인 차례대로 */
export const roomRank = (rooms: YegrinaRoom[], slug: string | null): number => {
  const at = rooms.findIndex((r) => r.slug === slug)
  return at < 0 || rooms[at].layout === 'photo' ? -1 : at
}

/** 이웃한 방과 자리를 바꾼 차례. listed 는 화면에 놓인 방들이다 */
export const movedOrder = (listed: YegrinaRoom[], slug: string, step: -1 | 1): string[] => {
  const slugs = listed.map((r) => r.slug)
  const from = slugs.indexOf(slug)
  const to = from + step
  if (from < 0 || to < 0 || to >= slugs.length) return slugs
  ;[slugs[from], slugs[to]] = [slugs[to], slugs[from]]
  return slugs
}

/** 방 고치기를 화면의 목록에 옮긴다 — 차례는 서버를 기다리지 않고, 미리보기는 서버 없이 */
export const applyRoomAction = (rooms: YegrinaRoom[], action: YegrinaRoomAction): YegrinaRoom[] => {
  switch (action.type) {
    case 'create':
      return [...rooms, { slug: `r-${rooms.length}`, name: action.name, name_en: null, layout: action.layout, is_hidden: false, count: 0, can_delete: true }]
    case 'update':
      return rooms.map((r) => (r.slug === action.slug ? { ...r, ...action.patch } : r))
    case 'delete':
      return rooms.filter((r) => r.slug !== action.slug)
    case 'order': {
      const place = (r: YegrinaRoom) => {
        const at = action.slugs.indexOf(r.slug)
        return at < 0 ? action.slugs.length : at
      }
      return [...rooms].sort((a, b) => place(a) - place(b))
    }
  }
}
