// 말씀 카드(/bible/photo-verse) — 쓰임새 횟수 보내기, 교회 카드 벽, 쓰임새 보기(관리자).
//
// 쓰임새는 "어디서 들어와 어디까지 갔는가"의 횟수만 센다. 누가 했는지, 어떤 사진·말씀이었는지는 보내지 않는다.
// 메뉴 방문(api/cmdk.ts)과 같은 문법 — 브라우저에 모아 두었다가 몇 분에 한 번, 또는 앱을 닫을 때 한 묶음으로 보낸다.
//
// 카드 벽은 성도가 '카드 벽에 걸기'를 직접 누른 완성 카드만 올라간다(사진 원본은 올라가지 않는다).
import { API_V1 } from '../config/api'
import { safeStorage } from '../utils/safeStorage'
import { request, requestRaw } from './utils/request'

const BASE = `${API_V1}/photo-verse`

// ── 쓰임새 횟수 모으기 ───────────────────────────────────────────
// 사건 이름은 서버 schemas/photo_verse.py 의 EVENT_RE 와 맞춘다(소문자·숫자·밑줄, ':' 로 두 번까지 나눔)
export type PhotoVerseEvent =
  | 'open'
  | `open:${'direct' | 'sermon' | 'verse' | 'remix'}`
  | 'made'
  | `start:${'photo' | 'bg' | 'sample' | 'sermon' | 'sermon_ready' | 'theme' | 'draw' | 'remix' | 'resume' | 'wall' | 'moment'}`
  | `start:occasion:${string}`
  | `export:${'save' | 'share' | 'kakao' | 'motion' | 'style_link'}`
  | `wall:${'view' | 'post' | 'remix' | 'like' | 'comment' | 'report' | 'notice'}`
  // 지금 어울리는 말씀(날씨·절기·시간대) — 사진을 고르자 저절로 올라감 · 다른 말씀으로 넘김
  | `moment:${'auto' | 'next'}`

const BUFFER_KEY = 'chambit:photo-verse-events'
const FLUSH_AFTER_MS = 1000 * 60 * 2
const MAX_ITEMS = 40
const MAX_COUNT = 50
const EVENT_RE = /^[a-z][a-z0-9_]*(:[a-z0-9_]+){0,2}$/

type Pending = Record<string, number>

let storageOk = true
let memory: Pending = {}
let timer: ReturnType<typeof setTimeout> | null = null
let listening = false

const readPending = (): Pending => {
  if (!storageOk) return memory
  const saved = safeStorage.getJson(BUFFER_KEY)
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? (saved as Pending) : {}
}

const writePending = (pending: Pending) => {
  storageOk = safeStorage.setJson(BUFFER_KEY, pending)
  if (!storageOk) memory = pending
}

const add = (pending: Pending, event: string, n: number) => {
  const prev = typeof pending[event] === 'number' ? pending[event] : 0
  pending[event] = Math.min(prev + n, MAX_COUNT)
}

/** 모아 둔 횟수를 한 묶음으로 보낸다 — 응답을 기다리지 않는다(keepalive: 닫히는 중에도 나간다) */
export const flushPhotoVerseEvents = () => {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  const pending = readPending()
  const items = Object.entries(pending)
    .filter(([event, n]) => EVENT_RE.test(event) && event.length <= 40 && typeof n === 'number' && n > 0)
    .slice(0, MAX_ITEMS)
    .map(([event, n]) => ({ event, count: Math.min(Math.floor(n), MAX_COUNT) }))
  if (storageOk) safeStorage.remove(BUFFER_KEY)
  memory = {}
  if (items.length === 0) return
  try {
    void fetch(`${BASE}/events`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    }).catch(() => {
      // 못 나갔으면(오프라인) 도로 담아 다음 묶음에 싣는다 — 성도 화면엔 아무 일 없다
      const again = readPending()
      items.forEach((x) => add(again, x.event, x.count))
      writePending(again)
    })
  } catch {
    // fetch 자체가 없는 환경 — 버린다
  }
}

const listen = () => {
  if (listening || typeof window === 'undefined') return
  listening = true
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPhotoVerseEvents()
  })
  window.addEventListener('pagehide', flushPhotoVerseEvents)
}

/** 사건이 한 번 일어났다 — 바구니에 담기만 한다(네트워크 없음). 개발 서버에서는 세지 않는다 */
export const countPhotoVerse = (event: PhotoVerseEvent) => {
  if (!import.meta.env.PROD) return
  const pending = readPending()
  add(pending, event, 1)
  writePending(pending)
  listen()
  if (!timer) timer = setTimeout(flushPhotoVerseEvents, FLUSH_AFTER_MS)
}

// ── 교회 카드 벽 ─────────────────────────────────────────────────
export interface WallCard {
  id: number
  image_url: string
  thumb_url: string | null
  ref_label: string
  verse_text: string | null
  /** '이 스타일로 나도 만들기' 값(remix.ts 의 encodeRemix) — 없거나 못 읽으면 스타일 없이 본다 */
  remix: string | null
  width: number
  height: number
  /** 이름 없이 건 카드는 null */
  author_name: string | null
  author_avatar: string | null
  is_mine: boolean
  created_at: string | null
  like_count: number
  liked: boolean
  comment_count: number
}

