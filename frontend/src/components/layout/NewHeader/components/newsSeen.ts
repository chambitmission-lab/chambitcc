// 소식 탭을 마지막으로 본 시각(이 기기) — 헤더 소식 패널 왼쪽 배지의 "읽으면 사라짐" 기준.
// 소식 화면에서 그 탭을 볼 때 기록하고(News.tsx), 배지는 그 뒤에 올라온 새 글만 센다.
// 로그인 여부와 무관하게 기기에 남긴다(우리반 알림장 classLastVisit 과 같은 문법) — 다른 기기에선 한 번 더 보인다.
// 달력 띠와 "새 글 N건" 줄은 '이번 주에 올라온 것'이라는 사실이라 읽어도 그대로 둔다.
import { isValidDate, parseKstDate } from '../../../../utils/date/parse'
import { safeStorage } from '../../../../utils/safeStorage'

const KEY = 'news_tab_seen_v1'

const read = (): Record<string, number> => {
  const v = safeStorage.getJson(KEY)
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, number>) : {}
}

export const newsSeen = {
  get(tab: string): number | null {
    const at = read()[tab]
    return typeof at === 'number' ? at : null
  },
  mark(tab: string) {
    safeStorage.setJson(KEY, { ...read(), [tab]: Date.now() })
  },
}

/**
 * 마지막으로 본 뒤에 올라온 글인가. 본 적이 없으면 전부 안 읽은 글이다.
 * 올린 시각 후보(published_at · created_at) 가운데 가장 늦은 것으로 본다 —
 * 시각이 없는 날짜 전용 값('YYYY-MM-DD')은 올린 때를 알 수 없어 건너뛴다.
 */
export const isUnseen = (seenAt: number | null, ...posted: (string | null | undefined)[]): boolean => {
  if (seenAt === null) return true
  let latest = -Infinity
  for (const value of posted) {
    if (!value || !/\d[T ]\d/.test(value)) continue
    const d = parseKstDate(value)
    if (isValidDate(d)) latest = Math.max(latest, d.getTime())
  }
  return latest > seenAt
}
