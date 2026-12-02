import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDailyMeditation, deriveTimeOfDay } from '../../../hooks/useDailyMeditation'
import { useAuth } from '../../../hooks/useAuth'
import { useChapterReadStatus } from '../../../hooks/useBibleReading'
import {
  useCurrentWeather,
  useSundayRain,
  type WeatherCondition,
} from '../../../hooks/useWeather'
import { useLanguage } from '../../../contexts/LanguageContext'
import type { Language } from '../../../locales'
import { getCurrentUser } from '../../../utils/auth'
import { showToast } from '../../../utils/toast'
import {
  dayOfYear,
  getCurrentSeason,
  getSeasonSegments,
  type ChurchSeason,
} from '../../../utils/churchCalendar'
import type { TimeOfDay } from '../../../types/meditation'
import { getNaturalSeason, type NaturalSeason } from '../../../utils/naturalSeason'
import { tokenStore } from '../../../utils/tokenStore'
import { preloadRoute } from '../../../utils/routePreload'
import { useThemeArt } from '../../../hooks/useThemeArt'
import { useTheme } from '../../../contexts/ThemeContext'
import { currentTheme } from '../../../utils/themeAssets'
import { VERSE_SCENE, VERSE_SCENE_WINTER } from '../../../utils/themeAssets'
import VerseSceneFire from './VerseSceneFire'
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
import { WeatherGlyph, type WeatherGlyphName } from './WeatherIcons'
import TodayChurchEnvelope from './TodayChurchEnvelope'
import CompanionHeroButton from './CompanionHeroButton'
import { formatMonthDay } from '../../../utils/date'
import './DailyMeditationCard.css'
import HeroLights from './HeroLights'

const GREETING_KEYS = {
  morning: 'homeGreetingMorning',
  afternoon: 'homeGreetingAfternoon',
  evening: 'homeGreetingEvening',
} as const satisfies Record<TimeOfDay, string>

/* 히어로 사진 슬롯 — 묵상 시간대(아침·낮·저녁)에 '밤'을 하나 더 얹는다.
 * '저녁'은 17시~새벽 4시까지 11시간이라, 해넘이 사진(가을·봄)이 밤 11시 다크 테마
 * 위에 혼자 밝게 뜬다. 20시~4시는 밤 사진으로 갈아끼우되 인사말·헤드라인·API 의
 * time_of_day 는 그대로 '저녁'을 쓴다(백엔드 무변경, "하루의 끝" 문구는 밤에도 맞다).
 * ★밤 사진은 다크 테마에서만 — 라이트 테마의 흰 카드 위에 남색 밤하늘은 언밸런스라
 *   (2026-09-29 사용자 확인) 라이트는 밤에도 저녁 사진을 그대로 쓴다. */
type HeroSlot = TimeOfDay | 'night'
const deriveHeroSlot = (hour: number, isDark: boolean): HeroSlot =>
  isDark && (hour >= 20 || hour < 4) ? 'night' : deriveTimeOfDay(hour)

/* 계절 × 슬롯 히어로 — 이미지·이모지·헤드라인이 함께 바뀌며 분위기를 만든다.
 * CSS 배경으로만 참조되므로 실제 다운로드는 현재 계절·슬롯 1장뿐이다.
 * (아래 preloadCurrentHero 가 그 한 장을 엔트리 실행 시점에 high 우선순위로 미리 받는다)
 * 밤: 봄=달빛 벚꽃(교토), 가을=안개 숲 위 보름달 — 둘 다 남색 하늘이라 다크 바탕에 녹는다.
 *     여름·겨울 저녁 사진은 이미 은하수 별하늘이라 밤 슬롯에 그대로 재사용한다. */
type HeroSet = NaturalSeason | 'christmas'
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
const USE_CHURCH_HERO = true
const CHURCH_HERO: Record<NaturalSeason, { light: string; dark: string }> = {
  spring: { light: heroChurchSpringDay, dark: heroChurchSpringNight },
  summer: { light: heroChurchSummerDay, dark: heroChurchSummerNight },
  autumn: { light: heroChurchAutumnDay, dark: heroChurchAutumnNight },
  winter: { light: heroChurchWinterDay, dark: heroChurchWinterNight },
}

/* 지금 보여줄 히어로 한 장 — 렌더·엔트리 프리로드가 같은 판정을 쓴다 */
const resolveHero = (date: Date, isDark: boolean): { key: string; src: string } => {
  if (USE_CHURCH_HERO) {
    const season = getNaturalSeason(date)
    const pair = CHURCH_HERO[season]
    return isDark
      ? { key: `church-${season}-night`, src: pair.dark }
      : { key: `church-${season}-day`, src: pair.light }
  }
  const set = getHeroSet(date)
  const slot = deriveHeroSlot(date.getHours(), isDark)
  return { key: `${set}-${slot}`, src: HERO_IMAGES[set][slot] }
}

/* 히어로 사진 세트 — 대림절 첫 주일부터 주현절(1/6)까지는 성탄 세트, 그 밖엔 자연 계절.
 * 2월까지 이어지는 겨울 전체가 아니라 교회력의 성탄 시기에만 크리스마스를 보여준다. */
