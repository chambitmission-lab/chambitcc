// 테마별(라이트/다크) 배경 이미지 매니페스트 + 선요청 유틸 — 앱 전체의 단일 출처.
//
// 문제: 히어로·카드 삽화는 CSS background-image 로 깔리고 테마마다 다른 파일을 쓴다
// (.hero / .dark .hero). CSS 배경은 두 겹으로 늦게 발견된다 — HTML preload 스캐너가 URL 을
// 볼 수 없고(라우트 청크의 CSS 안에 있다), 매칭되는 엘리먼트가 실제로 렌더될 때까지
// 요청조차 나가지 않는다. 게다가 브라우저는 "지금 매칭되는" 한 장만 받으므로, 테마를
// 토글하는 순간 반대 테마 파일을 맨땅에서 받기 시작해 크로스페이드가 끝난 뒤에도
// 그라데이션만 남았다가 이미지가 한 박자 늦게 뜬다.
//
// 처방(세 시점):
//   1. 청크 프리로드 시점(routePreload) — 현재 테마 파일을 청크와 같이 받아 진입 즉시 보이게
//   2. 화면 진입·마운트 시점(useThemeArt / warmRouteThemeAssets) — 현재 테마를 먼저,
//      반대 테마를 첫 화면이 끝난 유휴 시간에 받아 둔다(절약 모드·2G 는 반대 테마 생략)
//   3. 토글 직전(ThemeContext) — 지금 화면의 반대 테마 파일을 높은 우선순위로 요청하고
//      아주 짧게 기다린 뒤 전환해, 크로스페이드 안에 이미지가 함께 실리게 한다
//      (PC 는 토글 버튼 hover/focus 에서 한 번 더 앞당긴다).
//
// 새 화면에 테마별 배경을 추가하면: (a) 아래에 ThemePair 를 선언하고 (b) ROUTE_ASSETS 에
// 라우트를 등록한다. 조건부로만 뜨는 카드(피드 카드 등)는 매니페스트 대신 컴포넌트에서
// useThemeArt(pair) 로 마운트 동안 등록한다 — 안 뜨는 사람에게 파일을 물리지 않기 위해.
//
// src/assets 의 파일은 번들러를 거쳐 해시 URL 이 된다(그림을 다시 구우면 URL 이 바뀌어
// 서비스 워커의 옛 캐시를 자연히 비켜 간다). public/ 파일은 URL 이 고정이라 sw.js 의
// stale-while-revalidate 가 백그라운드로 갱신한다. 어느 쪽이든 CSS 와 같은 경로여야 한다.
import { preloadBudget } from './idlePreload'
import { safeStorage } from './safeStorage'
import { getNaturalSeason, type NaturalSeason } from './naturalSeason'
import { deriveTimeOfDay } from '../hooks/useDailyMeditation'
import type { TimeOfDay } from '../types/meditation'
import alarmHeroLight from '../assets/verse-alarm/hero-light.webp'
import alarmHeroDark from '../assets/verse-alarm/hero-dark.webp'
import alarmBandLight from '../assets/verse-alarm/mobile-band-light.webp'
import alarmBandDark from '../assets/verse-alarm/mobile-band-dark.webp'
import missionHeroLight from '../assets/mission/hero-light.webp'
import missionHeroDark from '../assets/mission/hero-dark.webp'
import studioHeroLight from '../assets/studio/hero-light.webp'
import studioHeroDark from '../assets/studio/hero-dark.webp'
import classHeroLight from '../assets/classes/hero-light.webp'
import classHeroDark from '../assets/classes/hero-dark.webp'
import thanksHeroLight from '../assets/thanks/hero-light.webp'
import thanksHeroDark from '../assets/thanks/hero-dark.webp'
import intercessionHeroLight from '../assets/intercession/hero-light.webp'
import intercessionHeroDark from '../assets/intercession/hero-dark.webp'
import companionHeroLight from '../assets/companion/hero-light.webp'
import companionHeroDark from '../assets/companion/hero-dark.webp'
import prayerWeekWindowLight from '../assets/prayer-week/window-light.webp'
import prayerWeekWindowDark from '../assets/prayer-week/window-dark.webp'
import growthHeroMorningLight from '../assets/growth/hero-morning-light.webp'
import growthHeroMorningDark from '../assets/growth/hero-morning-dark.webp'
import growthHeroAfternoonLight from '../assets/growth/hero-afternoon-light.webp'
import growthHeroAfternoonDark from '../assets/growth/hero-afternoon-dark.webp'
import growthHeroEveningLight from '../assets/growth/hero-evening-light.webp'
import growthHeroEveningDark from '../assets/growth/hero-evening-dark.webp'
import { isNewsChristmasSeason } from './newsChristmas'
import greetingWinterDay from '../assets/hero/greeting-winter-day.webp'
import greetingWinterNight from '../assets/hero/greeting-winter-night.webp'
import greetingSpringDay from '../assets/hero/greeting-spring-day.webp'
import greetingSpringNight from '../assets/hero/greeting-spring-night.webp'
import greetingSummerDay from '../assets/hero/greeting-summer-day.webp'
import greetingSummerNight from '../assets/hero/greeting-summer-night.webp'
import greetingAutumnDay from '../assets/hero/greeting-autumn-day.webp'
import greetingAutumnNight from '../assets/hero/greeting-autumn-night.webp'
import churchSpringDay from '../assets/hero/church-spring-day.webp'
import churchSpringNight from '../assets/hero/church-spring-night.webp'
import churchSummerDay from '../assets/hero/church-summer-day.webp'
import churchSummerNight from '../assets/hero/church-summer-night.webp'
import churchAutumnDay from '../assets/hero/church-autumn-day.webp'
import churchAutumnNight from '../assets/hero/church-autumn-night.webp'
import churchWinterDay from '../assets/hero/church-winter-day.webp'
import churchWinterNight from '../assets/hero/church-winter-night.webp'
import atlasBgMobileLight from '../assets/atlas/bg-mobile.webp'
import atlasBgMobileDark from '../assets/atlas/bg-mobile-night.webp'
import atlasBgPcLight from '../assets/atlas/bg-pc.webp'
import atlasBgPcDark from '../assets/atlas/bg-pc-night.webp'
import questMapPcLight from '../assets/journey/map-pc-light.webp'
import questMapPcDark from '../assets/journey/map-pc-dark.webp'
import questMapMobileLight from '../assets/journey/map-mobile-light.webp'
import questMapMobileDark from '../assets/journey/map-mobile-dark.webp'
import aboutDawnPcLight from '../assets/about/dawn-light.webp'
import aboutDawnPcDark from '../assets/about/dawn-dark.webp'
import aboutDawnMobileLight from '../assets/about/dawn-light-m.webp'
import aboutDawnMobileDark from '../assets/about/dawn-dark-m.webp'
import seasonSpringLight from '../assets/greeting/season-spring-light.webp'
import seasonSpringDark from '../assets/greeting/season-spring-dark.webp'
import seasonSummerLight from '../assets/greeting/season-summer-light.webp'
import seasonSummerDark from '../assets/greeting/season-summer-dark.webp'
import seasonAutumnLight from '../assets/greeting/season-autumn-light.webp'
import seasonAutumnDark from '../assets/greeting/season-autumn-dark.webp'

