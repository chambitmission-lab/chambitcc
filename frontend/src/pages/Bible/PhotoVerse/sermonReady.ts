// 이번 주 설교 말씀 완성 카드의 재료 — 어느 절을 담을지, 어떤 모양으로 그릴지.
// (컴포넌트 파일에서 상수를 export 하면 Fast refresh 가 깨져 따로 둔다)

import type { BibleVerse } from '../../../types/bible'
import { CARD_PRESETS } from './cardPresets'
import { churchPlacement } from './canvas/churchScene'
import type { CardRatioId, VerseCardStyle } from './photoVerseCanvas'
import type { PickedVerse } from './recommendedVerses'

/** 완성 카드의 모양 — 카톡·인스타 어디에 올려도 잘리지 않는 4:5 */
export const READY_RATIO: CardRatioId = '4:5'
export const READY_PRESET = CARD_PRESETS[0]
/** 첫 절이 짧으면 이 길이 안에서 다음 절까지 함께 담는다 */
const READY_MAX_CHARS = 78
export type ReadyAction = 'kakao' | 'share' | 'save' | 'edit'

/** 본문 앞에서부터 카드 한 장에 편히 읽히는 만큼 — 적어도 첫 절은 담는다 */
export const pickReadyVerse = (verses: BibleVerse[]): PickedVerse | null => {
  if (!verses.length) return null
  const picked = [verses[0]]
  let length = verses[0].text.trim().length
  for (const v of verses.slice(1)) {
    const next = v.text.trim().length
    if (v.verse !== picked[picked.length - 1].verse + 1 || length + next + 1 > READY_MAX_CHARS) break
    picked.push(v)
    length += next + 1
  }
  const first = picked[0]
  const last = picked[picked.length - 1]
  const range = first.verse === last.verse ? `${first.verse}` : `${first.verse}-${last.verse}`
  return {
    text: picked.map((v) => v.text.trim()).join(' '),
    refLabel: `${first.book_name_ko} ${first.chapter}:${range}`,
    parts: picked.map((v) => ({ verse: v.verse, text: v.text.trim() })),
  }
}

/** 완성 카드의 스타일 — 지금 스타일(글자 크기 등)에 교회 사진용 룩과 자리를 얹는다. 편집기로 넘어가도 같은 모양이다 */
export const readyCardStyle = (base: VerseCardStyle, textColor: string): VerseCardStyle => ({
  ...base,
  ...READY_PRESET.style,
  color: READY_PRESET.style.color ?? textColor,
  ratio: READY_RATIO,
  ...churchPlacement(READY_RATIO),
})
