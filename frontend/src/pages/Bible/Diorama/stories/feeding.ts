// 오병이어 — 개역개정 마태복음 14:13-21. 서버 /bible/chapter 본문과 대조함.
import type { Chapter, Verse } from '../types'

/** loaves 떡 다섯·물고기 둘 광주리 / baskets 열두 바구니 / gather 제자들이 예수님 앞에 나아옴
 *  bless 예수님이 하늘을 우러러 축사(손을 높이 드심) / serve 제자들이 무리 사이를 돌며 떡을 나눔 / bread 모두 떡을 받음 */
export type FeedingProp = 'loaves' | 'baskets' | 'gather' | 'bless' | 'serve' | 'bread'

const VERSES: Verse[] = [
  { v: 13, speaker: 'story', text: '예수께서 들으시고 배를 타고 떠나사 따로 빈 들에 가시니 무리가 듣고 여러 고을로부터 걸어서 따라간지라' },
  { v: 14, speaker: 'story', text: '예수께서 나오사 큰 무리를 보시고 불쌍히 여기사 그 중에 있는 병자를 고쳐 주시니라' },
  { v: 15, speaker: 'story', text: '저녁이 되매 제자들이 나아와 이르되 이 곳은 빈 들이요 때도 이미 저물었으니 무리를 보내어 마을에 들어가 먹을 것을 사 먹게 하소서' },
  { v: 16, speaker: 'jesus', text: '예수께서 이르시되 갈 것 없다 너희가 먹을 것을 주라' },
  { v: 17, speaker: 'story', text: '제자들이 이르되 여기 우리에게 있는 것은 떡 다섯 개와 물고기 두 마리뿐이니이다' },
  { v: 18, speaker: 'jesus', text: '이르시되 그것을 내게 가져오라 하시고' },
  { v: 19, speaker: 'jesus', text: '무리를 명하여 잔디 위에 앉히시고 떡 다섯 개와 물고기 두 마리를 가지사 하늘을 우러러 축사하시고 떡을 떼어 제자들에게 주시매 제자들이 무리에게 주니' },
  { v: 20, speaker: 'story', text: '다 배불리 먹고 남은 조각을 열두 바구니에 차게 거두었으며' },
  { v: 21, speaker: 'story', text: '먹은 사람은 여자와 어린이 외에 오천 명이나 되었더라' },
]

// 15절 제자들이 나아와 → 17절 떡과 물고기 → 19절 축사하시고(앞 절반) 제자들이 무리에게 나눔(뒤 절반) → 20절 다 배불리, 열두 바구니
const propsAt = (v: number, f: number): FeedingProp[] =>
  v >= 20
    ? ['loaves', 'baskets', 'serve', 'bread']
    : v === 19
      ? f < 0.5
        ? ['loaves', 'gather', 'bless']
        : ['loaves', 'serve']
      : v >= 17
        ? ['loaves', 'gather']
        : v >= 15
          ? ['gather']
          : []

export const FEEDING: Chapter = {
  id: 'feeding',
  book: '마태복음',
  bookNumber: 40,
  ch: 14,
  title: '오병이어',
  verses: VERSES,
  // "저녁이 되매"(15절)
  daylight: 'evening',
  // "배를 타고 떠나사 따로 빈 들에 가시니"(13절) — 집·길·밭이 없는 들판, 마을은 멀리("마을에 들어가 먹을 것을 사 먹게", 15절)
  board: 'wild',
  enter: { line: '저녁이 된 빈 들, 오천 명 사이에 내 자리가 하나 있어요.', button: '자리에 앉기' },
  opening: { on: 'me', b: 0.12, r: 7.5, h: 3.1, lookOn: 'jesus', look: [0, 0.4, -3], to: { r: 5.6, h: 2.5 }, sec: 14, fov: 40 },
  shots: {
    13: [
      { on: 'jesus', b: 0.5, r: 58, h: 24, look: [-8, 0, -26], to: { r: 40, h: 15, look: [-4, 0, -14] }, sec: 10, fov: 34 },
    ],
    // 예수님 어깨 너머로 — "큰 무리를 보시고 불쌍히 여기사"
    14: [{ on: 'jesus', b: 0.34, r: 4.6, h: 2.5, look: [-1.2, 0.5, -7], to: { r: 3.7, h: 2.2, look: [-1.6, 0.4, -9] }, fov: 40 }],
    15: [{ on: 'jesus', b: 0.52, r: 6.6, h: 2.5, look: [0.1, 0.7, -1], to: { b: 0.2, r: 5.4, h: 2.2 }, sec: 11, fov: 34 }],
    16: [{ on: 'jesus', b: 0.3, r: 3.6, h: 1.9, look: [-0.3, 0.9, -1.4], to: { r: 3.1 }, move: 1.8, fov: 36 }],
    // 떡 다섯 개와 물고기 두 마리 — 이 저녁에 있는 것 전부
    17: [{ on: 'jesus', b: 1.1, r: 2.9, h: 1.5, look: [0.72, 0.05, -0.42], to: { b: 0.9, r: 2.3, h: 1.15 }, sec: 8, fov: 28 }],
    18: [{ on: 'jesus', b: 0.5, r: 4.4, h: 2, look: [0.2, 0.6, -0.8], move: 2.4, fov: 36 }],
    19: [
      { on: 'jesus', b: -0.42, r: 3.9, h: 1.0, look: [0.2, 1.1, -1.6], to: { h: 0.8, look: [0.2, 1.65, -1.6] }, sec: 7, fov: 44 },
      // 이제 내 자리 — 제자가 떡을 들고 내게로 온다
      { at: 0.5, on: 'me', b: 0.42, r: 3, h: 1.75, lookOn: 'me', look: [-0.9, 0.55, -0.5], to: { r: 2.5, h: 1.55 }, sec: 6, fov: 42 },
    ],
    20: [
      // 내 무릎 위 떡 한 덩이에서 오천 명에게로
      { on: 'jesus', b: 0.72, r: 27, h: 15, look: [-2, 0, -7], to: { r: 33, h: 19 }, move: 5.2, sec: 9, fov: 36 },
      // 읽고 나서 머무는 동안 — 남은 조각 열두 바구니
      { at: 0.97, on: 'jesus', b: -0.3, r: 4.4, h: 2.4, look: [0, 0.1, -0.7], to: { b: -0.1, r: 3.9 }, sec: 6, fov: 38 },
    ],
    21: [{ on: 'jesus', b: 0.2, r: 34, h: 18, look: [0, 0, -9], to: { r: 60, h: 33, look: [-3, 0, -18] }, sec: 14, fov: 36 }],
  },
  rest: { 14: 1.4, 17: 1.2, 20: 3.6, 21: 4 },
  act: {
    v: 19,
    kind: 'bread',
    label: '떡 받기',
    // 내 무릎에 놓인 떡
    shot: { on: 'me', b: -2.35, r: 2.2, h: 1.35, look: [-0.1, 0.4, 0], to: { r: 1.8, h: 1.2 }, sec: 5, move: 1.3, fov: 36 },
  },
  keep: [14, 16, 19, 20],
  jesusNote: { sub: '떡 다섯 개와 물고기 두 마리를 가지사 하늘을 우러러 축사하시고', ref: '마태복음 14:19' },
  propsAt,
}