export type ThemeName = 'light' | 'dark'

export interface ThemePair {
  light: string
  dark: string
  /** 화면 폭 등 조건 — false 를 돌려주면 이 쌍은 지금 쓰이지 않는 것으로 본다 */
  when?: () => boolean
  /** 현재 테마 파일을 받을 때의 우선순위 — 첫 화면 아래(스크롤해야 보이는) 그림은 'low' 로 히어로와 다투지 않게 */
  priority?: 'high' | 'low' | 'auto'
}

// ── 테마 판정 ────────────────────────────────────────────────
// index.html 의 테마 선적용 스크립트 / ThemeContext 가 붙이는 .dark 를 따른다
export const currentTheme = (): ThemeName =>
  typeof document !== 'undefined' && document.documentElement.classList.contains('dark') ? 'dark' : 'light'

export const oppositeTheme = (t: ThemeName): ThemeName => (t === 'dark' ? 'light' : 'dark')

export const pairSrc = (pair: ThemePair, theme: ThemeName): string => (theme === 'dark' ? pair.dark : pair.light)

// ── 쌍 선언 ──────────────────────────────────────────────────
/** /bible/plans 히어로 (plan-hero.css) — index.html 의 딥링크 preload 와 경로 동일 유지 */
export const PLAN_HERO: ThemePair = { light: '/images/plans/hero-light.webp', dark: '/images/plans/hero-dark.webp' }
/** /rooms 히어로 (rooms-hero.css) */
export const ROOMS_HERO: ThemePair = { light: '/images/rooms/hero-light.webp', dark: '/images/rooms/hero-dark.webp' }
/** /survey 히어로 (survey-hero.css) */
export const SURVEY_HERO: ThemePair = { light: '/images/survey/hero-light.webp', dark: '/images/survey/hero-dark.webp' }
/** /seats 히어로 (seats-hero.css) */
export const SEATS_HERO: ThemePair = { light: '/images/seats/hero-light.webp', dark: '/images/seats/hero-dark.webp' }
/** /seats/:id 정보 카드 표지 띠 (seats-hero.css) */
export const SEATS_DETAIL: ThemePair = { light: '/images/seats/detail-light.webp', dark: '/images/seats/detail-dark.webp' }
/** /garden 성경 칭호 히어로 배너 (theme.css --garden-hero-image) */
export const GARDEN_HERO: ThemePair = {
  light: '/images/garden/bible-title-hero-light.webp',
  dark: '/images/garden/bible-title-hero.webp',
}
/** /capsule 히어로 (capsule.css) */
export const CAPSULE_HERO: ThemePair = { light: '/images/capsule/hero-light.webp', dark: '/images/capsule/hero-dark.webp' }
/** 개봉 후 편지 화면의 하늘 (capsule.css) */
export const CAPSULE_LETTER: ThemePair = {
  light: '/images/capsule/letter-light.webp',
  dark: '/images/capsule/letter-dark.webp',
}
/** 봉인 대기 화면의 금고 (capsule.css --vault-art) */
export const CAPSULE_SEALED: ThemePair = {
  light: '/images/capsule/sealed-light-v2.webp',
  dark: '/images/capsule/sealed-dark-v2.webp',
}
/** /capsule/new 단계별 배달부 양 삽화 (styles/create.css) — 기존 캡슐 그림에서 잘라 낸 판.
 *  첫 단계만 매니페스트로 선요청하고, 나머지는 화면이 다음 단계 그림을 미리 데운다 */
const capsuleCreatePair = (name: string): ThemePair => ({
  light: `/images/capsule/create-${name}-light.webp`,
  dark: `/images/capsule/create-${name}-dark.webp`,
})
export const CAPSULE_CREATE_ART = {
  recipient: capsuleCreatePair('recipient'),
  date: capsuleCreatePair('date'),
  letter: capsuleCreatePair('letter'),
  extras: capsuleCreatePair('extras'),
  seal: capsuleCreatePair('seal'),
} satisfies Record<string, ThemePair>
/** /capsule/new 왼쪽 패널 바닥 들판 (styles/create.css .cw-stage::before) — lg+ 에서만 깔린다 */
export const CAPSULE_TRAIL_BG: ThemePair = {
  light: '/images/capsule/trail-bg-light.webp',
  dark: '/images/capsule/trail-bg-dark.webp',
  when: () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches,
}
/** 홈 타임캡슐 배너 (TimeCapsuleCard.css) */
export const CAPSULE_HOME_BANNER: ThemePair = {
  light: '/images/capsule/home-banner-light.webp',
  dark: '/images/capsule/home-banner-dark.webp',
}
/** 홈 "지금 함께 읽는 중" 카드 (LiveReadingCard.css) — 조건부 노출, 컴포넌트가 등록 */
export const LIVE_READING_CARD: ThemePair = {
  light: '/images/home/live-reading-light.webp',
  dark: '/images/home/live-reading-dark.webp',
}
/** 홈 오늘의 묵상 카드 — 핵심 절 박스 뒤 "예수님과 어린양이 들판에 앉은" 장면 (DailyMeditationCard.css)
 * 로그인 홈에만 뜨는 카드라 매니페스트 대신 컴포넌트가 useThemeArt 로 등록한다 */
