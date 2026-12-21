// 성경 라디오(/bible/radio) — 쓰임새 횟수 보내기.
// "몇 번 켰고, 어느 장이 몇 번 나오고 몇 번 끝까지 들렸는가"의 횟수만 센다. 누가 들었는지는 보내지 않는다.
// 말씀 카드(api/photoVerse.ts)와 같은 문법 — 브라우저에 모아 두었다가 몇 분에 한 번, 또는 앱을 닫을 때 한 묶음으로 보낸다.
import { API_V1 } from '../config/api'
import { safeStorage } from '../utils/safeStorage'

const BASE = `${API_V1}/bible-radio`

// 사건 이름은 서버 schemas/bible_radio.py 의 EVENT_RE 와 맞춘다
export type BibleRadioEvent = 'on' | 'mins' | `tune:${string}` | `${'play' | 'done' | 'skip' | 'early'}:${string}`

const BUFFER_KEY = 'chambit:bible-radio-events'
const FLUSH_AFTER_MS = 1000 * 60 * 2
const MAX_ITEMS = 60
const MAX_COUNT = 600
const EVENT_RE = /^(on|mins|tune:[a-z]{2,12}|(play|done|skip|early):\d{1,2}_\d{1,3})$/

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