const getHeroSet = (date: Date): HeroSet => {
  const church = getCurrentSeason(date)
  const isEpiphanyDay = date.getMonth() === 0 && date.getDate() === 6
  if (church === 'advent' || church === 'christmas' || isEpiphanyDay) return 'christmas'
  return getNaturalSeason(date)
}

/* 눈 앰비언트 — 실황이 눈일 때만 히어로 안에서 은은하게 내리는 글리프.
 * (계절 장식(봄 꽃잎·가을 낙엽)은 2026-09-02 제거 — 하늘 연출은 실제 날씨(비·눈)만 따른다) */
const SNOW_GLYPH = '❄️'

/* 눈 파티클 배치 상수 — 렌더마다 흔들리지 않도록 고정값 사용 */
const SNOW_PARTICLES = [
  { left: '8%', delay: '0s', duration: '13s', drift: '18px', size: '11px', opacity: 0.5 },
  { left: '24%', delay: '4.5s', duration: '16s', drift: '-14px', size: '9px', opacity: 0.4 },
  { left: '43%', delay: '9s', duration: '12s', drift: '22px', size: '12px', opacity: 0.55 },
  { left: '61%', delay: '2s', duration: '17s', drift: '-20px', size: '10px', opacity: 0.45 },
  { left: '76%', delay: '6.5s', duration: '14s', drift: '16px', size: '13px', opacity: 0.5 },
  { left: '90%', delay: '11s', duration: '15s', drift: '-12px', size: '9px', opacity: 0.4 },
] as const

/* 비 앰비언트 — 눈·꽃잎과 달리 이모지가 아니라 얇은 빗줄기(CSS 선)로 떨어진다.
 * 사진 위에서 이모지 비는 장난스러워 보여 사선 스트릭으로 대신했다. */
const RAIN_DROPS = [
  { left: '6%', delay: '0s', duration: '1.1s', length: '16px', opacity: 0.5 },
  { left: '14%', delay: '0.5s', duration: '1.35s', length: '12px', opacity: 0.38 },
  { left: '23%', delay: '0.2s', duration: '1s', length: '18px', opacity: 0.46 },
  { left: '31%', delay: '0.8s', duration: '1.25s', length: '14px', opacity: 0.34 },
  { left: '39%', delay: '0.35s', duration: '1.15s', length: '17px', opacity: 0.5 },
  { left: '48%', delay: '0.95s', duration: '1.05s', length: '13px', opacity: 0.4 },
  { left: '56%', delay: '0.15s', duration: '1.3s', length: '15px', opacity: 0.44 },
  { left: '64%', delay: '0.65s', duration: '1.1s', length: '18px', opacity: 0.36 },
  { left: '72%', delay: '0.3s', duration: '1.2s', length: '13px', opacity: 0.48 },
  { left: '81%', delay: '0.85s', duration: '1.05s', length: '16px', opacity: 0.38 },
  { left: '89%', delay: '0.45s', duration: '1.3s', length: '14px', opacity: 0.44 },
  { left: '96%', delay: '0.1s', duration: '1.15s', length: '17px', opacity: 0.34 },
] as const

/* 주일 비 힌트 — 지금 비가 안 와도 주일 예보가 젖어 있으면, 진짜 비보다
 * 훨씬 성기고 느리고 옅은 가랑비 몇 가닥으로 "예보를 풍경으로" 보여준다. */
const HINT_RAIN_DROPS = [
  { left: '12%', delay: '0s', duration: '2.4s', length: '11px', opacity: 0.2 },
  { left: '32%', delay: '1.1s', duration: '2.8s', length: '9px', opacity: 0.15 },
  { left: '55%', delay: '0.5s', duration: '2.2s', length: '12px', opacity: 0.22 },
  { left: '74%', delay: '1.6s', duration: '2.6s', length: '10px', opacity: 0.16 },
  { left: '91%', delay: '0.8s', duration: '2.4s', length: '11px', opacity: 0.18 },
] as const

/* 주일 우산 속삭임 — 안내문이 아니라 챙겨주는 한마디로 읽히도록 며칠마다
 * 다른 문장을 보여준다. 날짜 기반이라 하루 안에서는 바뀌지 않는다. */
const SUNDAY_RAIN_WHISPER_KEYS = [
  'homeWeatherSundayRain1',
  'homeWeatherSundayRain2',
  'homeWeatherSundayRain3',
] as const

/* 젖은 하늘일 때만 칩에 한 단어를 붙인다 — 맑음·흐림·안개는 아이콘으로 충분 */
const WEATHER_LABEL_KEYS = {
  drizzle: 'homeWeatherDrizzle',
  rain: 'homeWeatherRain',
  snow: 'homeWeatherSnow',
  thunder: 'homeWeatherThunder',
} as const satisfies Partial<Record<WeatherCondition, string>>