export const VERSE_SCENE: ThemePair = {
  light: '/images/home/verse-scene-light.webp',
  dark: '/images/home/verse-scene-dark.webp',
}
/** 같은 카드의 겨울(12~2월) 판 — 눈 덮인 언덕을 바라보는 예수님과 어린양(다크는 해 진 뒤의 설원).
 * 2026-12-12 처음부터 3:1 가로로 그린 원본(2172×724)으로 교체 — 그 전 판은 정사각 원본의 왼쪽을
 * 늘려 채워 넓은 박스에서 뭉개져 보였다. 굽기: cwebp -q 76 -m 6 -resize 1600 0 (늘림·크롭 없음).
 * 다크는 옛 그림의 모닥불을 어린양 왼쪽 눈밭에 옮겨 심은 판(1600×533 기준 불 밑동 1105,440) —
 * 타는 불 레이어(VerseSceneFire) 위치는 meditation-content.css .mvf-scene 의 translate 가 맞춘다. */
export const VERSE_SCENE_WINTER: ThemePair = {
  light: '/images/home/verse-scene-winter-light.webp',
  dark: '/images/home/verse-scene-winter-dark.webp',
}
/** 같은 카드의 봄·여름·가을 판(2026-12-12) — 겨울 판과 같은 3:1 가로 원본(2172×724)을 같은 방식으로
 * 구웠다(cwebp -q 76 -m 6 -resize 1600 0). 라이트는 낮 언덕, 다크는 해 질 녘 언덕.
 * 옛 한 장짜리 VERSE_SCENE 은 /growth 돌아보기·OG 이미지가 아직 쓰므로 파일은 남겨 둔다. */
export const VERSE_SCENES: Record<NaturalSeason, ThemePair> = {
  spring: {
    light: '/images/home/verse-scene-spring-light.webp',
    dark: '/images/home/verse-scene-spring-dark.webp',
  },
  summer: {
    light: '/images/home/verse-scene-summer-light.webp',
    dark: '/images/home/verse-scene-summer-dark.webp',
  },
  autumn: {
    light: '/images/home/verse-scene-autumn-light.webp',
    dark: '/images/home/verse-scene-autumn-dark.webp',
  },
  winter: VERSE_SCENE_WINTER,
}
/** 계절 장면의 작은 판(폭 1200, scripts/gen-verse-scene-variants.py)을 받는 화면 — 2026-12-14.
 * 칸이 좁아 그려지는 폭은 칸 높이(172~260px) × 3 × 화면 배율이다. 배율 3 휴대폰은 1600px 원본이 꼭 맞고,
 * 배율이 낮은 화면(PC 모니터 1~1.5배 · 2배 휴대폰)은 1200px 로 충분하다(파일 약 40% 작음).
 * 칸이 가로로 넓어지는 600~1023px(폴드 펼침·태블릿)은 원본 그대로.
 * ★ meditation-content.css 끝의 같은 @media 와 짝 — 한쪽만 고치면 받아 둔 파일과 깔리는 파일이 어긋난다. */
export const VERSE_SCENE_SMALL_MEDIA =
  '(max-width: 599px) and (max-resolution: 2dppx), (min-width: 1024px) and (max-resolution: 1.5dppx)'
const smallScene = (pair: ThemePair): ThemePair => ({
  light: pair.light.replace('.webp', '-m.webp'),
  dark: pair.dark.replace('.webp', '-m.webp'),
})
const VERSE_SCENES_SMALL: Record<NaturalSeason, ThemePair> = {
  spring: smallScene(VERSE_SCENES.spring),
  summer: smallScene(VERSE_SCENES.summer),
  autumn: smallScene(VERSE_SCENES.autumn),
  winter: smallScene(VERSE_SCENES.winter),
}
/** 이 화면에 실제로 깔리는 계절 장면 쌍 — 같은 화면이면 늘 같은 객체를 돌려준다(useThemeArt 의존성) */
export const verseScenePair = (season: NaturalSeason): ThemePair =>
  typeof window !== 'undefined' && window.matchMedia?.(VERSE_SCENE_SMALL_MEDIA).matches
    ? VERSE_SCENES_SMALL[season]
    : VERSE_SCENES[season]
/** PC 좌측 레일 하단 삽화 (DesktopNavRail.tsx 인라인 스타일) — 언덕 위 작은 예배당.
 * 배경이 레일 색(--desktop-chrome)과 같은 평면이라, 그 토큰이 바뀌면 에셋도 다시 구워야 한다.
 * 모든 페이지에 뜨지만 xl(1280px+) 레일에서만 쓰므로, 매니페스트(ROUTE_ASSETS)가 아니라
 * 레일이 useThemeArt 로 조건부 등록한다 — 좁은 화면 사용자에게는 파일을 물리지 않는다. */
