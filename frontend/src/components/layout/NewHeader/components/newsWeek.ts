import { calendarDateKey, kstDateKey, kstNow } from '../../../../utils/date'

// 헤더 소식 패널의 "이번 주" — 교회의 한 주는 주일에서 토요일까지(서울 달력 기준).
// 달력 띠는 한 주를 다 보여 주지만 '새 글'은 최근 FRESH_DAYS 일(오늘 포함)에 올라온 것만 센다 —
// 금요일에 지난 주일 글을 '새 글'이라 하면 어색하다(2026-12-11 피드백). 띠 밖(지난주)으로는 넘어가지 않는다.

export interface NewsWeek {
  /** 주일~토요일의 날짜(일) 7개 */
  dates: number[]
  /** 오늘 요일 — 0=주일 */
  today: number
  /** 주일 날짜 'YYYY-MM-DD' */
  startKey: string
}

/** 오늘 포함 며칠 전까지를 새 글로 볼지 — 3이면 오늘·어제·그제 */
export const FRESH_DAYS = 3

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
 * 최근 FRESH_DAYS 일(이번 주 안)에 든 첫 날짜의 요일(0=주일). 없으면 null.
 * 후보를 여럿 받는 까닭: 주보는 주일 날짜(bulletin_date)와 올린 날(created_at)이 다르다 —
 * 금요일에 올린 다음 주일 주보는 금요일에, 주일 당일엔 주일 칸에 찍힌다.
 */
export const freshDow = (week: NewsWeek, ...candidates: (string | null | undefined)[]): number | null => {
  const start = keyToUtc(week.startKey)
  const from = Math.max(0, week.today - (FRESH_DAYS - 1))
  for (const value of candidates) {
    if (!value) continue
    const key = kstDateKey(value)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue
    const diff = Math.round((keyToUtc(key) - start) / DAY_MS)
    if (diff >= from && diff <= week.today) return diff
  }
  return null
}
