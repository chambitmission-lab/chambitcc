/* 홈 히어로 사진 고르기 — 오늘의 묵상 카드(DailyMeditationCard) 맨 위 사진 한 장을 정한다.
 * 계절·시간대·테마 판정과, 그 사진을 일찍 받기 위한 프리로드·선요청표 저장이 여기 모여 있다.
 * ★이 모듈은 import 되는 순간 프리로드를 걸고 선요청표를 저장한다 — 카드가 정적 import 로
 *   끌어와 홈 청크(NewHome)와 함께 평가되어야 한다(동적 import 로 떼면 홈 첫 사진이 늦어진다). */
import { deriveTimeOfDay } from '../../../hooks/useDailyMeditation'
import { getCurrentSeason } from '../../../utils/churchCalendar'
import type { TimeOfDay } from '../../../types/meditation'
import { getNaturalSeason, type NaturalSeason } from '../../../utils/naturalSeason'
import { tokenStore } from '../../../utils/tokenStore'
import { currentTheme } from '../../../utils/themeAssets'
import { IS_BETA } from '../../../config/site.mjs'
import heroSummerMorning from '../../../assets/hero/morning.webp'
import heroSummerAfternoon from '../../../assets/hero/afternoon.webp'
import heroSummerEvening from '../../../assets/hero/evening.webp'
import heroSpringMorning from '../../../assets/hero/spring-morning.webp'
import heroSpringAfternoon from '../../../assets/hero/spring-afternoon.webp'
import heroSpringEvening from '../../../assets/hero/spring-evening.webp'
import heroAutumnMorning from '../../../assets/hero/autumn-morning.webp'
import heroAutumnAfternoon from '../../../assets/hero/autumn-afternoon.webp'
import heroAutumnEvening from '../../../assets/hero/autumn-evening.webp'
import heroWinterMorning from '../../../assets/hero/winter-morning.webp'
import heroWinterAfternoon from '../../../assets/hero/winter-afternoon.webp'
import heroWinterEvening from '../../../assets/hero/winter-evening.webp'
import heroSpringNight from '../../../assets/hero/spring-night.webp'
import heroAutumnNight from '../../../assets/hero/autumn-night.webp'
import heroChristmasMorning from '../../../assets/hero/christmas-morning.webp'
import heroChristmasAfternoon from '../../../assets/hero/christmas-afternoon.webp'
import heroChristmasEvening from '../../../assets/hero/christmas-evening.webp'
import heroChurchSpringDay from '../../../assets/hero/church-spring-day.webp'
import heroChurchSpringNight from '../../../assets/hero/church-spring-night.webp'
import heroChurchSummerDay from '../../../assets/hero/church-summer-day.webp'
import heroChurchSummerNight from '../../../assets/hero/church-summer-night.webp'
import heroChurchAutumnDay from '../../../assets/hero/church-autumn-day.webp'
import heroChurchAutumnNight from '../../../assets/hero/church-autumn-night.webp'
import heroChurchWinterDay from '../../../assets/hero/church-winter-day.webp'
import heroChurchWinterNight from '../../../assets/hero/church-winter-night.webp'

/* 히어로 사진 슬롯 — 묵상 시간대(아침·낮·저녁)에 '밤'을 하나 더 얹는다.
 * '저녁'은 17시~새벽 4시까지 11시간이라, 해넘이 사진(가을·봄)이 밤 11시 다크 테마
 * 위에 혼자 밝게 뜬다. 20시~4시는 밤 사진으로 갈아끼우되 인사말·헤드라인·API 의
 * time_of_day 는 그대로 '저녁'을 쓴다(백엔드 무변경, "하루의 끝" 문구는 밤에도 맞다).
 * ★밤 사진은 다크 테마에서만 — 라이트 테마의 흰 카드 위에 남색 밤하늘은 언밸런스라
 *   (2026-09-29 사용자 확인) 라이트는 밤에도 저녁 사진을 그대로 쓴다. */
export type HeroSlot = TimeOfDay | 'night'
export const deriveHeroSlot = (hour: number, isDark: boolean): HeroSlot =>
  isDark && (hour >= 20 || hour < 4) ? 'night' : deriveTimeOfDay(hour)

