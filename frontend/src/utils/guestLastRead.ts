import { safeStorage } from './safeStorage'

// 로그인하지 않은 사람이 마지막에 펼친 장 — 이 기기에만 남긴다(베타 첫 화면의 '이어 읽기').
// 로그인한 사람은 서버의 읽음 기록(이어읽기 카드)이 따로 맡는다.
const KEY = 'guest-last-read'

export interface GuestLastRead {
  book: number
  chapter: number
}

const inRange = (n: unknown, max: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= max

export const getGuestLastRead = (): GuestLastRead | null => {
  const v = safeStorage.getJson(KEY) as Partial<GuestLastRead> | null | undefined
  return v && inRange(v.book, 66) && inRange(v.chapter, 150) ? { book: v.book, chapter: v.chapter } : null
}

export const saveGuestLastRead = (book: number, chapter: number): void => {
  safeStorage.setJson(KEY, { book, chapter })
}