export const RAIL_BOTTOM: ThemePair = {
  // 2026-11-17 앞 언덕에 우체통(= 나누기 버튼)을 그려 넣은 판. 예배당·능선은 원본 구도에 정렬해
  // 날씨 연출 좌표(railWeatherScene.ts)를 그대로 쓴다. 새 파일명은 SW 캐시 때문(같은 이름 덮어쓰기 금지)
  light: '/images/rail/bottom-mailbox-light.webp',
  dark: '/images/rail/bottom-mailbox-dark.webp',
}
/** 홈 PC 우측 레일 '이번주 기도' 카드 머리 — 창가 삽화 (rail/PrayerStatsWidget.tsx) */
export const PRAYER_WEEK_WINDOW: ThemePair = { light: prayerWeekWindowLight, dark: prayerWeekWindowDark }
/** 공동 기도제목(/prayer-topics) '시네마 포스터' — 자연 계절의 교회 전경 세로 사진(라이트=낮, 다크=밤).
 *  홈 묵상 카드 히어로(DailyMeditationCard CHURCH_HERO)와 같은 파일이라 홈에서 왔으면 이미 받아져 있다.
 *  한 장이 선명한 포스터와 흐린 배경을 겸한다(weeklyTopics/CinemaPoster). 지난 주 썸네일은 그 주의 계절 낮 사진. */
export const CHURCH_SEASON_PHOTO: Record<NaturalSeason, ThemePair> = {
  spring: { light: churchSpringDay, dark: churchSpringNight },
  summer: { light: churchSummerDay, dark: churchSummerNight },
  autumn: { light: churchAutumnDay, dark: churchAutumnNight },
  winter: { light: churchWinterDay, dark: churchWinterNight },
}
/** 지금 계절의 포스터 쌍 — 네 장을 다 받지 않게 getter 로 지금 것만 노출(GREETING_HERO 와 같은 방식) */
export const WEEKLY_PRAYER_POSTER: ThemePair = {
  get light() {
    return CHURCH_SEASON_PHOTO[getNaturalSeason(new Date())].light
  },
  get dark() {
    return CHURCH_SEASON_PHOTO[getNaturalSeason(new Date())].dark
  },
}
/** 홈 공지 배너 마스코트 (HomeNotice.tsx 인라인 스타일) */
export const NOTICE_BANNER: ThemePair = { light: '/images/notice/banner-light.webp', dark: '/images/notice/banner-dark.webp' }
/** /bible 성경 읽기 현황 카드 배경 — 예수님·어린양 치비 삽화 (book-selector/summary.css .reading-hero)
 *  낮(4~17시)은 "함께 걷는 길", 저녁·밤은 "함께 읽기". .reading-summary[data-scene] 와 같은 판정 */
export type ReadingScene = 'day' | 'evening'
export const readingSceneFor = (hour: number): ReadingScene =>
  deriveTimeOfDay(hour) === 'evening' ? 'evening' : 'day'
export const READING_HERO_BY_SCENE: Record<ReadingScene, ThemePair> = {
  day: { light: '/images/bible/reading-walk-light.webp', dark: '/images/bible/reading-walk-dark.webp' },
  evening: { light: '/images/bible/reading-scene-light.webp', dark: '/images/bible/reading-scene-dark.webp' },
}
/** 지금 시간대의 쌍만 노출(GROWTH_HERO 와 같은 getter 방식) — 두 장면을 다 받지 않는다 */
export const READING_HERO: ThemePair = {
  get light() {
    return READING_HERO_BY_SCENE[readingSceneFor(new Date().getHours())].light
  },
  get dark() {
    return READING_HERO_BY_SCENE[readingSceneFor(new Date().getHours())].dark
  },
}
/** /bible 이어읽기 카드 (dashboard.css .dash-card--resume) */
export const RESUME_CARD: ThemePair = { light: '/images/bible/resume-light.webp', dark: '/images/bible/resume-dark.webp' }
/** 오디오 플레이어 능선 띠 (audio-player.css) — 플레이어가 열릴 때만, 컴포넌트가 등록 */
export const AUDIO_RIDGE: ThemePair = {
  light: '/images/bible/audio-ridge-light.webp',
  dark: '/images/bible/audio-ridge-dark.webp',
}
/** 열두 지파 진영 배치도의 회막 (theme.css --tabernacle-image) — 지파 보기에서만, 컴포넌트가 등록 */
export const TABERNACLE_ART: ThemePair = {
  light: '/images/genealogy/tabernacle-day-v1.webp',
  dark: '/images/genealogy/tabernacle-night-v1.webp',
}
/** /bible/photo-verse 인트로 (PhotoVerse.css) */
export const PHOTO_VERSE_INTRO: ThemePair = {
  light: '/images/photo-verse/intro-light.webp',
  dark: '/images/photo-verse/intro-dark.webp',
}
/** /groups/:id 히어로 (groupDetail.css) */
export const GROUP_DETAIL_HERO: ThemePair = { light: '/images/groups/hero-light.webp', dark: '/images/groups/hero-dark.webp' }
/** /culture 히어로 (culture-hero.css) */
export const CULTURE_HERO: ThemePair = { light: '/images/culture/hero-light.webp', dark: '/images/culture/hero-dark.webp' }
/** /news 탭별 히어로 (news-hero.css) — 활성 탭은 News 가 등록, 매니페스트엔 기본 탭만.
 *  성탄 기간(대림절 ~ 12/31)엔 소식 카드가 눈 덮인 참빛교회(인사말 겨울 그림)라 그 쌍을 미리 받는다 */
const NEWS_HERO_PLAIN: ThemePair = { light: '/images/news/church-news-light.webp', dark: '/images/news/church-news-dark.webp' }
const NEWS_HERO_XMAS: ThemePair = { light: greetingWinterDay, dark: greetingWinterNight }
export const NEWS_HERO: Record<'news' | 'new-family' | 'event-album', ThemePair> = {
  news: isNewsChristmasSeason() ? NEWS_HERO_XMAS : NEWS_HERO_PLAIN,
  'new-family': { light: '/images/news/new-family-light.webp', dark: '/images/news/new-family-dark.webp' },
  'event-album': { light: '/images/news/event-album-light.webp', dark: '/images/news/event-album-dark.webp' },
}
/** /news 헌금 탭 히어로 (offering.css) */
export const OFFERING_HERO: ThemePair = { light: '/images/offering/hero-light.webp', dark: '/images/offering/hero-dark.webp' }
/** /mission 히어로 좌우 삽화 (Mission.css) — 한 장이 PC 배경 · 모바일 바닥 띠를 겸한다 */