/* 계절 × 슬롯 히어로 — 이미지·이모지·헤드라인이 함께 바뀌며 분위기를 만든다.
 * CSS 배경으로만 참조되므로 실제 다운로드는 현재 계절·슬롯 1장뿐이다.
 * (아래 preloadCurrentHero 가 그 한 장을 엔트리 실행 시점에 high 우선순위로 미리 받는다)
 * 밤: 봄=달빛 벚꽃(교토), 가을=안개 숲 위 보름달 — 둘 다 남색 하늘이라 다크 바탕에 녹는다.
 *     여름·겨울 저녁 사진은 이미 은하수 별하늘이라 밤 슬롯에 그대로 재사용한다. */
export type HeroSet = NaturalSeason | 'christmas'
const HERO_IMAGES: Record<HeroSet, Record<HeroSlot, string>> = {
  /* 성탄 세트 — 같은 눈 덮인 돌 예배당(트리·리스·촛불 길)을 새벽·낮·성탄 이브로.
   * 저녁 사진이 이미 남색 밤하늘이라 밤 슬롯에 그대로 쓴다. */
  christmas: {
    morning: heroChristmasMorning,
    afternoon: heroChristmasAfternoon,
    evening: heroChristmasEvening,
    night: heroChristmasEvening,
  },
  spring: {
    morning: heroSpringMorning,
    afternoon: heroSpringAfternoon,
    evening: heroSpringEvening,
    night: heroSpringNight,
  },
  summer: {
    morning: heroSummerMorning,
    afternoon: heroSummerAfternoon,
    evening: heroSummerEvening,
    night: heroSummerEvening,
  },
  autumn: {
    morning: heroAutumnMorning,
    afternoon: heroAutumnAfternoon,
    evening: heroAutumnEvening,
    night: heroAutumnNight,
  },
  winter: {
    morning: heroWinterMorning,
    afternoon: heroWinterAfternoon,
    evening: heroWinterEvening,
    night: heroWinterEvening,
  },
}

/* 교회 전경 히어로(2026-11-14) — 자연 계절 × 테마로 고른다(시간대와는 무관).
 * 라이트 = 낮의 예배당, 다크 = 불 켜진 저녁 예배당. 봄 벚꽃·여름 신록·가을 단풍·겨울 눈.
 * 끄면(false) 위 계절×슬롯 표로 돌아간다.
 * 여덟 장 모두 같은 구도(704×900, 종탑 꼭대기 y≈65)로 잘라 둔 것이라 CSS 는 위쪽 정렬(center top)
 * 하나로 맞는다 — 새 사진을 넣을 때도 세로 원본(704×1524)에서 y 430~1330 을 자를 것. */
const USE_CHURCH_HERO = !IS_BETA
const CHURCH_HERO: Record<NaturalSeason, { light: string; dark: string }> = {
  spring: { light: heroChurchSpringDay, dark: heroChurchSpringNight },
  summer: { light: heroChurchSummerDay, dark: heroChurchSummerNight },
  autumn: { light: heroChurchAutumnDay, dark: heroChurchAutumnNight },
  winter: { light: heroChurchWinterDay, dark: heroChurchWinterNight },
}

/* 넓은 칸(갤럭시 폴드 펼침·휴대폰 가로·태블릿 세로)용 교회 전경 — 세로 사진(704×900)은 칸이
 * 가로로 넓어지면 cover 가 위쪽 30%만 남겨 종탑 십자가만 보인다. 그 폭에서는 /visit 히어로의
 * 가로 풍경(교회 오른쪽·왼쪽 빈 하늘, 1280px 판)을 대신 깐다 — 건물 전체가 오른쪽에 서고
 * 인사말은 왼쪽 하늘에 앉는다. 전환은 CSS(meditation-card-hero.css, 아래 WIDE_HERO_MEDIA 와 짝)가
 * 하므로 폴드를 접었다 펴도 바로 바뀐다. PC(lg 이상)는 칼럼이 좁아 세로 사진 그대로. */
export const WIDE_HERO_MEDIA = '(min-width: 600px) and (max-width: 1023px)'
const wideChurchHero = (season: NaturalSeason, isDark: boolean) =>
  `/images/visit/scene-${season}-${isDark ? 'night' : 'day'}-m.webp`
export const isWideHero = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia(WIDE_HERO_MEDIA).matches

/* 지금 보여줄 히어로 한 장 — 렌더·엔트리 프리로드가 같은 판정을 쓴다 */
export const resolveHero = (
  date: Date,
  isDark: boolean,
): { key: string; src: string; wideSrc?: string } => {
  if (USE_CHURCH_HERO) {
    const season = getNaturalSeason(date)
    const pair = CHURCH_HERO[season]
    const wideSrc = wideChurchHero(season, isDark)
    return isDark
      ? { key: `church-${season}-night`, src: pair.dark, wideSrc }
      : { key: `church-${season}-day`, src: pair.light, wideSrc }
  }
  const set = getHeroSet(date)
  const slot = deriveHeroSlot(date.getHours(), isDark)
  return { key: `${set}-${slot}`, src: HERO_IMAGES[set][slot] }
}

