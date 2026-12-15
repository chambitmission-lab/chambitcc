// "지금 참빛에서 많이 찾는" 순위와, 그 재료인 메뉴 방문 횟수 보내기.
// 순위는 최근 7일 동안 들어간 횟수다(같은 사람이 여러 번 들어가도 다 센다).
// 서버가 하나라 들어갈 때마다 보내지 않는다 — 브라우저에 횟수를 모아 두었다가 몇 분에 한 번,
// 또는 앱을 닫거나 뒤로 보낼 때 한 묶음으로 보낸다. 누가 들어갔는지는 보내지 않는다(횟수만).
import { API_V1 } from '../config/api'
import { safeStorage } from '../utils/safeStorage'
import { request } from './utils/request'

export type CmdkKind = 'page' | 'ref' | 'verse' | 'sermon'

export interface CmdkPopularItem {
  rank: number
  key: string
  kind: CmdkKind
  label: string
  /** 최근 7일 동안 들어간 횟수 */
  count: number
  trend: 'up' | 'down' | 'same' | 'new'
  delta: number
  /** 어제 순위 — 어제까지의 7일로 센 것(없으면 null). 옛 서버·옛 저장분엔 없다 */
  prev_rank?: number | null
}

/** 순위 응답을 이만큼은 새것으로 본다 — 서버도 5분마다 다시 센다 */
export const POPULAR_STALE_MS = 1000 * 60 * 5

const BASE = `${API_V1}/cmdk`

// ── 마지막으로 받은 순위 ─────────────────────────────────────────
// 서버가 재배포 중이거나 느려 응답이 없을 때, 고정 목록으로 떨어지지 않고 이걸 그린다.
// 순위가 최근 7일치라 그보다 오래된 건 버린다.
const POPULAR_KEY = 'chambit:cmdk-popular'
const POPULAR_KEEP_MS = 1000 * 60 * 60 * 24 * 7
// 매달린 요청이 화면을 붙잡지 않게 — 이만큼 답이 없으면 끊고, 다음에 열 때 다시 묻는다
const POPULAR_TIMEOUT_MS = 8000
const KINDS: readonly string[] = ['page', 'ref', 'verse', 'sermon']
const TRENDS: readonly string[] = ['up', 'down', 'same', 'new']

const isPopularItem = (x: unknown): x is CmdkPopularItem => {
  if (!x || typeof x !== 'object') return false
  const v = x as Record<string, unknown>
  return (
    typeof v.key === 'string' && v.key.startsWith('/') && typeof v.label === 'string' &&
    KINDS.includes(v.kind as string) && TRENDS.includes(v.trend as string) &&
    typeof v.rank === 'number' && typeof v.count === 'number' && typeof v.delta === 'number' &&
    (v.prev_rank === undefined || v.prev_rank === null || typeof v.prev_rank === 'number')
  )
}

// 서버는 한국 날짜로 하루를 끊어 오르내림을 센다 — 같은 날 받은 것인지 볼 때도 한국 날짜로 본다
const kstDay = (ms: number) => new Date(ms + 9 * 60 * 60 * 1000).toISOString().slice(0, 10)

/**
 * 마지막으로 받은 순위 — 없거나 오래됐거나 모양이 다르면 undefined.
 * 다른 날 받은 것이면 순서만 쓰고 오르내림은 뗀다 — 어제의 ▲▼가 잠깐 보였다가 오늘 것으로 바뀌지 않게.
 */
export const readSavedCmdkPopular = (): CmdkPopularItem[] | undefined => {
  const saved = safeStorage.getJson(POPULAR_KEY) as { at?: unknown; items?: unknown } | null
  if (!saved || typeof saved !== 'object' || typeof saved.at !== 'number' || !Array.isArray(saved.items)) return undefined
  if (Date.now() - saved.at > POPULAR_KEEP_MS) return undefined
  const items = saved.items.filter(isPopularItem)
  if (items.length === 0) return undefined
  if (kstDay(saved.at) === kstDay(Date.now())) return items
  return items.map((x) => ({ ...x, trend: 'same' as const, delta: 0, prev_rank: undefined }))
}

