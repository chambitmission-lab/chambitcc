// 기도방 초대 쪽지 — 문장·자리 규칙.
// 카드 그림은 서버(backend app/lib/invite_note_card.py · services/prayer_group/invite_note.py)가 그린다.
// 여기 규칙은 보내기 전 미리보기가 서버 카드와 같아 보이게 하는 쪽 — 한쪽을 바꾸면 같이 바꿀 것.

export const RECIPIENT_MAX = 10
export const LINE_MAX = 40
export const CHOICE_MAX = 6

/** 고를 답 세 개 — 전부 "간다"라서 피식 웃게 되는 쪽지 국룰. '다른 답으로 바꾸기'가 차례로 돈다 */
export const CHOICE_SETS: string[][] = [
  ['응', '콜', '무조건'],
  ['응', '좋아', '당연하지'],
  ['갈게', '바로 갈게', '지금 갈게'],
  ['좋아', '완전 좋아', '최고야'],
]

export const LINE_SUGGESTIONS = ['요즘 어때? 같이 기도하자', '너 생각나서 보내!', '우리 같이 기도로 버티자']

const hm = (value?: string | null): [number, number] | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value ?? '')
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  return h < 24 && min < 60 ? [h, min] : null
}

const period = (h: number) => (h < 5 ? '새벽' : h < 11 ? '아침' : h < 17 ? '낮' : h < 19 ? '저녁' : '밤')
const h12 = (h: number) => h % 12 || 12

/** '21:30' → '밤 9:30' */
export const timePhrase = (prayerTime?: string | null): string | null => {
  const t = hm(prayerTime)
  return t ? `${period(t[0])} ${h12(t[0])}:${String(t[1]).padStart(2, '0')}` : null
}

/** '21:30' → '밤 9시 반' */
export const timeWords = (prayerTime?: string | null): string | null => {
  const t = hm(prayerTime)
  if (!t) return null
  const tail = t[1] === 30 ? ' 반' : t[1] ? ` ${t[1]}분` : ''
  return `${period(t[0])} ${h12(t[0])}시${tail}`
}

/** 한 줄을 비우면 서버가 쓰는 문장 (invite_note.default_line 과 같다) */
export const defaultLine = (prayerTime?: string | null): string => {
  const words = timeWords(prayerTime)
  return words ? `이번 주 ${words}에 같이 기도할래?` : '우리 기도방에서 같이 기도할래?'
}

/** '지윤' → '지윤아,' · '민지' → '민지야,' · 비면 '너에게' */
export const vocative = (name: string): string => {
  const n = name.trim()
  if (!n) return '너에게'
  const code = n.charCodeAt(n.length - 1) - 0xac00
  if (code >= 0 && code < 11172) return `${n}${code % 28 ? '아' : '야'},`
  return `${n},`
}

export const footerRest = (memberCount: number, prayerTime?: string | null): string => {
  const phrase = timePhrase(prayerTime)
  return ` · ${memberCount}명${phrase ? ` · 매일 ${phrase}` : ''}`
}

/** 글자마다 살짝 흔든 볼펜 — 기울기 ±2.5°, 높이 ±1.5px, 진하기 80~100% (서버 _Writer 와 같은 폭) */
export interface InkChar {
  ch: string
  rotate: number
  dy: number
  opacity: number
}

const hash = (s: string): number => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export const inkChars = (text: string, seed: string): InkChar[] => {
  let state = hash(seed) || 1
  const rnd = () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return ((state >>> 0) % 10000) / 10000
  }
  return Array.from(text).map((ch) =>
    ch === ' '
      ? { ch: ' ', rotate: 0, dy: 0, opacity: 1 }
      : { ch, rotate: (rnd() - 0.5) * 5, dy: (rnd() - 0.5) * 3, opacity: 0.8 + rnd() * 0.2 },
  )
}

/** 긴 문장은 글씨를 줄인다 — 서버 LINE_SIZES(29 → 26 → 23) 의 대략 */
export const lineFontSize = (line: string): number => (line.length <= 26 ? 29 : line.length <= 34 ? 26 : 23)