export const MISSION_HERO: ThemePair = { light: missionHeroLight, dark: missionHeroDark }
/** /pastor/studio 설교 준비실 히어로 — 목양실 책상의 양 목사님(오른쪽 40%), 왼쪽은 글자 자리 */
export const STUDIO_HERO: ThemePair = { light: studioHeroLight, dark: studioHeroDark }
/** /classes 히어로 + /classes/:id 반 표지 (class-hero.css) — 게시판 앞에 모인 우리 반 */
export const CLASS_HERO: ThemePair = { light: classHeroLight, dark: classHeroDark }
/** /thanks 오늘의 말씀 히어로 (Thanks.css) — 감사 항아리에 쪽지를 넣는 양 */
export const THANKS_HERO: ThemePair = { light: thanksHeroLight, dark: thanksHeroDark }
/** /intercession 등불 히어로 — 창턱 장면. 짝이 정해진 주기에만 떠서 매니페스트 대신 useThemeArt 로 등록 */
export const INTERCESSION_HERO: ThemePair = { light: intercessionHeroLight, dark: intercessionHeroDark }
/** /companion 동행 히어로 (companion.css .cp-hero-art) — 주일 아침 골목을 같이 뛰는 두 양. lg 는 카드 오른쪽, 모바일은 글·버튼 사이 띠 */
export const COMPANION_HERO: ThemePair = { light: companionHeroLight, dark: companionHeroDark }
/** /growth 신앙 여정 히어로 (GrowthHero.css) — 같은 능선의 시간대 3장 × 테마 2장.
 *  홈 묵상 카드와 같은 시간대 판정(deriveTimeOfDay)을 쓰고, CSS 는 시간대 클래스로 고른다. */
export const GROWTH_HERO_BY_TIME: Record<TimeOfDay, ThemePair> = {
  morning: { light: growthHeroMorningLight, dark: growthHeroMorningDark },
  afternoon: { light: growthHeroAfternoonLight, dark: growthHeroAfternoonDark },
  evening: { light: growthHeroEveningLight, dark: growthHeroEveningDark },
}
/** 지금 시간대의 쌍 — 세 장을 다 받지 않게 getter 로 지금 것만 노출한다(/greeting 과 같은 방식) */
export const GROWTH_HERO: ThemePair = {
  get light() {
    return GROWTH_HERO_BY_TIME[deriveTimeOfDay(new Date().getHours())].light
  },
  get dark() {
    return GROWTH_HERO_BY_TIME[deriveTimeOfDay(new Date().getHours())].dark
  },
}
/* 선거 발표 화면(프로젝터)의 좌우 삽화(ELECTION_STAGE_LEFT/RIGHT)는 2026-09 에 걷어냈다 —
   발표 화면 바탕은 맑은 캔버스 하나뿐이다(ElectionStage.css 머리말). 되살리지 말 것. */

/** /visit 히어로 사진 — Visit.tsx 가 인라인 style 로 고른다(라이트=낮, 다크=밤) */
export const VISIT_HERO: ThemePair = { light: '/images/visit/church-day.webp', dark: '/images/visit/church-night.webp' }

/** /visit 히어로 전면 풍경(2026-11-14) — 교회 앞 전경을 무대 전체에 까는 가로 사진, 자연 계절 × 테마 8장.
 *  PC 는 사진 거의 전체, 모바일(7:5 카드)은 같은 사진의 오른쪽 절반(교회 + 왼쪽 위 하늘)을 잘라 쓴다.
 *  위 VISIT_HERO(건물 컷아웃)는 더 이상 화면에 안 보이지만 원복용으로 남겨 두었다.
 *  - goal: 1층 출입문 앞 바닥의 무대 %(무대 13:5 에 cover·오른쪽 아래로 깔았을 때) — 발자국 길의 도착점.
 *    사진마다 건물 크기·자리가 달라 장마다 잰 값이다. 사진을 바꾸면 다시 잴 것.
 *  - ink: 글자 색. 'white' = 진한 하늘 위 흰 글씨+그림자, 'navy' = 옅은 하늘(봄·겨울 낮) 위 원래 남색 글씨.
 *  - inkMobile: 모바일 크롭에서 글자 뒤 하늘이 PC 와 다를 때만(봄 낮: PC 왼쪽은 흰 구름, 모바일은 파란 하늘). */
/** goal = PC 무대(13:5, 사진 cover·오른쪽 아래) 기준 출입문 %. aspect = 사진 가로/세로 — 모바일 무대(7:5, 86% 정렬)로
 *  출입문 자리를 옮겨 계산할 때 쓴다(HeroWalk 별똥별) */
export type VisitScene = { src: string; goal: readonly [number, number]; aspect: number; ink: 'white' | 'navy'; inkMobile?: 'white' | 'navy' }
const VISIT_SCENES: Record<NaturalSeason, { light: VisitScene; dark: VisitScene }> = {
  spring: {
    light: { src: '/images/visit/scene-spring-day.webp', goal: [71.6, 90], aspect: 2048 / 768, ink: 'navy', inkMobile: 'white' },
    dark: { src: '/images/visit/scene-spring-night.webp', goal: [73.6, 90.5], aspect: 2048 / 768, ink: 'white' },
  },
  summer: {
    light: { src: '/images/visit/scene-summer-day.webp', goal: [68.6, 97.5], aspect: 2172 / 724, ink: 'white' },
    dark: { src: '/images/visit/scene-summer-night.webp', goal: [71.2, 97], aspect: 2172 / 724, ink: 'white' },
  },
  autumn: {
    light: { src: '/images/visit/scene-autumn-day.webp', goal: [66.5, 96.5], aspect: 2172 / 724, ink: 'white' },
    dark: { src: '/images/visit/scene-autumn-night.webp', goal: [68.5, 96.5], aspect: 2172 / 724, ink: 'white' },
  },
  winter: {
    light: { src: '/images/visit/scene-winter-day.webp', goal: [68.2, 87.5], aspect: 2048 / 768, ink: 'navy' },
    dark: { src: '/images/visit/scene-winter-night.webp', goal: [69.7, 90], aspect: 2048 / 768, ink: 'white' },
  },
}
export const visitSceneFor = (
  theme: 'light' | 'dark',
  date: Date = new Date(),
): (VisitScene & { season: NaturalSeason }) | undefined => {
  const season = getNaturalSeason(date)
  const scene = VISIT_SCENES[season]?.[theme]
  return scene && { ...scene, season }
}
/** 이번 계절의 풍경 한 쌍 — 경로 선요청·반대 테마 예열용(실제로 화면에 깔리는 사진) */
export const VISIT_SCENE_PAIR: ThemePair = (() => {
  const s = VISIT_SCENES[getNaturalSeason(new Date())]
  return { light: s.light.src, dark: s.dark.src }
})()

