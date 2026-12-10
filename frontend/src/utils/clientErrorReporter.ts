// 화면 오류 보내기 — 성도들은 화면이 깨져도 알려주지 않는다. 앱이 스스로 오류를 모아
// 서버(/client-errors)로 보내고, 관리자는 '화면 건강'(/admin/client-errors)에서 본다.
//
// 지키는 것
//  - 성도 화면에는 아무 영향이 없어야 한다: 보내기 실패는 조용히 버린다, 재시도·토큰 갱신 없음
//  - 같은 오류는 한 탭에서 한 번만, 한 탭에서 최대 MAX_PER_SESSION 건 — 렌더 루프가 요청을 쏟지 않게
//  - 개인정보를 싣지 않는다: 주소는 화면 경로(+tab)만, 메시지의 이메일·긴 숫자(전화번호)는 가린다
//  - 앱이 고칠 수 없는 잡음(네트워크 끊김·확장 프로그램·ResizeObserver)은 보내지 않는다
import { API_V1 } from '../config/api'
import { tokenStore } from './tokenStore'
import { safeSessionStorage } from './safeStorage'

export type ClientErrorKind = 'render' | 'runtime' | 'promise' | 'chunk'

export interface ClientErrorReport {
  kind: ClientErrorKind
  message: string
  stack: string | null
  page_path: string | null
  app_version: string | null
  user_agent: string
  viewport: string
  visitor: string
}

const ENDPOINT = `${API_V1}/client-errors`
const MAX_PER_SESSION = 20
const BATCH_MAX = 10
const FLUSH_DELAY_MS = 3000
const VISITOR_KEY = 'client_error_visitor'

const CHUNK_RE =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|Loading (CSS )?chunk [\w-]+ failed/i

// 앱이 고칠 수 없거나(네트워크·확장 프로그램) 이미 다른 곳에서 다루는 것(API 오류 응답)
const NOISE_RE = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /(chrome|moz|safari(-web)?)-extension:\/\//i,
  /^(TypeError: )?(Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.?|Network request failed)$/i,
  /^AbortError|The (operation|request|user) (was )?abort/i,
  /^Non-Error promise rejection captured/i,
]

/** 메시지·스택의 개인정보 가리기 — 이메일, 6자리 넘는 숫자(전화·주민번호 조각) */
export const scrubText = (text: string): string =>
  text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/\b\d[\d-]{5,}\d\b/g, '[number]')

/** 해시 라우터 주소 → 화면 경로. 쿼리는 tab 만 남긴다(검색어·토큰이 실릴 수 있다) */
export const currentPagePath = (hash: string = window.location.hash, pathname: string = window.location.pathname): string => {
  const raw = hash.startsWith('#/') ? hash.slice(1) : pathname || '/'
  const [path, query = ''] = raw.split('?')
  const tab = new URLSearchParams(query).get('tab')
  const clean = (path || '/').slice(0, 250)
  return tab ? `${clean}?tab=${encodeURIComponent(tab.slice(0, 30))}` : clean
}

export const isNoise = (message: string, stack: string | null): boolean => {
  const text = `${message}\n${stack ?? ''}`
  return NOISE_RE.some((re) => re.test(message) || re.test(text))
}

export const classify = (fallback: ClientErrorKind, message: string): ClientErrorKind =>
  CHUNK_RE.test(message) ? 'chunk' : fallback

/** reason(아무 값)에서 메시지·스택 꺼내기 */
export const describe = (reason: unknown): { message: string; stack: string | null; name: string | null } => {
  if (reason instanceof Error) {
    return { message: `${reason.name && reason.name !== 'Error' ? `${reason.name}: ` : ''}${reason.message}`, stack: reason.stack ?? null, name: reason.name }
  }
  if (typeof reason === 'string') return { message: reason, stack: null, name: null }
  try {
    return { message: JSON.stringify(reason)?.slice(0, 300) ?? String(reason), stack: null, name: null }
  } catch {
    return { message: String(reason), stack: null, name: null }
  }
}

