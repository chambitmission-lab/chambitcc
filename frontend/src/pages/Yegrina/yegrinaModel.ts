import type { YegrinaPhoto, YegrinaPost } from '../../types/yegrina'

/** 한 이야기에 담을 수 있는 최대 장수 — 백엔드 YEGRINA_MAX_PHOTOS 와 같아야 한다 */
export const MAX_PHOTOS = 20
/** 백엔드 YEGRINA_BODY_MAX 와 같아야 한다 */
export const MAX_BODY = 20000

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

const WEEKDAYS = {
  ko: ['주일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
}
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** '2026-12' → '2026년 12월' (해를 빼면 '12월') */
export const monthLabel = (month: string, ko: boolean, withYear = true): string => {
  const [year, m] = month.split('-').map(Number)
  if (!withYear) return ko ? `${m}월` : MONTHS_EN[m - 1]
  return ko ? `${year}년 ${m}월` : `${MONTHS_EN[m - 1]} ${year}`
}

export const weekdayLabel = (value: string, ko: boolean): string => WEEKDAYS[ko ? 'ko' : 'en'][dayParts(value).weekday]

/** 날짜 칸 클래스 — 주일이면 요일 글자가 붉어진다 */
export const dayNumClass = (value: string): string => (dayParts(value).weekday === 0 ? 'ygr-num is-sunday' : 'ygr-num')

export const dateLabel = (value: string, ko: boolean, withWeekday = true): string => {
  const { year, month, day, weekday } = dayParts(value)
  const date = ko ? `${year}년 ${month}월 ${day}일` : `${MONTHS_EN[month - 1]} ${day}, ${year}`
  return withWeekday ? `${date} ${WEEKDAYS[ko ? 'ko' : 'en'][weekday]}` : date
}

/** 달력 칸 — 1일 앞의 빈칸은 null */
export const monthCells = (month: string): (string | null)[] => {
  const [year, m] = month.split('-').map(Number)
  const blanks = Array<null>(new Date(year, m - 1, 1).getDay()).fill(null)
  const days = Array.from({ length: new Date(year, m, 0).getDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)
  return [...blanks, ...days]
}

/** 그 달의 마지막 날 */
export const monthEnd = (month: string): string => {
  const [year, m] = month.split('-').map(Number)
  return `${month}-${new Date(year, m, 0).getDate()}`
}

/** 백엔드 image_upload.THUMB_EDGE 와 같아야 한다 — 작은 사본의 긴 변 */
const THUMB_EDGE = 480

/** 큰 자리에 놓는 사진 — 화면 폭에 맞는 것을 고르게 하고, 크기를 알면 사진이 오기 전에 자리를 잡는다 */
export const photoSources = ({ url, thumb_url: thumb, width, height }: YegrinaPhoto) => {
  const small = width && height ? Math.round((width * THUMB_EDGE) / Math.max(width, height, THUMB_EDGE)) : THUMB_EDGE
  return {
    srcSet: thumb ? `${thumb} ${small}w, ${url} ${width || 1600}w` : undefined,
    width: width ?? undefined,
    height: height ?? undefined,
  }
}

/** 최신순 글을 하루씩 묶는다. 더 받을 글이 있으면 마지막 날은 덜 왔을 수 있어 다음 묶음까지 미룬다 */
export const groupDays = (posts: YegrinaPost[], hasMore: boolean): { date: string; posts: YegrinaPost[] }[] => {
  const days: { date: string; posts: YegrinaPost[] }[] = []
  for (const post of posts) {
    const last = days.at(-1)
    if (last?.date === post.taken_on) last.posts.push(post)
    else days.push({ date: post.taken_on, posts: [post] })
  }
  return hasMore && days.length > 1 ? days.slice(0, -1) : days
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
