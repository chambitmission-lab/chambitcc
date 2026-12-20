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

/** 저장 전 — 이름이 있고, 기도제목이 한 줄이라도 있어야 한다. 문구 키(t 로 읽는다)를 돌려준다 */
export const cardProblem = (c: PrayerCardContent): 'pcNeedName' | 'pcNeedItem' | null => {
  if (!c.name.trim()) return 'pcNeedName'
  const anything = [...ITEM_KEYS.map((k) => c[k]), c.etc].some((v) => (v ?? '').trim())
  if (!anything) return 'pcNeedItem'
  return null
}

/**
 * 카드 제목 — 관리자가 적은 제목은 한국어라, 영어 화면에선 기본 꼴("2027년 기도제목 카드")만 옮긴다.
 * 따로 지은 제목은 그대로 둔다.
 */
export const campaignTitle = (c: { year: number; title: string }, language: string, yearTitle: string): string =>
  language !== 'ko' && /^\s*\d{4}\s*년\s*기도\s*제목\s*카드\s*$/.test(c.title) ? yearTitle.replace('{year}', String(c.year)) : c.title

/** 카드에서 한 줄 요약 — 목록에 쓰는 첫 기도제목 */
export const firstLine = (c: PrayerCardContent): string =>
  ([...ITEM_KEYS.map((k) => c[k]), c.etc].find((v) => (v ?? '').trim()) ?? '').trim()

export const placeLabel = (c: Pick<PrayerCardContent, 'parish' | 'zone' | 'cell'>): string =>
  [c.parish, c.zone, c.cell].filter((v) => (v ?? '').trim()).join(' · ')