/* 이 확률 이상이면 강수확률을 함께 보여준다 (우산 챙길 판단선) */
const POP_VISIBLE_THRESHOLD = 40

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
  const { src } = resolveHero(now, currentTheme() === 'dark')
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
    const plan: Record<string, Partial<Record<HeroSlot | 'light' | 'dark', string>>> = {}
    const base = new Date()
    for (let i = 0; i < 3; i++) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i)
      const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
      // light·dark 칸이 있으면 index.html 이 슬롯보다 먼저 본다(교회 전경 = 테마로만 고름)
      plan[key] = USE_CHURCH_HERO ? CHURCH_HERO[getNaturalSeason(d)] : HERO_IMAGES[getHeroSet(d)]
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

/* 날씨 조회 실패 시 인사말 끝에 붙는 시간대 아이콘 */
const HERO_FALLBACK_GLYPH: Record<TimeOfDay, WeatherGlyphName> = {
  morning: 'sun',
  afternoon: 'cloudSun',
  evening: 'moon',
}

/* 헤드라인 강조 — 번역 문자열의 [[…]] 구간만 빛을 머금은 액센트로 칠한다.
 * 언어마다 강조할 낱말이 다르므로(ko '빛나는' / en 'shining') 코드가 아니라
 * 로케일 문자열이 어디를 강조할지 정한다. */
function renderHeadline(text: string) {
  const parts = text.split(/\[\[(.+?)\]\]/)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className="meditation-hero-accent">
        {part}
      </span>
    ) : (
      part
    ),
  )
}

const HEADLINE_KEYS = {
  morning: ['homeHeadlineMorning1', 'homeHeadlineMorning2'],
  afternoon: ['homeHeadlineAfternoon1', 'homeHeadlineAfternoon2'],
  evening: ['homeHeadlineEvening1', 'homeHeadlineEvening2'],
} as const satisfies Record<TimeOfDay, readonly [string, string]>

const SEASON_LABEL_KEYS = {
  advent: 'homeSeasonAdvent',
  christmas: 'homeSeasonChristmas',
  lent: 'homeSeasonLent',
  easter: 'homeSeasonEaster',
  epiphany: 'homeSeasonEpiphany',
  ordinary: 'homeSeasonOrdinary',
} as const satisfies Record<ChurchSeason, string>

/* 절기 리본 탭 시 보여줄 한 줄 의미 — 모바일에서 절기를 배우는 통로 */
const SEASON_MEANING_KEYS = {
  advent: 'homeSeasonMeaningAdvent',
  christmas: 'homeSeasonMeaningChristmas',
  epiphany: 'homeSeasonMeaningEpiphany',
  lent: 'homeSeasonMeaningLent',
  easter: 'homeSeasonMeaningEaster',
  ordinary: 'homeSeasonMeaningOrdinary',
} as const satisfies Record<ChurchSeason, string>

const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const

/* 호명과 인사를 따로 감싼다 — 교회 전경 히어로에서는 CSS 가 인사(.is-base)를 다음 줄로
 * 내려 글줄을 왼쪽에 모은다. 한 줄로 길게 뻗으면 오른쪽 "참빛교회" 간판을 가렸다. */
const buildGreeting = (base: string, fullName: string | null, language: Language): React.ReactNode => {
  if (!fullName) return base
  if (language === 'en') return `${base}, ${fullName}`
  return (
    <>
      <span className="meditation-hero-greeting-part">{fullName} 님,</span>{' '}
      <span className="meditation-hero-greeting-part is-base">{base}</span>
    </>
  )
}

/* 예상 소요시간 — 절당 약 10초(묵독 기준) 가정, 최소 1분 */
const READ_SECONDS_PER_VERSE = 10

const estimateMinutes = (verseCount: number): number =>
  Math.max(1, Math.ceil((verseCount * READ_SECONDS_PER_VERSE) / 60))

interface DailyMeditationCardProps {
  /** [나의 묵상 나누기] 버튼 — 기도/묵상 작성기를 여는 콜백 (없으면 버튼 미노출) */
  onWriteMeditation?: () => void
}

