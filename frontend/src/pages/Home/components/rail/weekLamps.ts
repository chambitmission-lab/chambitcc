// 이번 주 등불 — 누군가 한 번이라도 기도한 날(기도 등록 + 아멘)이면 그날 등불이 켜진다

export interface LampDay {
  date: string
  /** 그날 함께한 기도 수 */
  count: number
  state: 'lit' | 'unlit' | 'future'
  isToday: boolean
}

export const lampDays = (
  daily: ReadonlyArray<{ date: string; prayers: number; amens: number }>,
  todayIndex: number,
): LampDay[] =>
  daily.slice(0, 7).map((d, i) => {
    const count = d.prayers + d.amens
    return { date: d.date, count, state: count > 0 ? 'lit' : i > todayIndex ? 'future' : 'unlit', isToday: i === todayIndex }
  })
