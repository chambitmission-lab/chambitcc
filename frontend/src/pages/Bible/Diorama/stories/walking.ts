// 물 위를 걸으심 — 개역개정 마태복음 14:22-33. 서버 /bible/chapter 본문과 대조함.
import type { Chapter, Verse } from '../types'

/** alone 무리를 보내신 뒤(무리 없음, 배가 떠남) / storm 바람이 거스름 / walk 물 위로 걸어오심
 *  fear 제자들이 무서워함 / come 베드로가 물 위로 / sink 빠져 감 / hold 손을 내밀어 붙드심 / aboard 함께 배에 오름(바람 그침) / worship 절함 */
export type WalkingProp = 'alone' | 'storm' | 'walk' | 'fear' | 'come' | 'sink' | 'hold' | 'aboard' | 'worship'

const VERSES: Verse[] = [
  { v: 22, speaker: 'story', text: '예수께서 즉시 제자들을 재촉하사 자기가 무리를 보내는 동안에 배를 타고 앞서 건너편으로 가게 하시고' },
  { v: 23, speaker: 'story', text: '무리를 보내신 후에 기도하러 따로 산에 올라가시니라 저물매 거기 혼자 계시더니' },
  { v: 24, speaker: 'story', text: '배가 이미 육지에서 수 리나 떠나서 바람이 거스르므로 물결로 말미암아 고난을 당하더라' },
  { v: 25, speaker: 'story', text: '밤 사경에 예수께서 바다 위로 걸어서 제자들에게 오시니' },
  { v: 26, speaker: 'story', text: '제자들이 그가 바다 위로 걸어오심을 보고 놀라 유령이라 하며 무서워하여 소리 지르거늘' },
  { v: 27, speaker: 'jesus', text: '예수께서 즉시 이르시되 안심하라 나니 두려워하지 말라' },
  { v: 28, speaker: 'story', text: '베드로가 대답하여 이르되 주여 만일 주님이시거든 나를 명하사 물 위로 오라 하소서 하니' },
  { v: 29, speaker: 'jesus', text: '오라 하시니 베드로가 배에서 내려 물 위로 걸어서 예수께로 가되' },
  { v: 30, speaker: 'story', text: '바람을 보고 무서워 빠져 가는지라 소리 질러 이르되 주여 나를 구원하소서 하니' },
  { v: 31, speaker: 'jesus', text: '예수께서 즉시 손을 내밀어 그를 붙잡으시며 이르시되 믿음이 작은 자여 왜 의심하였느냐 하시고' },
  { v: 32, speaker: 'story', text: '배에 함께 오르매 바람이 그치는지라' },
  { v: 33, speaker: 'story', text: '배에 있는 사람들이 예수께 절하며 이르되 진실로 하나님의 아들이로소이다 하더라' },
]

const propsAt = (v: number): WalkingProp[] => {
  const p: WalkingProp[] = ['alone']
  if (v >= 24 && v <= 31) p.push('storm')
  if (v >= 25) p.push('walk')
  if (v === 26) p.push('fear')
  if (v >= 29) p.push('come')
  if (v === 30) p.push('sink')
  if (v === 31) p.push('hold')
  if (v >= 32) p.push('aboard')
  if (v === 33) p.push('worship')
  return p
}

export const WALKING: Chapter = {
  id: 'walking',
  book: '마태복음',
  ch: 14,
  title: '물 위를 걸으심',
  verses: VERSES,
  // "밤 사경에"(25절)
  daylight: 'night',
  // 오병이어와 같은 빈 들 — 무리를 보내신 뒤라 사람이 없다
  board: 'wild',
  intro: '무리를 보내신 뒤의 밤, 제자들이 탄 배가 갈릴리 바다에서 거스르는 바람을 만난 때예요. 이곳저곳 둘러보세요.',
  jesusNote: { sub: '예수께서 바다 위로 걸어서 제자들에게 오시니', ref: '마태복음 14:25' },
  // 무리가 없는 장면 — 혼잣말도 없다
  reactions: [],
  // 바람이 그치고 제자들이 절한 뒤부터
  joyFrom: 33,
  moments: [{ from: 33, act: 'bow', quote: '예수께 절하며 이르되 진실로 하나님의 아들이로소이다', label: '나도 절하기' }],
  // 24~31절 거스르는 바람, 32절 "바람이 그치는지라"
  windAt: v => (v >= 24 && v <= 31 ? 'storm' : v >= 32 ? 'still' : undefined),
  // 물 위에 내려선 베드로도 같은 베드로
  standIns: [{ id: 'sea-peter', of: 'peter', when: 'come' satisfies WalkingProp }],
  propsAt,
}