const dedupeKey = (r: Pick<ClientErrorReport, 'kind' | 'message' | 'stack'>) =>
  r.kind === 'chunk' ? 'chunk' : `${r.kind}|${r.message.slice(0, 160)}|${(r.stack ?? '').split('\n')[1] ?? ''}`

const visitorId = (): string => {
  const saved = safeSessionStorage.get(VISITOR_KEY)
  if (saved) return saved
  const id =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  safeSessionStorage.set(VISITOR_KEY, id)
  return id
}

// ── 대기열 ───────────────────────────────────────────

let queue: ClientErrorReport[] = []
let sent = 0
const seen = new Set<string>()
let timer: ReturnType<typeof setTimeout> | null = null
let enabled = false

const flush = (keepalive = false) => {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  if (queue.length === 0) return
  const reports = queue.slice(0, BATCH_MAX)
  queue = queue.slice(BATCH_MAX)
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const token = tokenStore.getAccess()
  if (token) headers.Authorization = `Bearer ${token}`
  try {
    void fetch(ENDPOINT, { method: 'POST', headers, body: JSON.stringify({ reports }), keepalive }).catch(() => {})
  } catch {
    // 보내기 실패는 버린다 — 오류 보고가 또 오류를 만들면 안 된다
  }
  if (queue.length) timer = setTimeout(() => flush(), FLUSH_DELAY_MS)
}

/** 오류 하나를 대기열에 넣는다. 잡음·중복·한도 초과는 조용히 버린다 */
export const reportClientError = (kind: ClientErrorKind, reason: unknown, extraStack?: string | null): void => {
  if (!enabled) return
  try {
    const d = describe(reason)
    if (d.name === 'ApiError' || d.name === 'AbortError') return
    if (!d.message || isNoise(d.message, d.stack)) return
    const message = scrubText(d.message).slice(0, 500)
    const stackRaw = [d.stack, extraStack].filter(Boolean).join('\n--- component ---\n')
    const stack = stackRaw ? scrubText(stackRaw).slice(0, 4000) : null
    const report: ClientErrorReport = {
      kind: classify(kind, message),
      message,
      stack,
      page_path: currentPagePath(),
      app_version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__.slice(0, 40) : null,
      user_agent: navigator.userAgent.slice(0, 400),
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      visitor: visitorId(),
    }
    const key = dedupeKey(report)
    if (seen.has(key) || sent >= MAX_PER_SESSION) return
    seen.add(key)
    sent++
    queue.push(report)
    if (queue.length >= BATCH_MAX) flush()
    else if (!timer) timer = setTimeout(() => flush(), FLUSH_DELAY_MS)
  } catch {
    // 무시
  }
}

/** 앱 시작 때 한 번 — 전역 오류·처리 안 된 Promise 거절·청크 로드 실패를 붙잡는다 */
export const installClientErrorReporter = (): void => {
  if (enabled || typeof window === 'undefined') return
  enabled = true

  window.addEventListener('error', (e: ErrorEvent) => {
    // 이미지·스크립트 태그 로드 실패는 ErrorEvent 가 아니라 Event 로 온다 — 여기서는 스크립트 예외만
    if (!(e instanceof ErrorEvent)) return
    reportClientError('runtime', e.error ?? e.message)
  })
  window.addEventListener('unhandledrejection', (e: PromiseRejectionEvent) => {
    reportClientError('promise', e.reason)
  })
  // Vite 가 미리 불러오기(preload)에 실패하면 이 이벤트를 window 에 쏜다 — 배포 직후 옛 번들의 전형
  window.addEventListener('vite:preloadError', (e: Event) => {
    const payload = (e as Event & { payload?: unknown }).payload
    reportClientError('chunk', payload ?? 'vite:preloadError')
  })
  // 탭을 닫거나 백그라운드로 갈 때 남은 것을 keepalive 로 내보낸다
  window.addEventListener('pagehide', () => flush(true))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush(true)
  })
}

/** 테스트 전용 — 모듈 상태를 처음으로 */
export const __resetClientErrorReporterForTest = (on = true) => {
  queue = []
  sent = 0
  seen.clear()
  if (timer) clearTimeout(timer)
  timer = null
  enabled = on
}

export const __queuedForTest = () => queue
