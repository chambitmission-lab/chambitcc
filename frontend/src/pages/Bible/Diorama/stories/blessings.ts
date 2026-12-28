// 떡에 담는 인사 — 정해 둔 말만 오간다(글을 받지 않는다). 열쇠는 서버 schemas/bible_diorama.py DioramaBlessing 과 맞춘다.
export const BLESSINGS = {
  peace: '오늘도 평안하세요',
  strength: '지친 하루에 힘이 되길 바라요',
  grace: '은혜로 배부른 하루 되세요',
  together: '혼자가 아니에요',
} as const

export type Blessing = keyof typeof BLESSINGS
export const blessingText = (key: string | undefined) => (key && key in BLESSINGS ? BLESSINGS[key as Blessing] : null)