/** 지도 판이 좌우로 갈라지는 폭인가 — Atlas.css 의 @media (min-width: 1024px) 와 짝 */
const atlasWide = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
/** /bible/atlas 배경 — 모바일은 세로로 긴 그림(Atlas.css .atl-page) */
export const ATLAS_BG_MOBILE: ThemePair = {
  light: atlasBgMobileLight,
  dark: atlasBgMobileDark,
  when: () => !atlasWide(),
}
/** /bible/atlas 배경 — PC 는 하늘을 덧댄 가로 그림(같은 곳의 min-width:1024px 규칙) */
export const ATLAS_BG_PC: ThemePair = {
  light: atlasBgPcLight,
  dark: atlasBgPcDark,
  when: atlasWide,
}

/** 바이블 퀘스트 발자취 여행의 성지 조감 지도 — quest.css .qj 의 @media (min-width: 768px) 와 짝 */
const questWide = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches
export const QUEST_MAP_PC: ThemePair = { light: questMapPcLight, dark: questMapPcDark, when: questWide }
export const QUEST_MAP_MOBILE: ThemePair = {
  light: questMapMobileLight,
  dark: questMapMobileDark,
  when: () => !questWide(),
}

/** /about 첫 화면 하늘 카드(dawn.css .ab-dawn-art) — 땅 없는 하늘 사진(빛은 왼쪽 아래), 세로쓰기 말씀 족자의 바탕.
 *  PC 는 가로 그림, 모바일은 세로 그림(카드가 약 1:2). dawn.css 의 @media (min-width: 1024px) 와 짝 */
const aboutWide = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
export const ABOUT_DAWN_PC: ThemePair = { light: aboutDawnPcLight, dark: aboutDawnPcDark, when: aboutWide }
export const ABOUT_DAWN_MOBILE: ThemePair = {
  light: aboutDawnMobileLight,
  dark: aboutDawnMobileDark,
  when: () => !aboutWide(),
}

/** 장면 한 장을 통째로 까는 폭인가 — VerseAlarmPage.css 의 @media (min-width: 1440px) 와 짝 */
const alarmWideScene = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(min-width: 1440px)').matches
/** /bible/alarm 다이얼 카드 배경 — ≥1440px 원본 장면 */
export const ALARM_HERO: ThemePair = { light: alarmHeroLight, dark: alarmHeroDark, when: alarmWideScene }
/** /bible/alarm 다이얼 카드 배경 — 그 아래 폭의 모바일 띠 */
export const ALARM_BAND: ThemePair = { light: alarmBandLight, dark: alarmBandDark, when: () => !alarmWideScene() }
/** 지금 폭에서 쓰는 알람 카드 배경 */
export const alarmArtPair = (): ThemePair => (alarmWideScene() ? ALARM_HERO : ALARM_BAND)

/** /greeting 라이트 히어로 — 참빛교회 사계절 삽화(낮). Greeting.tsx 가 인라인 변수로 넘긴다 */
export const GREETING_HERO_DAY_BY_SEASON: Record<NaturalSeason, string> = {
  spring: greetingSpringDay,
  summer: greetingSummerDay,
  autumn: greetingAutumnDay,
  winter: greetingWinterDay,
}
/** /greeting 다크 히어로 — 같은 구도의 사계절 삽화(밤). Greeting.tsx 가 인라인 변수로 넘긴다 */
export const GREETING_HERO_NIGHT_BY_SEASON: Record<NaturalSeason, string> = {
  spring: greetingSpringNight,
  summer: greetingSummerNight,
  autumn: greetingAutumnNight,
  winter: greetingWinterNight,
}
/** /greeting 히어로 — 지금 계절의 낮·밤 한 쌍(테마 토글 선요청용) */
export const GREETING_HERO: ThemePair = {
  get light() {
    return GREETING_HERO_DAY_BY_SEASON[getNaturalSeason(new Date())]
  },
  get dark() {
    return GREETING_HERO_NIGHT_BY_SEASON[getNaturalSeason(new Date())]
  },
}
/** /greeting 담임목사 소개 "철을 따라" 계절 카드 배경 (profile.css / night.css 의 --gr-s-art 와 같은 파일).
 *  CSS ::before 배경이라 담임목사 응답 → 카드 렌더 뒤에야 발견되던 것을 청크와 함께 받아 둔다.
 *  편지 아래에 있는 그림이라 히어로·인물 사진보다 낮은 우선순위. */
export const GREETING_SEASONS: ThemePair[] = [
  { light: seasonSpringLight, dark: seasonSpringDark, priority: 'low' },
  { light: seasonSummerLight, dark: seasonSummerDark, priority: 'low' },
  { light: seasonAutumnLight, dark: seasonAutumnDark, priority: 'low' },
]

/** /bible/situation 감정 타일 그림(-sm, SituationBible.css .sb-mood__art) — 타일은 카테고리 API 가
 *  돌아온 뒤에야 렌더돼 그림 요청이 API 뒤로 밀렸다. 청크·API 와 나란히 받는다.
 *  moodArt.ts 와 같은 파일이라 URL(해시)이 같다. 몰입 화면 원본은 타일 hover/누름에서 데운다. */
