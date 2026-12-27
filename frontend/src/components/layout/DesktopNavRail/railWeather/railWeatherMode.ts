import type { CurrentWeather } from '../../../../hooks/useWeather'
import type { RailWeatherMode } from './railWeatherScene'

/* 하늘 상태 → 레일 연출. 이슬비 = 가랑비(드문드문 천천히), 비 = 빗속의 등불, 뇌우 = 폭풍(번개), 눈 = 첫눈, 펑펑 오는 눈 = 함박눈, 강한 눈 = 눈보라.
 * 맑음·흐림·안개는 null — 아무것도 그리지 않는다 */
export const weatherToRailMode = (w: CurrentWeather | null): RailWeatherMode | null => {
  if (!w) return null
  switch (w.condition) {
    case 'drizzle':
      return 'drizzle'
    case 'rain':
      return 'rain'
    case 'thunder':
      return 'storm'
    case 'snow':
      /* 눈보라는 강한 눈 코드(75·86)일 때만 — 옆바람·눈번개 장면이라 '바람 없이 펑펑'과는 다르다.
       * 함박눈은 홈 히어로 눈과 같은 판정(snowLevel: 보통 눈 코드여도 내리는 양이 많으면) */
      return w.isHeavySnow ? 'blizzard' : w.snowLevel === 'heavy' ? 'snowfall' : 'snow'
    default:
      return null
  }
}
