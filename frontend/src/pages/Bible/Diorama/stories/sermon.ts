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
  ch: 5,
  title: '산상수훈',
  verses: VERSES,
  daylight: 'noon',
  intro: '갈릴리 바닷가 언덕, 예수님이 무리에게 복에 대해 가르치시는 날이에요. 마을을 거닐듯 이곳저곳 둘러보세요.',
  jesusNote: { sub: '산에 올라가 앉으시니 제자들이 나아온지라', ref: '마태복음 5:1' },
  // 앉은 무리의 짧은 반응 — "무리들이 그의 가르치심에 놀라니"(마 7:28). 해석을 붙이지 않는 짧은 감탄만
  reactions: ['와…', '정말요?', '마음이 따뜻해져요', '이런 말씀은 처음 들어요', '…'],
  // "애통하는 자는 복이 있나니"
  tearAt: [4],
  quest: { verses: [3, 4, 5, 6, 7, 8, 9, 10], label: '여덟 가지 복을 들어 보세요', done: '여덟 가지 복을 모두 들었어요' },
  storyHref: '/bible/story/sermon',
}