export interface WallPage {
  items: WallCard[]
  next_before: number | null
}

export const WALL_PAGE_SIZE = 24

export const fetchWall = (before?: number | null, mine = false): Promise<WallPage> =>
  request<WallPage>(`${BASE}/wall`, {
    auth: 'required',
    query: { before: before ?? undefined, limit: WALL_PAGE_SIZE, mine: mine || undefined },
    errorMessage: '카드 벽을 불러오지 못했어요',
  })

export interface WallPostInput {
  image: Blob
  refLabel: string
  verseText: string
  remix: string
  showName: boolean
}

export const postWallCard = ({ image, refLabel, verseText, remix, showName }: WallPostInput): Promise<WallCard> => {
  const body = new FormData()
  body.append('file', image, 'card.jpg')
  body.append('ref_label', refLabel)
  body.append('verse_text', verseText.slice(0, 600))
  body.append('remix', remix)
  body.append('show_name', showName ? 'true' : 'false')
  return request<WallCard>(`${BASE}/wall`, { method: 'POST', auth: 'required', body, errorMessage: '카드를 걸지 못했어요' })
}

export const deleteWallCard = async (id: number): Promise<void> => {
  await requestRaw(`${BASE}/wall/${id}`, { method: 'DELETE', auth: 'required', errorMessage: '카드를 내리지 못했어요' })
}

// ── 카드 벽 좋아요 · 댓글 ────────────────────────────────────────
export interface WallLike {
  like_count: number
  liked: boolean
}

export const setWallLike = (id: number, on: boolean): Promise<WallLike> =>
  request<WallLike>(`${BASE}/wall/${id}/like`, {
    method: on ? 'PUT' : 'DELETE',
    auth: 'required',
    errorMessage: '좋아요를 남기지 못했어요',
  })

export interface WallComment {
  id: number
  body: string
  author_name: string
  author_avatar: string | null
  is_mine: boolean
  /** 쓴 사람 · 카드를 건 사람 · 관리자 */
  can_delete: boolean
  /** 남이 쓴 댓글만 신고한다 */
  can_report?: boolean
  created_at: string | null
}

export const WALL_COMMENT_MAX = 200

export const fetchWallComments = async (id: number): Promise<WallComment[]> =>
  (await request<{ items: WallComment[] }>(`${BASE}/wall/${id}/comments`, {
    auth: 'required',
    errorMessage: '댓글을 불러오지 못했어요',
  })).items

export const postWallComment = (id: number, body: string): Promise<WallComment> =>
  request<WallComment>(`${BASE}/wall/${id}/comments`, {
    method: 'POST',
    auth: 'required',
    json: { body },
    errorMessage: '댓글을 남기지 못했어요',
  })

export const deleteWallComment = async (commentId: number): Promise<void> => {
  await requestRaw(`${BASE}/wall/comments/${commentId}`, { method: 'DELETE', auth: 'required', errorMessage: '댓글을 지우지 못했어요' })
}

/** 댓글 신고 — 신고한 사람에게는 바로 가려지고, 관리자가 살핀다 */
export const reportWallComment = async (commentId: number): Promise<void> => {
  await requestRaw(`${BASE}/wall/comments/${commentId}/report`, { method: 'POST', auth: 'required', errorMessage: '신고를 보내지 못했어요' })
}

/** 카드 한 장 — 알림에서 눌러 들어올 때(?wall=<id>) */
export const fetchWallCard = (id: number): Promise<WallCard> =>
  request<WallCard>(`${BASE}/wall/${id}`, { auth: 'required', errorMessage: '이미 내려간 카드예요' })

// ── 신고된 댓글 (관리자) ─────────────────────────────────────────
export interface ReportedComment {
  id: number
  body: string
  author_name: string
  card_id: number
  ref_label: string
  thumb_url: string | null
  /** 신고한 사람 수 */
  reports: number
  /** 여럿이 신고해 지금 모두에게 가려져 있는지 */
  hidden: boolean
  created_at: string | null
}

export const fetchReportedComments = async (): Promise<ReportedComment[]> =>
  (await request<{ items: ReportedComment[] }>(`${BASE}/wall/reported-comments`, {
    auth: 'required',
    errorMessage: '신고된 댓글을 불러오지 못했어요',
  })).items

/** 살펴보니 괜찮은 댓글 — 신고를 걷어 다시 보이게 한다 */
export const clearCommentReports = async (commentId: number): Promise<void> => {
  await requestRaw(`${BASE}/wall/comments/${commentId}/reports`, { method: 'DELETE', auth: 'required', errorMessage: '신고를 걷지 못했어요' })
}

// ── 쓰임새 보기 (관리자) ─────────────────────────────────────────
export interface PhotoVerseStats {
  days: number
  totals: Record<string, number>
  daily: { day: string; open: number; made: number; exported: number }[]
  wall_cards: number
}

export const fetchPhotoVerseStats = (days: number): Promise<PhotoVerseStats> =>
  request<PhotoVerseStats>(`${BASE}/stats`, { auth: 'required', query: { days }, errorMessage: '쓰임새를 불러오지 못했어요' })
