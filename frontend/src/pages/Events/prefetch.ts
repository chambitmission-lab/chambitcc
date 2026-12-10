// /events 진입 선요청 — RouteDataPrefetch(Suspense 바깥)에서 lazy 청크와 나란히 띄운다.
//
// 예전엔 청크 → 마운트 → 일정 목록 → (목록 뒤) 히어로 사진이 전부 직렬이었다. 히어로 사진은 '가장 가까운
// 일정'의 주로 정해져 목록이 와야 알 수 있으므로, 여기서 목록을 먼저 띄우고 오는 즉시 그 사진을 받는다.
// 훅과 같은 queryKey·queryFn 이고 사진도 EventHeroCard 와 같은 함수로 골라, 화면이 뜨면 둘 다 그대로 이어받는다.
import type { QueryClient } from '@tanstack/react-query'
import { queryClient } from '../../config/queryClient'
import { EVENT_CALENDAR_PAGE_SIZE, prefetchEventList } from '../../hooks/useEvents'
import { kstNow } from '../../utils/kstTime'
import { currentTheme, warmImage } from '../../utils/themeAssets'
import { calendarRangeFor, withinList } from './utils/calendarRange'
import { getNextEvent } from './utils/dateGrouping'
import { heroPostcardFor } from './utils/postcardFrames'
import { eventDayKey } from './utils/weekPostcards'

export const prefetchEventsRoute = async (
  qc: QueryClient = queryClient,
  // 히어로 사진까지 받을지 — 실제 진입은 항상, 메뉴 호버·유휴 예열은 데이터 여유가 있을 때만
  { photo = true }: { photo?: boolean } = {},
): Promise<void> => {
  const range = calendarRangeFor(kstNow())
  const events = await prefetchEventList(qc, range.startDate, range.endDate, EVENT_CALENDAR_PAGE_SIZE)
  const hero = getNextEvent(withinList(events, range, eventDayKey))
  if (!hero || !photo) return
  const { frame, wide } = heroPostcardFor(eventDayKey(hero), currentTheme())
  // EventHeroCard 의 <picture> 와 같은 갈림 — lg 이상은 가로 풍경, 그 아래는 주마다 도는 구도
  const isWide = window.matchMedia('(min-width: 1024px)').matches
  void warmImage(isWide ? wide.src : frame.src, 'high')
}
