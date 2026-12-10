import { CHURCH_SEASON_PHOTO, visitSceneFor } from '../../../utils/themeAssets'
import { getNaturalSeason, type NaturalSeason } from '../../../utils/naturalSeason'
import { buildWeekCard, dayParts, mondayOf } from './weekPostcards'

/* 참빛 풍경 엽서 세트 — 같은 계절이 이어져도 매주 구도가 바뀌도록 주 번호로 돌린다.
 * 사진은 지금 교회 전경 두 갈래: /visit 가로 풍경(건물 전체·하늘) · 계절 세로 사진(탑·간판·정원 클로즈업).
 * 라이트 = 낮, 다크 = 밤 사진. 네 계절 세로 사진은 구도가 같아 같은 objectPosition 이 통한다. */

export interface PostcardFrame {
  src: string
  /** CSS object-position */
  pos: string
  /** 사진 아래 손글씨 — "No.48 — 십자가 탑을 올려다보며" 의 뒷부분 */
  caption: string
}

const SEASON_WORD: Record<NaturalSeason, string> = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' }

type FrameSpec = { kind: 'wide' | 'tall'; pos: string; caption: (s: NaturalSeason) => string }

const FRAMES: FrameSpec[] = [
  { kind: 'wide', pos: '96% 65%', caption: (s) => `${SEASON_WORD[s]} 하늘과 성전` },
  { kind: 'tall', pos: '50% 8%', caption: () => '십자가 탑을 올려다보며' },
  { kind: 'tall', pos: '50% 84%', caption: (s) => `${SEASON_WORD[s]}, 예배당 앞 뜰` },
  { kind: 'tall', pos: '72% 32%', caption: () => '참빛교회 이름 아래' },
]

/* 가로 풍경 원본은 2048px(150~240KB) — 작은 칸에는 같은 비율의 작은 판을 쓴다.
 * 파일은 scripts/gen-visit-scene-variants.py 가 만든다(원본 사진을 바꾸면 다시 돌릴 것). */
const sceneVariant = (src: string, suffix: 'm' | 'stamp'): string => src.replace(/\.webp$/, `-${suffix}.webp`)

/** 모바일 히어로 엽서(높이 180px 칸)의 사진 — 가로 풍경 차례인 주는 폭 1280 판 */
export const postcardFrameFor = (weekNo: number, sunday: Date, theme: 'light' | 'dark'): PostcardFrame => {
  const season = getNaturalSeason(sunday)
  const spec = FRAMES[weekNo % FRAMES.length]
  const src = spec.kind === 'wide'
    ? sceneVariant(visitSceneFor(theme, sunday)!.src, 'm')
    : CHURCH_SEASON_PHOTO[season][theme]
  return { src, pos: spec.pos, caption: spec.caption(season) }
}

/** PC 히어로 전용 — 가로로 긴 판(≈3:1)에 세로 사진을 깔면 탑 한 토막만 남아 엽서 느낌이 사라진다.
 *  PC 에선 그 주 계절의 가로 풍경(건물 전체·하늘)을 고정으로 싣는다. */
export const postcardWideFrameFor = (sunday: Date, theme: 'light' | 'dark'): PostcardFrame => {
  const season = getNaturalSeason(sunday)
  return { src: visitSceneFor(theme, sunday)!.src, pos: '70% 60%', caption: `${SEASON_WORD[season]} 하늘과 성전` }
}

/** 우표 속 작은 교회 — 그 주 계절 가로 풍경의 건물 쪽. 칸이 44×53px 이라 높이 180 판(10KB 안팎)이면 충분하다 */
export const postcardStampFor = (sunday: Date, theme: 'light' | 'dark'): string =>
  sceneVariant(visitSceneFor(theme, sunday)!.src, 'stamp')

/** 히어로 엽서 한 장 — 일정 날짜(YYYY-MM-DD)가 든 주의 엽서 번호와 사진(모바일 구도 · PC 가로 풍경).
 *  EventHeroCard 와 진입 선요청(pages/Events/prefetch)이 같은 함수를 써서 미리 받은 파일이 그대로 쓰인다 */
export const heroPostcardFor = (dayKey: string, theme: 'light' | 'dark') => {
  const monday = mondayOf(dayParts(dayKey).date)
  const week = buildWeekCard(monday, [], monday)
  const sunday = dayParts(week.days[6]).date
  return { no: week.no, frame: postcardFrameFor(week.no, sunday, theme), wide: postcardWideFrameFor(sunday, theme) }
}
