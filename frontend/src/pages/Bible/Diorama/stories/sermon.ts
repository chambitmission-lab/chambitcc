// 산상수훈 — 개역개정 마태복음 5:1-12 (3~10절이 '여덟 가지 복'). 서버 /bible/chapter 본문과 대조함.
import type { Chapter, Verse } from '../types'

const VERSES: Verse[] = [
  { v: 1, speaker: 'story', text: '예수께서 무리를 보시고 산에 올라가 앉으시니 제자들이 나아온지라' },
  { v: 2, speaker: 'story', text: '입을 열어 가르쳐 이르시되' },
  { v: 3, speaker: 'jesus', text: '심령이 가난한 자는 복이 있나니 천국이 그들의 것임이요' },
  { v: 4, speaker: 'jesus', text: '애통하는 자는 복이 있나니 그들이 위로를 받을 것임이요' },
  { v: 5, speaker: 'jesus', text: '온유한 자는 복이 있나니 그들이 땅을 기업으로 받을 것임이요' },
  { v: 6, speaker: 'jesus', text: '의에 주리고 목마른 자는 복이 있나니 그들이 배부를 것임이요' },
  { v: 7, speaker: 'jesus', text: '긍휼히 여기는 자는 복이 있나니 그들이 긍휼히 여김을 받을 것임이요' },
  { v: 8, speaker: 'jesus', text: '마음이 청결한 자는 복이 있나니 그들이 하나님을 볼 것임이요' },
  { v: 9, speaker: 'jesus', text: '화평하게 하는 자는 복이 있나니 그들이 하나님의 아들이라 일컬음을 받을 것임이요' },
  { v: 10, speaker: 'jesus', text: '의를 위하여 박해를 받은 자는 복이 있나니 천국이 그들의 것임이라' },
  { v: 11, speaker: 'jesus', text: '나로 말미암아 너희를 욕하고 박해하고 거짓으로 너희를 거슬러 모든 악한 말을 할 때에는 너희에게 복이 있나니' },
  { v: 12, speaker: 'jesus', text: '기뻐하고 즐거워하라 하늘에서 너희의 상이 큼이라 너희 전에 있던 선지자들도 이같이 박해하였느니라' },
]

export const SERMON: Chapter = {
  id: 'sermon',
  book: '마태복음',
  bookNumber: 40,
  ch: 5,
  title: '산상수훈',
  verses: VERSES,
  daylight: 'noon',
  enter: { line: '갈릴리 바다가 보이는 언덕, 예수님이 말씀을 시작하려 하세요.', button: '언덕에 앉기' },
  opening: { on: 'me', b: 0.12, r: 7.5, h: 3.1, lookOn: 'jesus', look: [0, 0.4, -3], to: { r: 5.6, h: 2.5 }, sec: 14, fov: 40 },
  shots: {
    1: [{ on: 'jesus', b: 0.6, r: 62, h: 27, look: [-10, 0, -24], to: { r: 40, h: 17, look: [-4, 0, -12] }, sec: 9, fov: 34 }],
    2: [{ on: 'jesus', b: 0.3, r: 4.8, h: 2.4, look: [-0.8, 0.6, -5], to: { r: 4.2 }, fov: 38 }],
    // 말씀 하나에 자리 하나 — 여덟 가지 복
    3: [{ on: 'me', b: 0.35, r: 2.9, h: 1.8, lookOn: 'jesus', look: [-0.6, 0.7, -0.5], to: { r: 2.5 }, fov: 42 }],
    4: [{ on: 'jesus', b: -0.5, r: 5, h: 2, look: [1, 0.3, -4.5], to: { r: 4 }, fov: 30 }],
    5: [{ on: 'jesus', b: 0.75, r: 26, h: 12, look: [-26, 0, -14], to: { b: 0.6, r: 24 }, fov: 36 }],
    6: [{ on: 'jesus', b: 0.55, r: 3.7, h: 1.9, look: [-0.5, 0.8, -2.5], to: { r: 3.2 }, fov: 38 }],
    7: [{ on: 'jesus', b: -0.45, r: 6.4, h: 2.6, look: [0.8, 0.4, -3], to: { b: -0.2, r: 5.6 }, fov: 32 }],
    8: [{ on: 'jesus', b: 0.15, r: 6, h: 1.5, look: [0, 1.5, -8], to: { h: 1.8, look: [0, 2.9, -9] }, fov: 42 }],
    9: [{ on: 'jesus', b: 0.45, r: 9.5, h: 4.2, look: [-0.5, 0.2, -3], to: { b: 0.2 }, fov: 34 }],
    10: [{ on: 'jesus', b: -0.25, r: 3.6, h: 1.7, look: [0.3, 0.9, -2.2], to: { r: 3.1 }, fov: 38 }],
    11: [{ on: 'me', b: 0.35, r: 3, h: 1.9, lookOn: 'jesus', look: [-0.6, 0.7, -0.5], to: { r: 2.6 }, fov: 42 }],
    12: [{ on: 'jesus', b: 0.3, r: 14, h: 6, look: [0, 0, -6], to: { r: 48, h: 26, look: [-5, 0, -18] }, move: 4, sec: 13, fov: 36 }],
  },
  rest: { 2: 1, 4: 0.8, 8: 1, 10: 1, 12: 3.5 },
  // 여덟 가지 복 모두
  keep: [3, 4, 5, 6, 7, 8, 9, 10],
  jesusNote: { sub: '산에 올라가 앉으시니 제자들이 나아온지라', ref: '마태복음 5:1' },
  // "애통하는 자는 복이 있나니"
  tearAt: [4],
}
