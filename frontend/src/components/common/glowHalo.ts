import type { CSSProperties } from 'react'
import './GlowHalo.css'

/**
 * 등불 레벨 후광 — 다른 사람 사진 둘레에 숫자 없이 빛만 보여 준다 (2026-12-20 시안 A 확정, /#/dev/glow-mark).
 * 색은 types/achievement.ts GLOW_LEVELS[].glowColor 와 같은 순서다. 업적 표(수백 줄)를 피드 번들에
 * 끌어오지 않으려고 색만 따로 둔다 — 레벨 색을 바꾸면 두 곳을 함께 고칠 것.
 * Lv.6(흰빛)은 라이트 바탕에서 안 보여 CSS 변수(--glow-lv6)로 받는다(GlowHalo.css).
 */
const HALO_COLORS = [
  'transparent', // 0 새싹 — 후광 없음
  'rgb(251, 191, 36)', // 1 불씨 amber
  'rgb(249, 115, 22)', // 2 작은 불꽃 orange
  'rgb(239, 68, 68)', // 3 타오르는 불 red
  'rgb(168, 85, 247)', // 4 뜨거운 열정 purple
  'rgb(59, 130, 246)', // 5 신앙의 빛 blue
  'var(--glow-lv6, #fff)', // 6 천상의 광채 white
  'rgb(250, 204, 21)', // 7 영원한 등불 gold
  'rgb(236, 72, 153)', // 8 구원의 별 pink
  'rgb(34, 211, 238)', // 9 영광의 면류관 cyan
  'rgb(52, 211, 153)', // 10 생명의 면류관 emerald
]

/** 등불 이름 번역 키 — GLOW_LEVELS[].nameKey 와 같은 순서 */
export const HALO_NAME_KEYS = [
  'levelNameSprout', 'levelNameSpark', 'levelNameFlame', 'levelNameBlazing', 'levelNamePassion',
  'levelNameLight', 'levelNameGlory', 'levelNameEternalLamp', 'levelNameStarOfSalvation',
  'levelNameCrownOfGlory', 'levelNameCrownOfLife',
] as const

/** 0~10 로 자른 레벨. 서버가 안 내렸거나(구버전) 범위 밖이면 0 */
export const haloLevel = (level?: number | null): number =>
  typeof level === 'number' && level > 0 ? Math.min(10, Math.floor(level)) : 0

/** 후광 CSS 변수 — 레벨 0 이면 undefined (후광 없음) */
export const glowHaloVars = (level?: number | null): CSSProperties | undefined => {
  const lv = haloLevel(level)
  if (!lv) return undefined
  return { '--halo-c': HALO_COLORS[lv], '--halo-k': String(lv / 10) } as CSSProperties
}
