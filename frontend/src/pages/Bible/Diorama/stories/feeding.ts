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

// 15절 제자들이 나아와 → 17절 떡과 물고기 → 19절 축사하시고 제자들이 무리에게 나눔 → 20절 다 배불리, 열두 바구니
const propsAt = (v: number): FeedingProp[] =>
  v >= 20
    ? ['loaves', 'baskets', 'serve', 'bread']
    : v === 19
      ? ['loaves', 'bless', 'serve']
      : v >= 17
        ? ['loaves', 'gather']
        : v >= 15
          ? ['gather']
          : []

export const FEEDING: Chapter = {
  id: 'feeding',
  book: '마태복음',
  ch: 14,
  title: '오병이어',
  verses: VERSES,
  // "저녁이 되매"(15절)
  daylight: 'evening',
  // "배를 타고 떠나사 따로 빈 들에 가시니"(13절) — 집·길·밭이 없는 들판, 마을은 멀리("마을에 들어가 먹을 것을 사 먹게", 15절)
  board: 'wild',
  intro: '갈릴리 바닷가 빈 들, 큰 무리가 예수님을 따라와 저녁이 되도록 머문 날이에요. 이곳저곳 둘러보세요.',
  jesusNote: { sub: '떡 다섯 개와 물고기 두 마리를 가지사 하늘을 우러러 축사하시고', ref: '마태복음 14:19' },
  reactions: ['떡 다섯 개로요?', '어떻게 이럴 수가…', '배가 불러요', '아직도 남았대요', '…'],
  // 모두 배불리 먹은 뒤부터
  joyFrom: 20,
  moments: [
    {
      from: 19,
      act: 'sit',
      quote: '무리를 명하여 잔디 위에 앉히시고',
      label: '잔디 위에 앉기',
      after: '제자들이 떡을 나누고 있어요',
      gift: '제자가 건넨 떡을 받았어요',
    },
  ],
  propsAt,
}