/* 히어로 사진 세트 — 대림절 첫 주일부터 주현절(1/6)까지는 성탄 세트, 그 밖엔 자연 계절.
 * 2월까지 이어지는 겨울 전체가 아니라 교회력의 성탄 시기에만 크리스마스를 보여준다. */
export const getHeroSet = (date: Date): HeroSet => {
  const church = getCurrentSeason(date)
  const isEpiphanyDay = date.getMonth() === 0 && date.getDate() === 6
  if (church === 'advent' || church === 'christmas' || isEpiphanyDay) return 'christmas'
  return getNaturalSeason(date)
}

/* 홈 LCP 후보인 히어로 사진을 엔트리 실행 시점에 미리 받는다.
 * CSS 배경(::before)은 HTML 프리로드 스캐너가 볼 수 없고, 요소가 레이아웃된 뒤에야
 * 낮은 우선순위로 요청된다 — 느린 4G 실측에서 사진 한 장에 3초가 걸린 이유.
 * 이 모듈은 엔트리에 있으므로 비로그인 랜딩에서도 평가된다 → 홈(피드)이 그려질 때만 건다. */
const preloadCurrentHero = () => {
  if (typeof document === 'undefined') return
  const isHome = !!tokenStore.getAccess() || /^#\/feed(\?|$)/.test(window.location.hash)
  if (!isHome) return
  const now = new Date()
  // 테마는 index.html 선적용 스크립트가 이미 .dark 를 붙인 뒤라 DOM 에서 바로 읽는다
  const hero = resolveHero(now, currentTheme() === 'dark')
  // 넓은 칸이면 실제로 깔리는 건 가로 풍경 쪽이다
  const src = (isWideHero() && hero.wideSrc) || hero.src
  if (document.querySelector(`link[rel="preload"][href="${src}"]`)) return
  const link = document.createElement('link')
  link.rel = 'preload'
  link.as = 'image'
  link.href = src
  link.setAttribute('fetchpriority', 'high')
  document.head.appendChild(link)
}
preloadCurrentHero()

/* 다음 방문 선요청표 — 위 프리로드도 엔트리 JS 가 다 받아져 실행된 뒤에야 걸린다.
 * 오늘부터 사흘 치 '날짜 → 슬롯별 사진 URL(해시 경로)'을 저장해 두면 index.html 이
 * 문서 파싱 시점에 JS 와 나란히 사진을 받기 시작한다. 계절·대림절 판정은 여기서만
 * 하고 index.html 은 날짜·시각·테마로 칸만 고른다(로직 중복 없음).
 * 키·형식은 index.html 의 홈 히어로 선요청 스크립트와 동일하게 유지할 것. */
const HERO_PLAN_KEY = 'home_hero_plan'
const saveHeroPlan = () => {
  try {
    const plan: Record<string, Partial<Record<HeroSlot | 'light' | 'dark' | 'lightWide' | 'darkWide', string>>> = {}
    const base = new Date()
    for (let i = 0; i < 3; i++) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i)
      const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
      // light·dark 칸이 있으면 index.html 이 슬롯보다 먼저 본다(교회 전경 = 테마로만 고름)
      // lightWide·darkWide = 넓은 칸(WIDE_HERO_MEDIA)에서 대신 깔리는 가로 풍경
      const season = getNaturalSeason(d)
      plan[key] = USE_CHURCH_HERO
        ? { ...CHURCH_HERO[season], lightWide: wideChurchHero(season, false), darkWide: wideChurchHero(season, true) }
        : HERO_IMAGES[getHeroSet(d)]
    }
    const json = JSON.stringify(plan)
    if (localStorage.getItem(HERO_PLAN_KEY) !== json) localStorage.setItem(HERO_PLAN_KEY, json)
  } catch {
    /* 저장소가 막혀 있어도 위 엔트리 프리로드로 충분하다 */
  }
}
if (typeof window !== 'undefined') {
  if ('requestIdleCallback' in window) window.requestIdleCallback(saveHeroPlan, { timeout: 5000 })
  else setTimeout(saveHeroPlan, 3000)
}