const SITUATION_TILE_FILES = import.meta.glob<string>('../assets/situation-moods/*-sm.webp', {
  eager: true,
  import: 'default',
})
export const SITUATION_MOOD_TILES: ThemePair[] = Object.keys(SITUATION_TILE_FILES)
  .filter((path) => path.endsWith('-light-sm.webp'))
  .map((path) => ({
    light: SITUATION_TILE_FILES[path],
    dark: SITUATION_TILE_FILES[path.replace('-light-sm.webp', '-dark-sm.webp')],
  }))
  .filter((pair) => !!pair.dark)

// ── 라우트 매니페스트 ─────────────────────────────────────────
// 경로는 HashRouter 의 '#' 뒤 pathname(쿼리 제외). 첫 화면에 "항상" 뜨는 배경만 적는다.
interface RouteAssets {
  match: RegExp
  pairs: ThemePair[]
}

// 홈('/')은 적지 않는다 — 비로그인 랜딩엔 카드가 없고, 로그인 홈의 배너·카드는 조건부라
// 각 컴포넌트(TimeCapsuleCard·HomeNotice·LiveReadingCard)가 뜰 때 useThemeArt 로 등록한다.
const ROUTE_ASSETS: RouteAssets[] = [
  { match: /^\/about$/, pairs: [ABOUT_DAWN_PC, ABOUT_DAWN_MOBILE] },
  { match: /^\/greeting$/, pairs: [GREETING_HERO, ...GREETING_SEASONS] },
  { match: /^\/prayer-topics$/, pairs: [WEEKLY_PRAYER_POSTER] },
  { match: /^\/visit$/, pairs: [VISIT_SCENE_PAIR] },
  // /worship 히어로 = /visit 과 같은 계절 교회 사진(2026-11 개편)
  { match: /^\/worship$/, pairs: [VISIT_SCENE_PAIR] },
  { match: /^\/mission$/, pairs: [MISSION_HERO] },
  { match: /^\/pastor\/studio$/, pairs: [STUDIO_HERO] },
  { match: /^\/culture$/, pairs: [CULTURE_HERO] },
  { match: /^\/news$/, pairs: [NEWS_HERO.news] },
  { match: /^\/survey$/, pairs: [SURVEY_HERO] },
  { match: /^\/seats$/, pairs: [SEATS_HERO] },
  { match: /^\/seats\/[^/]+$/, pairs: [SEATS_DETAIL] },
  { match: /^\/garden$/, pairs: [GARDEN_HERO] },
  { match: /^\/rooms$/, pairs: [ROOMS_HERO] },
  { match: /^\/classes(\/\d+)?$/, pairs: [CLASS_HERO] },
  { match: /^\/thanks$/, pairs: [THANKS_HERO] },
  { match: /^\/growth$/, pairs: [GROWTH_HERO] },
  { match: /^\/capsule$/, pairs: [CAPSULE_HERO] },
  { match: /^\/companion$/, pairs: [COMPANION_HERO] },
  { match: /^\/capsule\/new$/, pairs: [CAPSULE_CREATE_ART.recipient, CAPSULE_TRAIL_BG] },
  // 편지 화면의 아침 하늘 — 상세 데이터가 온 뒤에야 받으면 첫 진입에서 그라데이션이 먼저 깔렸다 삽화로 "툭" 바뀐다.
  // 목록의 행(링크)이 보이는 순간 청크와 함께 데워 둔다 (봉인 중인 캡슐은 안 쓰지만 50KB 라 감수).
  // CAPSULE_HERO 는 도착 화면(open/ArrivalTrail) 양 무대 — 캡슐함에서 왔으면 이미 데워져 있다
  { match: /^\/capsule\/\d+$/, pairs: [CAPSULE_LETTER, CAPSULE_HERO] },
  { match: /^\/groups\/(?!join\/)[^/]+$/, pairs: [GROUP_DETAIL_HERO] },
  { match: /^\/bible$/, pairs: [READING_HERO, RESUME_CARD] },
  { match: /^\/bible\/plans$/, pairs: [PLAN_HERO] },
  { match: /^\/bible\/photo-verse$/, pairs: [PHOTO_VERSE_INTRO] },
  { match: /^\/bible\/alarm$/, pairs: [ALARM_HERO, ALARM_BAND] },
  { match: /^\/bible\/atlas$/, pairs: [ATLAS_BG_MOBILE, ATLAS_BG_PC] },
  { match: /^\/bluemarble$/, pairs: [QUEST_MAP_PC, QUEST_MAP_MOBILE] },
  { match: /^\/bible\/situation$/, pairs: SITUATION_MOOD_TILES },
]

