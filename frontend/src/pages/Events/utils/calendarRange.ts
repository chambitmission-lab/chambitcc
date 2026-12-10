import { kstNow } from '../../../utils/kstTime'
import { mondayOf } from './weekPostcards'

/* /events 가 한 달을 볼 때의 조회·목록 범위. 화면(EventCalendar)과 진입 선요청(prefetch)이 같은 계산을 써야
 * queryKey 가 같아져 선요청한 캐시를 화면이 그대로 이어받는다. */

export const formatYMD = (d: Date): string =>
  `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`

export interface CalendarRange {
  /** 서버에 보내는 조회 기간 */
  startDate: string
  endDate: string
  /** 보이는 달의 1일·말일 */
  monthStartKey: string
  monthEndKey: string
  /** 목록(엽서·히어로·머리말)에 쓰는 경계 */
  listStartKey: string
  listEndKey: string
}

// 보이는 달의 1일 ~ (과거 달이면 그 달 말일 / 현재·미래 달이면 다음 달 말일)이 기본 범위.
// 받을 때는 앞뒤로 엿새씩 넉넉히 받는다 — 주(월~주일)와 달력 격자는 달 경계를 넘는데, 딱 1일부터 받으면
// 경계에 걸린 주의 지난달 쪽 날(예: 11/30 월요일) 일정이 '이번 주' 엽서와 달력의 회색 칸에서 빠진다.
// 목록(엽서·히어로·머리말)은 list* 경계로 다시 추린다 — 넉넉히 받은 만큼 옆 달 주가 통째로 끼어들지 않게
export const calendarRangeFor = (viewDate: Date, now: Date = kstNow()): CalendarRange => {
  const y = viewDate.getFullYear()
  const m = viewDate.getMonth()
  const isPastMonth = y < now.getFullYear() || (y === now.getFullYear() && m < now.getMonth())

  const first = new Date(y, m, 1)
  const monthEnd = new Date(y, m + 1, 0)
  const rangeEnd = isPastMonth ? monthEnd : new Date(y, m + 2, 0)
  const shift = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
  return {
    startDate: formatYMD(shift(first, -6)),
    endDate: formatYMD(shift(rangeEnd, 6)),
    monthStartKey: formatYMD(first),
    monthEndKey: formatYMD(monthEnd),
    // 지난 달은 그 달 것만, 현재·미래 달은 1일이 든 주의 월요일 ~ 범위 끝이 든 주의 주일
    listStartKey: formatYMD(isPastMonth ? first : mondayOf(first)),
    listEndKey: formatYMD(isPastMonth ? monthEnd : shift(mondayOf(rangeEnd), 6)),
  }
}

/** 목록 경계 안쪽 일정만 — 달력(회색 칸)용으로 넉넉히 받은 것 중에서 */
export const withinList = <T extends { start_datetime: string }>(
  events: T[],
  range: Pick<CalendarRange, 'listStartKey' | 'listEndKey'>,
  dayKeyOf: (e: T) => string,
): T[] =>
  events.filter((e) => {
    const key = dayKeyOf(e)
    return key >= range.listStartKey && key <= range.listEndKey
  })
