import type { YegrinaPhoto, YegrinaPost } from '../../types/yegrina'

/** 한 이야기에 담을 수 있는 최대 장수 — 백엔드 YEGRINA_MAX_PHOTOS 와 같아야 한다 */
export const MAX_PHOTOS = 20
/** 목록 콜라주에 펼치는 최대 장수 — 나머지는 마지막 칸에 +N */
export const COLLAGE_MAX = 5

export interface DayParts {
  year: number
  month: number
  day: number
  /** 0 = 일요일 */
  weekday: number
}

/** 'YYYY-MM-DD' 는 날짜 개념이라 시간대 보정 없이 그대로 읽는다 */
export const dayParts = (value: string): DayParts => {
  const [year, month, day] = value.split('-').map(Number)
  return { year, month, day, weekday: new Date(year, month - 1, day).getDay() }
}

export interface MonthChapter {
  key: string
  year: number
  month: number
  posts: YegrinaPost[]
}

/** 날짜순 목록을 달별 장(章)으로 묶는다 — 들어온 순서를 지킨다 */
export const groupByMonth = (posts: YegrinaPost[]): MonthChapter[] => {
  const chapters: MonthChapter[] = []
  for (const post of posts) {
    const { year, month } = dayParts(post.taken_on)
    const key = `${year}-${month}`
    const last = chapters[chapters.length - 1]
    if (last?.key === key) last.posts.push(post)
    else chapters.push({ key, year, month, posts: [post] })
  }
  return chapters
}

// ── 작성 창의 사진 칸 ──
export type PhotoSlot =
  | { kind: 'saved'; id: number; url: string }
  | { kind: 'new'; file: File; url: string }

/** from 칸을 to 자리로 옮긴다 */
export const moveSlot = (slots: PhotoSlot[], from: number, to: number): PhotoSlot[] => {
  const next = [...slots]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

/** 몇 해 전 이맘때 — 지난 해들의 이야기 중 오늘과 월·일이 가장 가까운 것 (앞뒤 maxDays 안) */
export const pickMemory = (posts: YegrinaPost[], today: string, maxDays = 15): YegrinaPost | null => {
  const now = dayParts(today)
  const yearDay = (month: number, day: number) => Date.UTC(2000, month - 1, day) / 86_400_000
  let best: YegrinaPost | null = null
  let bestGap = maxDays + 1
  for (const post of posts) {
    const then = dayParts(post.taken_on)
    if (then.year >= now.year) continue
    const diff = Math.abs(yearDay(then.month, then.day) - yearDay(now.month, now.day))
    const gap = Math.min(diff, 366 - diff)
    if (gap < bestGap) {
      best = post
      bestGap = gap
    }
  }
  return best
}

/** 이번에 보낼 묶음 — 이미 올라간 사진과 batch 만 담은 순서표 */
export const buildOrder = (slots: PhotoSlot[], batch: PhotoSlot[]): { order: string[]; sent: PhotoSlot[] } => {
  const sent = slots.filter((s) => s.kind === 'saved' || batch.includes(s))
  const order = sent.map((s) => (s.kind === 'saved' ? String(s.id) : `new:${batch.indexOf(s)}`))
  return { order, sent }
}

/** 서버가 돌려준 사진(보낸 순서와 같다)으로 새 칸을 '올라간 사진'으로 바꾼다 */
export const adoptSaved = (slots: PhotoSlot[], sent: PhotoSlot[], photos: YegrinaPhoto[]): PhotoSlot[] =>
  slots.map((slot) => {
    const photo = slot.kind === 'new' ? photos[sent.indexOf(slot)] : undefined
    return photo ? { kind: 'saved', id: photo.id, url: photo.thumb_url || photo.url } : slot
  })