export const fetchCmdkPopular = async ({ signal }: { signal?: AbortSignal } = {}): Promise<CmdkPopularItem[]> => {
  const controller = new AbortController()
  const abort = () => controller.abort()
  const timer = setTimeout(abort, POPULAR_TIMEOUT_MS)
  if (signal?.aborted) abort()
  else signal?.addEventListener('abort', abort, { once: true })
  try {
    const data = await request<{ items: CmdkPopularItem[] }>(`${BASE}/popular`, { auth: false, signal: controller.signal })
    const items = data?.items ?? []
    if (items.length > 0) safeStorage.setJson(POPULAR_KEY, { at: Date.now(), items })
    return items
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

// ── 방문 횟수 모으기 ─────────────────────────────────────────────
// 숫자는 서버 schemas/cmdk.py 와 맞춘다(한 묶음 40항목 · 항목당 50회)
const BUFFER_KEY = 'chambit:menu-visits'
const FLUSH_AFTER_MS = 1000 * 60 * 5
const MAX_ITEMS = 40
const MAX_COUNT = 50
// 같은 항목에 곧바로 다시 들어온 건 세지 않는다 — 뒤로가기 왕복·연타로 순위가 부풀지 않게
const REPEAT_GAP_MS = 5000

type Pending = Record<string, { n: number; kind: CmdkKind; label: string }>

// 저장소가 막힌 웹뷰에서만 메모리에 모은다. 평소엔 저장소가 하나뿐인 바구니라 탭이 여럿이어도 두 번 보내지 않는다
let storageOk = true
let memory: Pending = {}
let timer: ReturnType<typeof setTimeout> | null = null
let listening = false
const lastCounted = new Map<string, number>()

const readPending = (): Pending => {
  if (!storageOk) return memory
  const saved = safeStorage.getJson(BUFFER_KEY)
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? (saved as Pending) : {}
}

const writePending = (pending: Pending) => {
  storageOk = safeStorage.setJson(BUFFER_KEY, pending)
  if (!storageOk) memory = pending
}

const add = (pending: Pending, key: string, kind: CmdkKind, label: string, n: number) => {
  const prev = pending[key]
  const total = (typeof prev?.n === 'number' ? prev.n : 0) + n
  pending[key] = { n: Math.min(total, MAX_COUNT), kind, label }
}

/** 모아 둔 횟수를 한 묶음으로 보낸다 — 응답을 기다리지 않는다(keepalive: 닫히는 중에도 나간다) */
export const flushMenuVisits = () => {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  const pending = readPending()
  const items = Object.entries(pending)
    .filter(([key, v]) => key.startsWith('/') && v && typeof v.n === 'number' && v.n > 0)
    .slice(0, MAX_ITEMS)
    .map(([key, v]) => ({ key, kind: v.kind, label: String(v.label || key).slice(0, 120), count: Math.min(Math.floor(v.n), MAX_COUNT) }))
  if (storageOk) safeStorage.remove(BUFFER_KEY)
  memory = {}
  if (items.length === 0) return
  try {
    void fetch(`${BASE}/visits`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    }).catch(() => {
      // 못 나갔으면(오프라인) 도로 담아 다음 묶음에 싣는다. 순위 재료일 뿐 — 성도 화면엔 아무 일 없다
      const again = readPending()
      items.forEach((x) => add(again, x.key, x.kind, x.label, x.count))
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
    if (document.visibilityState === 'hidden') flushMenuVisits()
  })
  window.addEventListener('pagehide', flushMenuVisits)
}

/** 항목에 한 번 들어갔다 — 바구니에 담기만 한다(네트워크 없음) */
export const countMenuVisit = (item: { key: string; kind: CmdkKind; label: string }) => {
  const now = Date.now()
  const last = lastCounted.get(item.key)
  if (last !== undefined && now - last < REPEAT_GAP_MS) return
  lastCounted.set(item.key, now)
  const pending = readPending()
  add(pending, item.key, item.kind, item.label, 1)
  writePending(pending)
  listen()
  if (!timer) timer = setTimeout(flushMenuVisits, FLUSH_AFTER_MS)
}