const cleanPath = (path: string): string => path.split(/[?#]/)[0].replace(/\/+$/, '') || '/'

/** HashRouter 기준 현재 경로 — React 밖(컨텍스트·유틸)에서 라우트를 알아야 할 때 */
export const currentRoutePath = (): string =>
  typeof window === 'undefined' ? '/' : cleanPath(window.location.hash.replace(/^#/, '') || '/')

/** 매니페스트에서 이 경로의 첫 화면 배경 쌍(조건 미충족 제외) */
export const manifestPairsFor = (path: string): ThemePair[] => {
  const clean = cleanPath(path)
  return ROUTE_ASSETS.filter((r) => r.match.test(clean))
    .flatMap((r) => r.pairs)
    .filter((p) => !p.when || p.when())
}

// ── 화면에 실제로 떠 있는 쌍(컴포넌트 등록) ──────────────────
// 조건부 카드·탭·플레이어처럼 매니페스트로 미리 알 수 없는 배경은 마운트 동안 등록한다.
// 토글 직전 선요청은 "매니페스트 ∪ 등록" 을 본다.
const registered = new Map<ThemePair, number>()

export const registerThemePair = (pair: ThemePair): (() => void) => {
  registered.set(pair, (registered.get(pair) ?? 0) + 1)
  return () => {
    const n = (registered.get(pair) ?? 1) - 1
    if (n <= 0) registered.delete(pair)
    else registered.set(pair, n)
  }
}

/** 지금 화면의 테마 배경 전부 — 매니페스트(현재 경로) ∪ 등록된 쌍 */
export const activePairs = (path = currentRoutePath()): ThemePair[] => {
  const set = new Set<ThemePair>(manifestPairsFor(path))
  registered.forEach((_, pair) => {
    if (!pair.when || pair.when()) set.add(pair)
  })
  return [...set]
}

// ── 이미지 선요청 ────────────────────────────────────────────
type Priority = 'high' | 'low' | 'auto'

const inflight = new Map<string, Promise<void>>()
const settled = new Set<string>()

// 지난 실행에서 받아 둔 파일 — settled 는 새로고침·앱 재실행마다 비어서, 브라우저 캐시에 있는
// 파일도 "마운트 → 요청 → 도착 → 0.4초 페이드" 를 한 번 더 거쳤다. 성공한 URL 을 기억해 두고
// 첫 렌더부터 ready 로 본다. 캐시가 실제로 비었더라도 페이드만 빠질 뿐 배경은 도착하는 대로 뜬다.
const SEEN_KEY = 'theme-art-seen'
const SEEN_MAX = 80
const seen: string[] = (() => {
  const raw = safeStorage.getJson(SEEN_KEY)
  return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : []
})()
const seenSet = new Set(seen)

const rememberSeen = (src: string): void => {
  if (seenSet.has(src)) return
  seenSet.add(src)
  seen.push(src)
  if (seen.length > SEEN_MAX) seenSet.delete(seen.shift() as string)
  safeStorage.setJson(SEEN_KEY, seen)
}

/** 이 파일이 이미 도착했는지(이번 실행 성공·실패 불문, 또는 지난 실행에서 받음) — 첫 렌더에서 페이드를 건너뛰는 데 쓴다 */
export const isImageWarm = (src: string): boolean => settled.has(src) || seenSet.has(src)

/**
 * 파일 한 장을 브라우저 캐시(+ 서비스 워커 캐시)에 넣어 둔다. 같은 URL 은 한 번만 요청한다.
 * 실패(오프라인 등)해도 resolve 한다 — 히어로를 영영 감춰 두는 쪽이 더 나쁘다.
 */
export const warmImage = (src: string, priority: Priority = 'auto'): Promise<void> => {
  const cached = inflight.get(src)
  if (cached) return cached
  if (typeof window === 'undefined') return Promise.resolve()

  const promise = new Promise<void>((resolve) => {
    const img = new Image()
    img.decoding = 'async'
    // fetchPriority 는 Chrome 101+/Safari 17.2+ — 없는 브라우저는 기본 우선순위로 받는다
    if ('fetchPriority' in img) (img as HTMLImageElement & { fetchPriority: Priority }).fetchPriority = priority
    const done = () => {
      settled.add(src)
      resolve()
    }
    img.onload = () => {
      rememberSeen(src)
      done()
    }
    img.onerror = done
    img.src = src
  })
  inflight.set(src, promise)
  return promise
}

const whenIdle = (fn: () => void): void => {
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(fn, { timeout: 4000 })
  } else {
    window.setTimeout(fn, 1200)
  }
}

/** 현재 테마 파일이 이미 도착했는가 */
export const isPairWarm = (pair: ThemePair): boolean => isImageWarm(pairSrc(pair, currentTheme()))

/**
 * 현재 테마 파일을 받고, 끝나면 유휴 시간에 반대 테마까지 받아 둔다(토글 지연 제거).
 * 반대 테마는 첫 화면 리소스와 대역폭을 다투지 않게 현재 테마가 끝난 뒤에, 절약 모드·2G 에선 생략.
 * 반환 promise 는 현재 테마 도착 시점.
 */
export const warmPair = (pair: ThemePair): Promise<void> => {
  const theme = currentTheme()
  const promise = warmImage(pairSrc(pair, theme), pair.priority)
  if (preloadBudget() !== 'none') {
    void promise.then(() => whenIdle(() => void warmImage(pairSrc(pair, oppositeTheme(theme)), 'low')))
  }
  return promise
}

/** 경로의 첫 화면 배경을 데운다 — 청크 프리로드(routePreload)·라우트 진입에서 호출 */
export const warmRouteThemeAssets = (path: string): Promise<void> =>
  Promise.all(manifestPairsFor(path).map(warmPair)).then(() => undefined)

/** 지금 화면의 반대 테마 파일이 전부 도착해 있는가(동기) — 토글이 기다릴 필요가 있는지 판단 */
export const isOppositeThemeWarm = (path = currentRoutePath()): boolean => {
  const other = oppositeTheme(currentTheme())
  // 지난 실행 기록(seen)은 보지 않는다 — 토글은 이번 실행에서 실제로 받아 둔 파일만 믿고, 아니면 잠깐 기다린다
  return activePairs(path).every((pair) => settled.has(pairSrc(pair, other)))
}

/** 토글 버튼 hover/focus 에서 호출 — 누르기 전에 반대 테마 배경을 낮은 우선순위로 데운다(PC) */
export const prewarmThemeToggle = (): void => {
  void warmOppositeTheme('low')
}

/**
 * 지금 화면의 반대 테마 파일을 미리 받아 둔다 — 토글 버튼 hover/focus(PC)와 토글 직전에 호출.
 * 토글 직전엔 'high' 로 불러 크로스페이드 안에 이미지가 실리게 한다.
 */
export const warmOppositeTheme = (priority: Priority = 'low', path = currentRoutePath()): Promise<void> => {
  const other = oppositeTheme(currentTheme())
  return Promise.all(activePairs(path).map((pair) => warmImage(pairSrc(pair, other), priority))).then(
    () => undefined,
  )
}