const DailyMeditationCard = ({ onWriteMeditation }: DailyMeditationCardProps) => {
  const navigate = useNavigate()
  const { t, language } = useLanguage()
  /* 홈 묶음(useHomeSummary)에 섞지 않고 critical 단독 요청으로 가장 먼저 받는다 —
   * 묶음은 운영에서 0.6~1.2초(오늘의 읽기·동행·그룹 조각이 무겁다)인데 이 카드 조각은 50~100ms 라,
   * 묶음을 기다리면 첫 화면 맨 위 카드가 가장 늦게 채워졌다(2026-10-28 실측). 자식 effect 가 부모보다
   * 먼저 돌아 기도 목록·묶음보다도 앞서 출발한다. */
  const { data, error } = useDailyMeditation({ priority: 'critical' })
  /* 스켈레톤을 거쳐 데이터가 채워진 경우에만 본문을 페이드인한다 —
   * 캐시로 즉시 그려질 때(재방문)는 애니메이션 없이 바로 완성형으로.
   * lazy initializer라 마운트 첫 렌더의 상태가 그대로 고정된다. */
  const [enteredFromSkeleton] = useState(() => !data)
  /* 실황 날씨(아이콘+기온) — 못 불러오면 null: 칩을 숨기고 인사말 아이콘으로 폴백.
   * 로딩 중(isWeatherLoading)에는 폴백을 띄우지 않는다 — 띄우면 응답이 도착하는
   * 순간 사라져 새로고침마다 아이콘이 깜빡인다. 대신 칩 자리에 '어디 날씨인지'(교회 지명)를 둔다. */
  const { weather, isLoading: isWeatherLoading } = useCurrentWeather()
  /* 지명 칩을 거쳐 기온이 도착한 경우에만 칩을 살짝 올려 바꾼다 — 캐시로 바로 그려지면 그대로 */
  const [weatherEnteredFromPlace] = useState(() => isWeatherLoading)
  /* 다가오는 주일의 강수확률 — 주일이 3일 안으로 들어왔을 때만 조회된다 */
  const sundayPop = useSundayRain()
  const { fullName } = getCurrentUser()
  const { isLoggedIn } = useAuth()
  /* 핵심 절 박스 뒤 장면(예수님과 어린양) — 테마 쌍을 마운트 동안 등록해 토글 직전
   * 선요청이 반대 테마 파일을 챙기게 하고, 도착 전엔 바탕색만 두었다가 페이드인한다 */
  /* 겨울(12~2월)에는 눈밭 장면으로 바꾼다 — 봄이 오면 원래 들판으로 돌아간다 */
  const winterScene = getNaturalSeason(new Date()) === 'winter'
  const sceneReady = useThemeArt(winterScene ? VERSE_SCENE_WINTER : VERSE_SCENE)
  /* 히어로 밤 슬롯 판정용 — 테마 토글 시 사진도 즉시 따라간다 */
  const { theme } = useTheme()
  /* 말씀 길이에 따른 밀도 단계 — 절이 길수록 글자를 한 단계씩 줄인다.
   * 박스가 세로로 자라면 뒤에 깔린 들판 장면도 같이 확대돼(cover) 어린양이
   * 클로즈업처럼 잘려 보이기 때문에, "글자를 줄이고 장면은 그대로" 쪽으로 간다.
   * 공백을 뺀 글자 수로 재면 어절 수와 무관하게 줄 수에 비례한다. */
  const verseDensity = (() => {
    const len = data?.verse.text.replace(/\s/g, '').length ?? 0
    if (len > 92) return ' is-xlong'
    if (len > 48) return ' is-long'
    return ''
  })()

  // 오늘 본문(장)의 절 단위 읽음 상태 — 비로그인/로딩 중엔 미조회
  const { data: readStatus } = useChapterReadStatus(
    data?.passage.book_number ?? 0,
    data?.passage.chapter ?? 0,
    isLoggedIn(),
  )

  if (error) {
    return null
  }

  /* ── 첫 진입 최적화: 쉘 먼저, 데이터만 스켈레톤 ──
   * 히어로 사진·인사말·헤드라인·절기 태그·여정 리본은 API 없이 전부
   * 클라이언트에서 계산되므로 로딩 중에도 완성형 그대로 그린다.
   * API에 기대는 본문(구절·핵심 절·질문·CTA) 자리만 실제 높이의
   * 스켈레톤으로 예약해, 데이터가 와도 카드 상단은 1px도 안 움직인다. */
  const today = new Date()
  const timeOfDay: TimeOfDay =
    data?.context.time_of_day ?? deriveTimeOfDay(today.getHours())

  /* ── 교회력 절기 리본 ──
   * 백엔드 plan_day.season은 시드 플레이스홀더(전부 epiphany)라
   * 절기 태그·리본 모두 프론트 계산값(churchCalendar)을 쓴다. */
  const season = getCurrentSeason(today)
  /* 히어로 사진 — 서버가 준 time_of_day 와 무관하게 로컬 시각·테마 기준 */
  const hero = resolveHero(today, theme === 'dark')

  /* ── 날씨 연출 ──
   * 앰비언트는 실제 하늘(비·눈)일 때만 흐른다 — 계절 배경 사진은 그대로 두되
   * 맑은 날에 장식이 떨어지지는 않는다. */
  /* 교회 전경 히어로 — 우상단이 종탑 십자가와 겹쳐 알람 종을 헤드라인 줄로 옮긴다 */
  const isChurchHero = hero.key.startsWith('church-')
  /* 구절 알람 설정 진입점 — 원하는 시간에 오늘의 말씀 푸시 */
  const alarmButton = (
    <button
      type="button"
      className="meditation-alarm-btn"
      onClick={() => navigate('/bible/alarm')}
      onPointerEnter={() => void preloadRoute('/bible/alarm')}
      onPointerDown={() => void preloadRoute('/bible/alarm')}
      aria-label={t('homeVerseAlarmAria')}
      title={t('homeVerseAlarmAria')}
    >
      <span className="material-icons-round" aria-hidden>notifications</span>
    </button>
  )

  const condition = weather?.condition
  const isRaining =
    condition === 'rain' || condition === 'drizzle' || condition === 'thunder'
  const isSnowing = condition === 'snow'

  const weatherLabel =
    condition && condition in WEATHER_LABEL_KEYS
      ? t(WEATHER_LABEL_KEYS[condition as keyof typeof WEATHER_LABEL_KEYS])
      : null
  const pop = weather?.precipitationProbability ?? null
  const showPop = pop !== null && pop >= POP_VISIBLE_THRESHOLD
  /* 우산 안내도 칩과 같은 판단선을 쓴다 — 낮은 확률까지 알리면 양치기 소년이 된다 */
  const showSundayRain = sundayPop !== null && sundayPop >= POP_VISIBLE_THRESHOLD
  /* 비 오는 창가(/prayer-rest) 입구 — 교회 좌표에 지금 비가 올 때만 헤드라인 아래 한 줄로.
   * 눈은 제외(창가 장면이 빗방울이라). dev 서버에선 홈 주소에 ?rain=1 을 붙여 미리 본다 */
  const rainDemo = import.meta.env.DEV && window.location.hash.includes('rain=1')
  const showRainWindow = (weather && (condition === 'rain' || condition === 'drizzle' || condition === 'thunder')) || rainDemo
  /* 지금 이미 비·눈 연출이 흐르고 있으면 힌트 가랑비는 겹치지 않는다 */
  const showRainHint = showSundayRain && !isRaining && !isSnowing
  const todayDoy = dayOfYear(today)
  const ribbonSegments = getSeasonSegments(today.getFullYear()).map((seg) => {
    const startDoy = dayOfYear(seg.start)
    const endDoy = dayOfYear(seg.end)
    const span = endDoy - startDoy + 1
    const fillPercent =
      todayDoy > endDoy
        ? 100
        : todayDoy < startDoy
          ? 0
          : ((todayDoy - startDoy + 1) / span) * 100
    const range = `${seg.start.getMonth() + 1}/${seg.start.getDate()} ~ ${seg.end.getMonth() + 1}/${seg.end.getDate()}`
    const label = t(SEASON_LABEL_KEYS[seg.key])
    const meaning = t(SEASON_MEANING_KEYS[seg.key])
    return {
      key: seg.key,
      span,
      fillPercent,
      isCurrent: todayDoy >= startDoy && todayDoy <= endDoy,
      title: `${label} · ${range}`,
      meaning,
      description: `${label} (${range}) — ${meaning}`,
    }
  })

  /* 여정 일수 — 로딩 중엔 서버 값과 같게 수렴하는 클라이언트 계산치(연중 일차)를
   * 먼저 보여준다. 응답이 와도 값이 같아 화면은 바뀌지 않는다. */
  const journeyDay = data?.day_number ?? todayDoy
  const journeyTotal =
    data?.total_days ?? dayOfYear(new Date(today.getFullYear(), 11, 31))

  /* ── 본문 읽기 CTA 상태 (안 읽음 / 읽는 중 / 완료) ──
   * 오늘 본문 범위(verse_start~verse_end)의 읽음 상태로 레이블·딥링크가 바뀐다.
   * 읽는 중이면 첫 안 읽은 절로 이어가고, 완료면 처음부터 다시 읽기. */
  const verseStart = data?.passage.verse_start ?? 0
  const verseEnd = data?.passage.verse_end ?? 0
  const rangeStatuses = readStatus?.verses.filter(
    (v) => v.verse >= verseStart && v.verse <= verseEnd,
  )
  const readCount = rangeStatuses?.filter((v) => v.is_read).length ?? 0
  const firstUnreadVerse =
    rangeStatuses?.find((v) => !v.is_read)?.verse ?? verseStart
  const totalVerses = rangeStatuses?.length ?? verseEnd - verseStart + 1
  const isDone = readCount > 0 && readCount >= totalVerses
  const inProgress = !isDone && readCount > 0
  const remainingMinutes = estimateMinutes(totalVerses - (isDone ? 0 : readCount))

  const handleContinueReading = () => {
    if (!data) return
    const resumeVerse = inProgress ? firstUnreadVerse : verseStart
    navigate(
      `/bible/${data.passage.book_number}/${data.passage.chapter}?verse=${resumeVerse}`,
    )
  }

  return (
    <section className="meditation-section">
      <article
        className="meditation-card"
        data-time={timeOfDay}
        data-season={season}
        aria-busy={!data}
      >
        {/* 계절 × 시간대 히어로 — 배경 이미지 위에 인사말 + 헤드라인.
         * 이미지는 ::before 레이어에서 하단 마스크로 카드 배경에 녹아든다 (Apple TV/Netflix식 페이드) */}
        <div
          className="meditation-hero"
          data-hero={hero.key}
          style={{ '--hero-image': `url(${hero.src})` } as React.CSSProperties}
        >
          {/* 별똥별 점화 — 다크 교회 밤 사진일 때만: 꺼진 예배당에 별똥별이 떨어져 십자가·처마·간판에 불이 들어온다 */}
          {isChurchHero && theme === 'dark' && <HeroLights season={getNaturalSeason(today)} />}
          <div className="meditation-hero-overlay" aria-hidden />
          {/* 비 앰비언트 — 비·가랑비·뇌우일 때 계절 연출 대신 빗줄기가 흐른다 */}
          {isRaining && (
            <div className="meditation-hero-ambient" aria-hidden>
              {RAIN_DROPS.map((d, i) => (
                <span
                  key={i}
                  className="meditation-rain-drop"
                  style={{
                    left: d.left,
                    '--fall-delay': d.delay,
                    '--fall-duration': d.duration,
                    '--drop-length': d.length,
                    '--fall-opacity': d.opacity,
                  } as React.CSSProperties}
                />
              ))}
            </div>
          )}
          {/* 주일 비 힌트 — 오늘은 맑아도 주일 예보가 젖어 있으면 아주 옅은
           * 가랑비 몇 가닥을 미리 흘려보낸다 (속삭임 문구와 한 세트) */}
          {showRainHint && (
            <div className="meditation-hero-ambient" aria-hidden>
              {HINT_RAIN_DROPS.map((d, i) => (
                <span
                  key={i}
                  className="meditation-rain-drop"
                  style={{
                    left: d.left,
                    '--fall-delay': d.delay,
                    '--fall-duration': d.duration,
                    '--drop-length': d.length,
                    '--fall-opacity': d.opacity,
                  } as React.CSSProperties}
                />
              ))}
            </div>
          )}
          {/* 눈 앰비언트 — 실황이 눈일 때만 ❄️가 은은히 내린다 */}
          {isSnowing && (
            <div className="meditation-hero-ambient" aria-hidden>
              {SNOW_PARTICLES.map((p, i) => (
                <span
                  key={i}
                  className="meditation-ambient-particle"
                  style={{
                    left: p.left,
                    fontSize: p.size,
                    '--fall-delay': p.delay,
                    '--fall-duration': p.duration,
                    '--fall-drift': p.drift,
                    '--fall-opacity': p.opacity,
                  } as React.CSSProperties}
                >
                  {SNOW_GLYPH}
                </span>
              ))}
            </div>
          )}
          {/* 우상단 유리 클러스터 — 날씨 칩 + 알람 버튼이 한 덩어리로 앉는다.
            * 알람이 사진 하단에 홀로 떠 있으면 덩그러니 보여, 같은 유리 재질끼리
            * 모아 한 쌍으로 읽히게 했다. */}
          <div className="meditation-hero-top">
          {/* 오늘의 교회 봉투 — 기념일에만 맨 앞 칸에. 오른쪽 정렬 클러스터라 생겨도 사라져도 아무것도 밀지 않는다 */}
          <TodayChurchEnvelope />
          {/* 동행 — 받은 초대·오늘 짝의 기도가 있을 때만. 봉투와 같은 이유로 아무것도 밀지 않는다 */}
          <CompanionHeroButton />
          {/* 실황 날씨 칩 — 유리 칩(라인 아이콘+기온). 맑으면 해/달,
           * 비·눈이면 한 단어 라벨, 강수확률 40% 이상이면 확률까지 붙는다.
           * API 실패 시엔 칩을 숨기고 인사말 끝 아이콘으로 폴백한다. */}
          {/* 로딩 동안은 빈 스켈레톤 대신 '어디 날씨인지'를 먼저 밝힌다 —
            * 날씨는 사용자 위치가 아니라 교회(부천 상동) 좌표 기준이다.
            * 칩과 같은 유리 모양이라 기온이 도착해도 히어로 우측이 흔들리지 않는다 */}
          {isWeatherLoading && !weather && (
            <span
              className="meditation-weather-chip is-place"
              role="img"
              aria-label={t('homeWeatherPlaceAria')}
            >
              <WeatherGlyph name="pin" className="meditation-weather-icon" />
              <span className="meditation-weather-place">{t('homeWeatherPlace')}</span>
            </span>
          )}
          {weather && (
            <span
              className={`meditation-weather-chip${weatherEnteredFromPlace ? ' is-arriving' : ''}`}
              data-wet={isRaining || isSnowing ? '' : undefined}
              role="img"
              aria-label={[
                `${t('homeWeatherAria')}${weatherLabel ? ` ${weatherLabel}` : ''}`,
                `${weather.temperature}°C`,
                showPop ? t('homeWeatherPopAria').replace('{n}', String(pop)) : null,
              ]
                .filter(Boolean)
                .join(', ')}
            >
              <WeatherGlyph name={weather.icon} className="meditation-weather-icon" />
              {weatherLabel && (
                <span className="meditation-weather-label">{weatherLabel}</span>
              )}
              <span className="meditation-weather-temp">{weather.temperature}°</span>
              {showPop && (
                <span className="meditation-weather-pop" aria-hidden>
                  {/* 숫자만 있으면 습도·기온으로 오독되기 쉽다 — 물방울로 강수확률임을 못박는다 */}
                  <WeatherGlyph name="drop" size={12} strokeWidth={2} />
                  {t('homeWeatherPop').replace('{n}', String(pop))}
                </span>
              )}
            </span>
          )}
            {!isChurchHero && alarmButton}
          </div>
          <div className="meditation-hero-text">
            <p className="meditation-hero-greeting">
              {/* 절기 칩 — 인사말 줄 맨 앞에 나직이. 사진 위 흰 글씨와 한 줄로
                * 읽히도록 파스텔 채움 대신 절기색을 머금은 유리 칩으로 앉힌다. */}
              <span className="meditation-season-tag is-inline" data-season={season}>
                {t(SEASON_LABEL_KEYS[season])}
              </span>
              {buildGreeting(t(GREETING_KEYS[timeOfDay]), fullName, language)}
              {/* 날씨 조회가 끝났는데도 값이 없을 때(실패)만 폴백 아이콘.
                * 재시도까지 실패한 뒤에 붙을 수 있어 살짝 페이드인시킨다 */}
              {!weather && !isWeatherLoading && (
                <span className="meditation-hero-greeting-emoji" aria-hidden>
                  <WeatherGlyph name={HERO_FALLBACK_GLYPH[timeOfDay]} size={15} />
                </span>
              )}
            </p>
            {/* 교회 전경에서는 알람 종이 헤드라인 둘째 줄 오른쪽 끝에 선다 —
              * 우상단에 두면 날씨 칩과 함께 종탑 십자가 쪽으로 붐볐다 */}
            <div className="meditation-hero-headline-row">
              <h2 className="meditation-hero-headline">
                {renderHeadline(t(HEADLINE_KEYS[timeOfDay][0]))}
                <br />
                {renderHeadline(t(HEADLINE_KEYS[timeOfDay][1]))}
              </h2>
              {isChurchHero && alarmButton}
            </div>
            {/* 주일 우산 속삭임 — 주일이 가까우면서(3일 내) 비 확률이 높을 때만.
              * 알림 박스가 아니라 풍경 속 한 줄로, 헤드라인 아래에 나직이 얹힌다.
              * 이 카드에서 날씨가 하는 일은 예보가 아니라 예배 가는 길을 챙기는 것. */}
            {/* 지금 비가 오면 창가 입구가 우산 속삭임 자리를 대신한다 — 이미 비가 오니 우산은 알고 있다 */}
            {showRainWindow && (
              <button
                type="button"
                className="meditation-hero-whisper meditation-rain-window"
                aria-label={t('homeRainWindowAria')}
                onPointerEnter={() => void preloadRoute('/prayer-rest')}
                onPointerDown={() => void preloadRoute('/prayer-rest')}
                onFocus={() => void preloadRoute('/prayer-rest')}
                onClick={() => navigate('/prayer-rest')}
              >
                <WeatherGlyph name="drop" size={14} />
                <span>{t('homeRainWindow')}</span>
                <span className="meditation-rain-window-arrow" aria-hidden>›</span>
              </button>
            )}
            {showSundayRain && !showRainWindow && (
              <p className="meditation-hero-whisper">
                <WeatherGlyph name="umbrella" size={14} />
                {t(SUNDAY_RAIN_WHISPER_KEYS[todayDoy % SUNDAY_RAIN_WHISPER_KEYS.length])}
              </p>
            )}
          </div>
        </div>

        <div className="meditation-body">
        {/* 연간 여정 — 교회력 절기 리본. 한 해를 절기 색 구간으로 펼치고
         * 지나온 길은 채워지며, 오늘 위치에 빛 마커가 놓인다. */}
        <div
          className="meditation-journey"
          aria-label={`${t('homeJourneyLabel')} ${t('homeJourneyDay').replace('{n}', String(journeyDay))}, ${t(SEASON_LABEL_KEYS[season])}`}
        >
          <div className="meditation-journey-label">
            <span className="meditation-journey-day">
              <span className="material-icons-round" aria-hidden>auto_stories</span>
              {t('homeJourneyLabel')}{' '}
              <strong>{t('homeJourneyDay').replace('{n}', String(journeyDay))}</strong>
              <span className="meditation-journey-total">
                {t('homeJourneyTotal').replace('{n}', String(journeyTotal))}
              </span>
            </span>
            <span className="meditation-journey-date">
              {language === 'en'
                ? `${MONTH_NAMES_EN[today.getMonth()]} ${today.getDate()}`
                : formatMonthDay(today)}
            </span>
          </div>
          {/* 각 구간은 탭 가능 — 모바일에서 절기 이름·기간·의미를 토스트로 알려준다 */}
          <div className="meditation-ribbon">
            {ribbonSegments.map((seg, i) => (
              <button
                key={i}
                type="button"
                className={`meditation-ribbon-seg${seg.isCurrent ? ' is-current' : ''}`}
                data-season={seg.key}
                style={{ flexGrow: seg.span }}
                title={seg.title}
                aria-label={seg.description}
                onClick={() => showToast(seg.meaning, 'info', { title: seg.title })}
              >
                <span className="meditation-ribbon-track" aria-hidden>
                  <span
                    className="meditation-ribbon-fill"
                    style={{ width: `${seg.fillPercent}%` }}
                  />
                </span>
                {/* 오늘 위치 — 오디오 플레이어와 같은 네 갈래 별이 여정 위에서 빛난다 */}
                {seg.isCurrent && (
                  <span
                    className="meditation-ribbon-star"
                    style={{ left: `${seg.fillPercent}%` }}
                    aria-hidden
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 1.5 L14 9.5 L22 12 L14 14.5 L12 22.5 L10 14.5 L2 12 L10 9.5 Z" />
                    </svg>
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {data ? (
        <div className={`meditation-content${enteredFromSkeleton ? ' is-entering' : ''}`}>
        <div className="meditation-passage">
          <span className="meditation-passage-label">{data.passage.label}</span>
          {/* 주제·소요시간은 제목의 곁말 — 크기·높이를 맞춘 한 쌍으로 묶어
            * 우측에 붙인다(따로 놓으면 크기가 달라 흐트러져 보인다) */}
          <span className="meditation-passage-meta">
            {data.passage.theme && (
              <span className="meditation-passage-theme">{data.passage.theme}</span>
            )}
            {!isDone && (
              <span className="meditation-passage-time">
                <span className="material-icons-round" aria-hidden>schedule</span>
                {inProgress
                  ? t('homePassageFromVerse')
                      .replace('{v}', String(firstUnreadVerse))
                      .replace('{m}', String(remainingMinutes))
                  : t('homePassageMinutes').replace('{m}', String(remainingMinutes))}
              </span>
            )}
          </span>
        </div>

        {/* 핵심 절 — 들판에 앉은 예수님과 어린양 장면 위에 말씀이 놓인다.
          * 그림의 주인공은 오른쪽에만 있고 왼쪽은 하늘·들판뿐이라, 왼쪽에서 박스색
          * 스크림을 덮어 그 위에 말씀을 올린다(지금 함께 읽는 카드와 같은 처방).
          * 말씀 폭을 제한해 글이 인물을 침범하지 않게 하고, 출처는 글 아래 왼쪽에 둔다. */}
        <blockquote
          className={`meditation-verse-quote${winterScene ? ' is-winter' : ''}${sceneReady ? ' is-art-ready' : ''}${verseDensity}`}
        >
          {/* 겨울 밤 장면의 모닥불을 타게 하는 레이어 — 다크에서만 보인다(CSS) */}
          {winterScene && <VerseSceneFire cover rich />}
          <div className="meditation-verse-body">
            <span className="meditation-verse-glyph" aria-hidden>
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M7.2 6.5c-2.6.9-4.2 3.1-4.2 6.1V17.5h5.5V12H5.6c.1-1.7 1-2.9 2.7-3.5zm9.3 0c-2.6.9-4.2 3.1-4.2 6.1V17.5h5.5V12h-2.9c.1-1.7 1-2.9 2.7-3.5z" />
              </svg>
            </span>
            <p className="meditation-verse-text">{data.verse.text}</p>
            <cite className="meditation-verse-reference">— {data.verse.reference}</cite>
          </div>
        </blockquote>

        <div className="meditation-question-block">
          <span className="meditation-question-label">
            <span className="material-icons-round" aria-hidden>auto_awesome</span>
            {t('homeTodaysQuestion')}
          </span>
          <p className="meditation-question-text">{data.meditation_question}</p>
          <button
            type="button"
            className="meditation-deepen-link"
            onClick={() => navigate('/bible/meditation')}
            onPointerEnter={() => void preloadRoute('/bible/meditation')}
            onPointerDown={() => void preloadRoute('/bible/meditation')}
          >
            {t('homeContinueMeditation')}
            <span className="material-icons-round" aria-hidden>arrow_forward</span>
          </button>
        </div>

        <div className="meditation-actions">
          <button
            type="button"
            className={`meditation-cta is-primary${isDone ? ' is-done' : ''}`}
            onClick={handleContinueReading}
          >
            {isDone ? (
              <>
                <span className="material-icons-round" aria-hidden>check_circle</span>
                {t('homePassageDone')}
              </>
            ) : (
              <>
                {inProgress ? t('homeContinueReading') : t('homeReadPassage')}
                <span
                  className="material-icons-round meditation-cta-arrow"
                  aria-hidden
                >
                  arrow_forward
                </span>
              </>
            )}
          </button>
          {onWriteMeditation && (
            <button
              type="button"
              className="meditation-cta"
              onClick={onWriteMeditation}
            >
              <span className="material-icons-round">edit_note</span>
              {t('homeShareMeditation')}
            </button>
          )}
        </div>
        </div>
        ) : (
          /* 본문 스켈레톤 — 실제 블록(구절 행·핵심 절·질문·CTA)과 같은 높이로
           * 자리를 예약해, 데이터 도착 시 레이아웃 시프트 없이 채워지기만 한다 */
          <div className="meditation-content" aria-hidden>
            <div className="meditation-skeleton passage" />
            <div className="meditation-skeleton quote" />
            <div className="meditation-skeleton question" />
            <div className="meditation-skeleton actions" />
          </div>
        )}
        </div>
      </article>
    </section>
  )
}

export default DailyMeditationCard
