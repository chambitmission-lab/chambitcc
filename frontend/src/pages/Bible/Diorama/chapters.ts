// 살아 있는 성경 마을 — 이야기(장) 목록.
// 한 마을(갈릴리 바닷가 언덕) 위에서 이야기를 차례로 펼친다. 이야기가 끝나면 책장을 넘겨 다음 이야기로.
// 본문은 개역개정 그대로(서버 /bible/chapter 본문과 대조함).
import { BLESSING_VERSES, REACTIONS, VERSES } from './scene'
import type { Daylight } from './three/Stage3D'
import type { Board } from './three/layout'

export type Verse = { v: number; text: string; speaker: 'story' | 'jesus' }
/** 3D 무대에 놓는 소품·연출 — 이야기 흐름(절)에 맞춰 나타난다
 *  loaves 떡 다섯·물고기 둘 광주리 / baskets 열두 바구니 / gather 제자들이 예수님 앞에 나아옴
 *  bless 예수님이 하늘을 우러러 축사(손을 높이 드심) / serve 제자들이 무리 사이를 돌며 떡을 나눔 / bread 모두 떡을 받음 */
export type StageProp = 'loaves' | 'baskets' | 'gather' | 'bless' | 'serve' | 'bread'

export interface Chapter {
  id: string
  book: string
  ch: number
  /** 머리말 아래 한 줄 */
  title: string
  verses: Verse[]
  daylight: Daylight
  /** 3D 무대 — 마을(기본) 또는 빈 들 */
  board?: Board
  /** 예수님을 눌렀을 때 카드 */
  jesusNote: { sub: string; ref: string }
  /** 들어 보세요 칩 — 이 절들을 다 들으면 완료(없으면 칩을 숨긴다) */
  quest?: { verses: number[]; label: string; done: string }
  /** 예수님 말씀에 무리가 하는 혼잣말(상상 대사) */
  reactions: string[]
  /** 지금 절에서 보일 소품 */
  propsAt?: (v: number) => StageProp[]
}

// ── 개역개정 마태복음 14:13-21 — 오병이어
const FEEDING: Verse[] = [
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

export const CHAPTERS: Chapter[] = [
  {
    id: 'sermon',
    book: '마태복음',
    ch: 5,
    title: '산상수훈',
    verses: VERSES,
    daylight: 'noon',
    jesusNote: { sub: '산에 올라가 앉으시니 제자들이 나아온지라', ref: '마태복음 5:1' },
    reactions: REACTIONS,
    quest: { verses: BLESSING_VERSES, label: '여덟 가지 복을 들어 보세요', done: '여덟 가지 복을 모두 들었어요' },
  },
  {
    id: 'feeding',
    book: '마태복음',
    ch: 14,
    title: '오병이어',
    verses: FEEDING,
    // "저녁이 되매"(15절)
    daylight: 'evening',
    // "배를 타고 떠나사 따로 빈 들에 가시니"(13절) — 집·길·밭이 없는 들판, 마을은 멀리("마을에 들어가 먹을 것을 사 먹게", 15절)
    board: 'wild',
    jesusNote: { sub: '떡 다섯 개와 물고기 두 마리를 가지사 하늘을 우러러 축사하시고', ref: '마태복음 14:19' },
    reactions: ['떡 다섯 개로요?', '어떻게 이럴 수가…', '배가 불러요', '아직도 남았대요', '…'],
    // 15절 제자들이 나아와 → 17절 떡과 물고기 → 19절 축사하시고 제자들이 무리에게 나눔 → 20절 다 배불리, 열두 바구니
    propsAt: v =>
      v >= 20
        ? ['loaves', 'baskets', 'serve', 'bread']
        : v === 19
          ? ['loaves', 'bless', 'serve']
          : v >= 17
            ? ['loaves', 'gather']
            : v >= 15
              ? ['gather']
              : [],
  },
]

export const rangeOf = (c: Chapter) => `${c.book} ${c.ch}:${c.verses[0].v}-${c.verses[c.verses.length - 1].v}`
