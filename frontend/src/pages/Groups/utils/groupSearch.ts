// /groups 내 방 찾기 — 받아 둔 목록 안에서 바로 거른다(서버 요청 없음).
// 이름·소개·테마·커버 한 단어를 보고, 띄어쓰기·대소문자는 무시한다.
// 초성만 쳐도 찾는다("ㄱㅇ" → 구역…) — 휴대폰에서 받침까지 치기 어려운 어르신을 위해.
import type { PrayerGroup } from '../../../types/prayer'
import { groupKeyword } from './groupKeyword'

/** 방이 이만큼 있을 때만 찾기 칸을 보여준다 — 2~3개인 대부분의 성도에겐 칸이 오히려 짐이다 */
export const GROUP_SEARCH_MIN = 6

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const isChoOnly = (s: string) => s.length > 0 && [...s].every((c) => CHO.includes(c))
const toCho = (s: string) =>
  [...s]
    .map((c) => {
      const code = c.charCodeAt(0) - 0xac00
      return code >= 0 && code < 11172 ? CHO[Math.floor(code / 588)] : c
    })
    .join('')

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '')

const haystack = (g: PrayerGroup) =>
  norm([g.name, g.description ?? '', g.theme?.name ?? '', groupKeyword(g)].join(' '))

export const matchGroup = (g: PrayerGroup, query: string): boolean => {
  const q = norm(query)
  if (!q) return true
  const text = haystack(g)
  if (text.includes(q)) return true
  return isChoOnly(q) && toCho(text).includes(q)
}
