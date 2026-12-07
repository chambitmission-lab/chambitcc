// 오늘의 참빛교회 — 감성 배경 첫 칸. 그린 장면 대신 계절 예배당 사진(사계절 × 낮·밤 8장)을 깐다.
// 사진은 홈·기도제목 포스터와 같은 파일(CHURCH_SEASON_PHOTO)이라 새로 받는 그림이 없다.
// 기본은 여는 순간의 계절·낮밤, 고른 뒤에는 장면 줄에서 다른 철로 바꿀 수 있다.

import { getNaturalSeason } from '../../../../utils/naturalSeason'
import type { NaturalSeason } from '../../../../utils/naturalSeason'
import { CHURCH_SEASON_PHOTO } from '../../../../utils/themeAssets'
import type { CardRatioId } from './cardStyle'

export const CHURCH_PHOTO_BG_ID = 'church'

export type ChurchTime = 'day' | 'night'
export interface ChurchScene {
  season: NaturalSeason
  time: ChurchTime
}

const SEASON_ORDER: NaturalSeason[] = ['spring', 'summer', 'autumn', 'winter']
const SEASON_NAME: Record<NaturalSeason, { ko: string; en: string }> = {
  spring: { ko: '봄', en: 'Spring' },
  summer: { ko: '여름', en: 'Summer' },
  autumn: { ko: '가을', en: 'Autumn' },
  winter: { ko: '겨울', en: 'Winter' },
}

/** 고를 수 있는 여덟 장면 — 봄 낮·봄 밤·여름 낮 … */
export const CHURCH_SCENES: ChurchScene[] = SEASON_ORDER.flatMap((season) => [
  { season, time: 'day' as const },
  { season, time: 'night' as const },
])

/** 해가 떠 있는 동안은 낮 사진 — 예배당 불이 켜지는 저녁부터는 밤 사진 */
export const todayChurchScene = (now: Date = new Date()): ChurchScene => {
  const hour = now.getHours()
  return { season: getNaturalSeason(now), time: hour >= 7 && hour < 18 ? 'day' : 'night' }
}

export const churchSceneKey = (s: ChurchScene) => `${s.season}-${s.time}`

export const churchSceneSrc = (s: ChurchScene): string =>
  s.time === 'night' ? CHURCH_SEASON_PHOTO[s.season].dark : CHURCH_SEASON_PHOTO[s.season].light

export const churchSceneName = (s: ChurchScene, lang: 'ko' | 'en'): string =>
  lang === 'ko'
    ? `${SEASON_NAME[s.season].ko} ${s.time === 'night' ? '밤' : '낮'}`
    : `${SEASON_NAME[s.season].en} ${s.time === 'night' ? 'night' : 'day'}`

/** 저장해 둔 값 되읽기 — 모르는 값이면 null */
export const parseChurchScene = (v: unknown): ChurchScene | null => {
  if (!v || typeof v !== 'object') return null
  const s = v as Partial<ChurchScene>
  if (!s.season || !SEASON_ORDER.includes(s.season)) return null
  if (s.time !== 'day' && s.time !== 'night') return null
  return { season: s.season, time: s.time }
}

/**
 * 비율마다 십자가 탑과 '참빛교회' 간판이 남도록 자를 자리(focus)와, 말씀이 건물 벽면에 앉을 자리(pos).
 * 여덟 장 모두 같은 자리에서 찍은 사진이라 한 벌로 맞는다. 사용자는 이후 자유롭게 끌어 옮길 수 있다
 */
export const churchPlacement = (ratio: CardRatioId): { focus: { x: number; y: number }; pos: { x: number; y: number } } => {
  if (ratio === '1:1') return { focus: { x: 0.5, y: 0.08 }, pos: { x: 0.5, y: 0.64 } }
  if (ratio === '9:16' || ratio === 'lock') return { focus: { x: 0.72, y: 0.5 }, pos: { x: 0.5, y: 0.62 } }
  return { focus: { x: 0.5, y: 0.5 }, pos: { x: 0.5, y: 0.66 } }
}
