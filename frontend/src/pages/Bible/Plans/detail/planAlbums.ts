// 플랜 상세 '지금 재생 중' — 일차를 앨범(막·책)으로 묶고 수채화 커버를 고른다. (순수 함수만)
//
// 하루 = 한 곡, 묶음 = 한 앨범. 개관 플랜(overview-90)은 그림 10장에 맞춘 10막을 쓰고,
// 나머지 플랜(365일·나만의 플랜·교회 달력)은 이어지는 일차를 첫 본문의 책 단위로 묶는다.
// 커버는 기존 퍼즐 수채화(public/images/puzzle) 10장 — 책·장으로 시대를 골라 붙인다.
import type { PlanDay, PlanDetail } from '../../../../types/biblePlan'

export type AlbumArt =
  | 'creation'
  | 'noah'
  | 'abraham'
  | 'red-sea'
  | 'david'
  | 'daniel'
  | 'nativity'
  | 'five-loaves'
  | 'cross'
  | 'resurrection'

export interface PlanAlbum {
  key: string
  /** '4막' 같은 머리말 — 책 단위 묶음엔 없다 */
  label?: string
  name: string
  /** '출애굽기 1장 → 민수기 14장' 같은 범위 */
  range: string
  /** plan.days 인덱스 [start, end) */
  start: number
  end: number
  art: AlbumArt
  /** 마지막 날 — 창조 그림이 금빛으로 돌아온다 */
  gold?: boolean
}

/** 재생 판 머리가 바탕색에서 스며들 때 끼우는 '다리 색' — 커버 평균 색의 색상을 살려
 *  [라이트: 옅은 크림 톤, 다크: 깊은 톤]으로 뽑은 값(RGB 채널, CSS `rgb(var(--x) / a)`용).
 *  바탕 회색이 판 올리브와 바로 섞이며 생기는 탁한 띠를 없앤다. 그림을 바꾸면 다시 뽑을 것. */
export const ALBUM_TINT: Record<AlbumArt, readonly [light: string, dark: string]> = {
  creation: ['231 230 218', '34 33 28'],
  noah: ['230 231 218', '33 34 27'],
  abraham: ['234 228 215', '37 33 25'],
  'red-sea': ['215 234 225', '25 36 31'],
  david: ['232 232 216', '35 35 26'],
  daniel: ['236 226 213', '37 32 24'],
  nativity: ['218 231 230', '28 34 33'],
  'five-loaves': ['229 232 217', '33 35 26'],
  cross: ['231 224 218', '35 30 26'],
  resurrection: ['231 230 218', '34 33 28'],
}

export const albumArtUrl = (art: AlbumArt, thumb = false) =>
  `/images/puzzle/puzzle-${art}${thumb ? '-thumb' : ''}-v1.webp`

/** 책·장 → 시대 그림 */
export const artForPassage = (book: number, chapter = 1): { art: AlbumArt; gold?: boolean } => {
  if (book === 1) return { art: chapter <= 3 ? 'creation' : chapter <= 11 ? 'noah' : 'abraham' }
  if (book <= 5) return { art: 'red-sea' }
  if (book <= 22) return { art: 'david' }
  if (book <= 39) return { art: 'daniel' }
  if (book === 40 || book === 42) return { art: 'nativity' }
  if (book === 41) return { art: 'five-loaves' }
  if (book === 43) return { art: 'cross' }
  if (book <= 65) return { art: 'resurrection' }
  return { art: 'creation', gold: true }
}

// 개관 플랜 — 그림 10장에 맞춘 막 (일차 번호 기준, 양 끝 포함)
const CURATED: Record<string, { label: string; name: string; from: number; to: number; art: AlbumArt; gold?: boolean }[]> = {
  'overview-90': [
    { label: '1막', name: '태초에', from: 1, to: 3, art: 'creation' },
    { label: '2막', name: '홍수와 무지개', from: 4, to: 6, art: 'noah' },
    { label: '3막', name: '부르심', from: 7, to: 13, art: 'abraham' },
    { label: '4막', name: '구원과 언약', from: 14, to: 24, art: 'red-sea' },
    { label: '5막', name: '왕과 노래', from: 25, to: 45, art: 'david' },
    { label: '6막', name: '예언과 귀환', from: 46, to: 59, art: 'daniel' },
    { label: '7막', name: '말씀이 육신이 되어', from: 60, to: 71, art: 'nativity' },
    { label: '8막', name: '십자가', from: 72, to: 72, art: 'cross' },
    { label: '9막', name: '부활과 땅끝', from: 73, to: 89, art: 'resurrection' },
    { label: '10막', name: '새 하늘과 새 땅', from: 90, to: 90, art: 'creation', gold: true },
  ],
}

