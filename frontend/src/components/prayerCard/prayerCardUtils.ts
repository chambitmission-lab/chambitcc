// 기도제목 카드 공용 헬퍼 — 빈 카드 · 저장 전 검사 · 목록 요약(PrayerCardPaper 와 화면들이 함께 쓴다)
import type { PrayerCardContent } from '../../api/prayerCard'

export const ITEM_KEYS = ['item1', 'item2', 'item3', 'item4'] as const

export const emptyCardContent = (seed?: Partial<PrayerCardContent> | null): PrayerCardContent => ({
  parish: seed?.parish ?? null,
  zone: seed?.zone ?? null,
  cell: seed?.cell ?? null,
  name: seed?.name ?? '',
  item1: seed?.item1 ?? null,
  item2: seed?.item2 ?? null,
  item3: seed?.item3 ?? null,
  item4: seed?.item4 ?? null,
  etc: seed?.etc ?? null,
  wants_visit: seed?.wants_visit ?? false,
})

/** 저장 전 — 이름이 있고, 기도제목이 한 줄이라도 있어야 한다 */
export const cardProblem = (c: PrayerCardContent): string | null => {
  if (!c.name.trim()) return '이름을 적어 주세요'
  const anything = [...ITEM_KEYS.map((k) => c[k]), c.etc].some((v) => (v ?? '').trim())
  if (!anything) return '기도제목을 한 가지 이상 적어 주세요'
  return null
}

/** 카드에서 한 줄 요약 — 목록에 쓰는 첫 기도제목 */
export const firstLine = (c: PrayerCardContent): string =>
  ([...ITEM_KEYS.map((k) => c[k]), c.etc].find((v) => (v ?? '').trim()) ?? '').trim()

export const placeLabel = (c: Pick<PrayerCardContent, 'parish' | 'zone' | 'cell'>): string =>
  [c.parish, c.zone, c.cell].filter((v) => (v ?? '').trim()).join(' · ')
