// 성경 라디오(/bible/radio) — 쓰임새 횟수 보내기.
// "몇 번 켰고, 어느 장이 몇 번 나오고 몇 번 끝까지 들렸는가, 어느 길로 들어왔는가"의 횟수만 센다. 누가 들었는지는 보내지 않는다.
// 말씀 카드(api/photoVerse.ts)와 같은 문법 — 브라우저에 모아 두었다가 몇 분에 한 번, 또는 앱을 닫을 때 한 묶음으로 보낸다.
import { API_V1 } from '../config/api'
import { safeStorage } from '../utils/safeStorage'
import { request } from './utils/request'

const BASE = `${API_V1}/bible-radio`

/** 들어온 길 — home 홈 배너 · hub 성경 허브 타일 · kakao·qr 나눈 링크(주소 끝에 ?from=kakao) · scene 받은 장면 링크(/r/) · link 주소로 바로 */
export const RADIO_SOURCES = ['home', 'hub', 'kakao', 'qr', 'scene', 'link'] as const
export type RadioSource = (typeof RADIO_SOURCES)[number]

/**
 * 이번 방문이 어느 길로 왔는지 — 앱 안 입구는 navigate state({ from }), 밖에서 나눈 링크는 ?from= 으로 알린다.
 * 모르는 값·아무 표시 없음은 'link'. 관리자 쓰임새 화면에서 열어 본 것(from: 'admin')은 세지 않는다(null).
 */
export const radioSourceOf = (state: unknown, search: string): RadioSource | null => {
  const fromState = state && typeof state === 'object' ? (state as { from?: unknown }).from : undefined
  if (fromState === 'admin') return null
  const q = new URLSearchParams(search)
  // 본문을 읽고 돌아온 것(scene + in)은 새로 들어온 게 아니다
  if (q.has('in')) return null
  const raw = typeof fromState === 'string' ? fromState : (q.get('from') ?? (q.has('scene') ? 'scene' : null))
  return (RADIO_SOURCES as readonly string[]).includes(raw ?? '') ? (raw as RadioSource) : 'link'
}

// 사건 이름은 서버 schemas/bible_radio.py 의 EVENT_RE 와 맞춘다
export type BibleRadioEvent = 'on' | 'mins' | `tune:${string}` | `${'from' | 'start'}:${RadioSource}` | `${'play' | 'done' | 'skip' | 'early'}:${string}`

const BUFFER_KEY = 'chambit:bible-radio-events'
const FLUSH_AFTER_MS = 1000 * 60 * 2
const MAX_ITEMS = 60
const MAX_COUNT = 600
const EVENT_RE = /^(on|mins|(tune|from|start):[a-z]{2,12}|(play|done|skip|early):\d{1,2}_\d{1,3}(_\d{1,3})?)$/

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
export const flushBibleRadioEvents = () => {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  const pending = readPending()
  const items = Object.entries(pending)
    .filter(([event, n]) => EVENT_RE.test(event) && typeof n === 'number' && n > 0)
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
      // 못 나갔으면(오프라인) 도로 담아 다음 묶음에 싣는다 — 듣는 데는 아무 일 없다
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
    if (document.visibilityState === 'hidden') flushBibleRadioEvents()
  })
  window.addEventListener('pagehide', flushBibleRadioEvents)
}

/** 횟수 하나 더하기 — 바로 보내지 않고 모아 둔다 */
export const countBibleRadio = (event: BibleRadioEvent, n = 1) => {
  if (!EVENT_RE.test(event) || n <= 0) return
  const pending = readPending()
  add(pending, event, Math.floor(n))
  writePending(pending)
  listen()
  if (!timer) timer = setTimeout(flushBibleRadioEvents, FLUSH_AFTER_MS)
}

// ── 토막 소개 한마디(소리) ───────────────────────────────────────
/** 토막 열쇠 → 받아 둔 소개 소리 주소. null 은 아직 만들기 전 — radioLeadStreamUrl 로 틀면 서버가 그때 만든다 */
export type RadioLeads = Record<string, string | null>

/** 소개 소리 주소 묶음 — 못 받으면(예전 서버·오프라인) null. 그땐 소개 없이 본문부터 튼다 */
export const fetchRadioLeads = async (): Promise<RadioLeads | null> => {
  try {
    const res = await fetch(`${BASE}/leads`)
    if (!res.ok) return null
    const data = (await res.json()) as { leads?: RadioLeads }
    return data.leads && typeof data.leads === 'object' ? data.leads : null
  } catch {
    return null
  }
}

export const radioLeadStreamUrl = (key: string) => `${BASE}/lead/${key}`

// ── 쓰임새 보기 (관리자) ─────────────────────────────────────────
export interface BibleRadioStats {
  days: { day: string; on: number; plays: number; dones: number; skips: number; earlies: number; mins: number }[]
  /** key: "<책>_<장>"(장 단위로 세던 때) 또는 "<책>_<장>_<첫 절>"(장면 토막) */
  tracks: { key: string; plays: number; dones: number; skips: number; earlies: number }[]
  channels: { channel: string; tunes: number }[]
  /** 들어온 길별 — visits 화면에 들어옴 · starts 그 길로 들어와 켬. 예전 서버는 이 칸이 없다 */
  sources?: { source: string; visits: number; starts: number }[]
}

export const fetchBibleRadioStats = (days: number): Promise<BibleRadioStats> =>
  request<BibleRadioStats>(`${BASE}/stats`, { auth: 'required', query: { days }, errorMessage: '쓰임새를 불러오지 못했어요' })