const firstPassage = (d: PlanDay) => d.passages[0]

const bookName = (d: PlanDay) => {
  const p = firstPassage(d)
  return p?.book_name_ko || p?.reference?.replace(/\s*\d.*$/, '') || `${d.day_number}일차`
}

/** 묶음의 본문 범위 — 한 책이면 '창세기 1–3장', 여러 책이면 '출애굽기 1장 → 민수기 14장' */
export const rangeLabel = (days: PlanDay[]): string => {
  const a = days[0]
  const b = days[days.length - 1]
  const pa = a && firstPassage(a)
  const lastP = b?.passages[b.passages.length - 1]
  if (!pa || !lastP) return ''
  const nameA = pa.book_name_ko || bookName(a)
  const nameB = lastP.book_name_ko || bookName(b)
  if (pa.book_number === lastP.book_number) {
    const c1 = pa.chapter_start
    const c2 = lastP.chapter_end || lastP.chapter_start
    return c1 === c2 ? `${nameA} ${c1}장` : `${nameA} ${c1}–${c2}장`
  }
  return `${nameA} ${pa.chapter_start}장 → ${nameB} ${lastP.chapter_end || lastP.chapter_start}장`
}

const byBook = (days: PlanDay[]): PlanAlbum[] => {
  const albums: PlanAlbum[] = []
  days.forEach((d, i) => {
    const book = firstPassage(d)?.book_number ?? 0
    const last = albums[albums.length - 1]
    const lastBook = last ? firstPassage(days[last.start])?.book_number ?? 0 : -1
    if (last && lastBook === book) {
      last.end = i + 1
      return
    }
    const p = firstPassage(d)
    const { art, gold } = artForPassage(book, p?.chapter_start)
    albums.push({ key: `b${book}-${i}`, name: bookName(d), range: '', start: i, end: i + 1, art, gold })
  })
  return albums.map((a) => ({ ...a, range: rangeLabel(days.slice(a.start, a.end)) }))
}

/** 일차 → 앨범. 큐레이션 막이 일정과 어긋나면(일차 수정 등) 책 단위로 물러선다 */
export const buildAlbums = (days: PlanDay[], slug?: string | null): PlanAlbum[] => {
  if (!days.length) return []
  const curated = slug ? CURATED[slug] : undefined
  if (curated) {
    const albums: PlanAlbum[] = []
    let ok = true
    for (const c of curated) {
      const start = days.findIndex((d) => d.day_number === c.from)
      const endIdx = days.findIndex((d) => d.day_number === c.to)
      if (start < 0 || endIdx < start) {
        ok = false
        break
      }
      albums.push({
        key: c.label,
        label: c.label,
        name: c.name,
        range: rangeLabel(days.slice(start, endIdx + 1)),
        start,
        end: endIdx + 1,
        art: c.art,
        gold: c.gold,
      })
    }
    const covered = albums.reduce((n, a) => n + (a.end - a.start), 0)
    if (ok && covered === days.length && albums.every((a, i) => i === 0 || a.start === albums[i - 1].end)) {
      return albums
    }
  }
  return byBook(days)
}

export const albumIndexOf = (albums: PlanAlbum[], dayIdx: number) =>
  Math.max(
    0,
    albums.findIndex((a) => dayIdx >= a.start && dayIdx < a.end),
  )

/** 오늘(달력 플랜은 오늘 날짜의 일차) — 하이라이트용. 미구독·완주면 null */
export const todayDayNumber = (plan: PlanDetail): number | null => {
  const p = plan.progress
  if (!p?.subscribed || p.status === 'completed') return null
  if (plan.schedule_mode === 'calendar') return p.today_day ?? null
  return p.current_day ?? null
}

/** 처음 열었을 때 '재생'할 일차 — 이어 읽을 곳(밀린 날 포함), 미구독은 1일차, 완주는 마지막 날 */
export const focusDayNumber = (plan: PlanDetail): number => {
  const p = plan.progress
  const first = plan.days[0]?.day_number ?? 1
  if (!p?.subscribed) return first
  if (p.status === 'completed') return plan.days[plan.days.length - 1]?.day_number ?? first
  const n = p.current_day ?? first
  return plan.days.some((d) => d.day_number === n) ? n : first
}
