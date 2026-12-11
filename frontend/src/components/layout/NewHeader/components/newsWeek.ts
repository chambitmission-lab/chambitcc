import { calendarDateKey, kstDateKey, kstNow } from '../../../../utils/date'

// 헤더 소식 패널의 "이번 주" — 교회의 한 주는 주일에서 토요일까지(서울 달력 기준).
// 주일~오늘 사이에 올라온 글만 '새 글'로 세고, 요일 띠의 그 날짜에 표시한다.

export interface NewsWeek {
  /** 주일~토요일의 날짜(일) 7개 */
  dates: number[]
  /** 오늘 요일 — 0=주일 */
  today: number
  /** 주일 날짜 'YYYY-MM-DD' */
  startKey: string
}

const DAY_MS = 86_400_000
const keyToUtc = (key: string): number => {
  const [y, m, d] = key.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

export const getNewsWeek = (now: Date = kstNow()): NewsWeek => {
  const today = now.getDay()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - today)
  return {
    dates: Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i).getDate()),
    today,
    startKey: calendarDateKey(start),
  }
}

/**
 * 이번 주(주일~오늘)에 든 첫 날짜의 요일(0=주일). 없으면 null.
 * 후보를 여럿 받는 까닭: 주보는 주일 날짜(bulletin_date)와 올린 날(created_at)이 다르다 —
 * 금요일에 올린 다음 주일 주보는 금요일에, 주일 당일엔 주일 칸에 찍힌다.
 */
export const freshDow = (week: NewsWeek, ...candidates: (string | null | undefined)[]): number | null => {
  const start = keyToUtc(week.startKey)
  for (const value of candidates) {
    if (!value) continue
    const key = kstDateKey(value)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue
    const diff = Math.round((keyToUtc(key) - start) / DAY_MS)
    if (diff >= 0 && diff <= week.today) return diff
  }
  return null
}
