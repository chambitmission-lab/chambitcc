// 화면 건강(/admin/client-errors) — 백엔드 app/schemas/client_error.py 와 같은 꼴
export type ClientErrorKind = 'render' | 'runtime' | 'promise' | 'chunk'
export type ClientErrorStatus = 'open' | 'fixed' | 'ignored'

export interface CountItem {
  label: string
  count: number
}

export interface ClientErrorGroup {
  id: number
  kind: ClientErrorKind
  message: string
  stack: string | null
  status: ClientErrorStatus
  fixed_version: string | null
  handled_by_name: string | null
  total_count: number
  first_seen: string
  last_seen: string
  last_version: string | null
  window_count: number
  people: number
  pages: CountItem[]
  versions: CountItem[]
  browsers: CountItem[]
  affected_users: { id: number; name: string }[]
  sample_user_agent: string | null
  sample_viewport: string | null
}

export interface ClientErrorSummary {
  events_24h: number
  people_24h: number
  open_groups: number
  new_groups_24h: number
}

export interface ClientErrorAdminList {
  days: number
  summary: ClientErrorSummary
  items: ClientErrorGroup[]
}

export const CLIENT_ERROR_KIND_KO: Record<ClientErrorKind, string> = {
  render: '화면이 멈춤',
  runtime: '동작 중 오류',
  promise: '처리 중 오류',
  chunk: '새 버전 불러오기 실패',
}

/** 관리자가 읽는 한 줄 설명 — 개발 용어 대신 성도가 겪은 일로 */
export const CLIENT_ERROR_KIND_DESC: Record<ClientErrorKind, string> = {
  render: '성도 화면에 "문제가 발생했습니다"가 떴어요',
  runtime: '버튼·화면 일부가 안 움직였을 수 있어요',
  promise: '저장·불러오기 같은 일이 조용히 멈췄을 수 있어요',
  chunk: '배포 직후 옛 화면이 새 조각을 못 불러왔어요. 새로고침하면 대개 풀려요',
}

export const CLIENT_ERROR_STATUS_KO: Record<ClientErrorStatus, string> = {
  open: '살펴볼 것',
  fixed: '고쳤어요',
  ignored: '무시',
}

export const CLIENT_ERROR_STATUS_TONE: Record<ClientErrorStatus, string> = {
  open: 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200',
  fixed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200',
  ignored: 'bg-gray-100 text-gray-600 dark:bg-white/[0.08] dark:text-white/60',
}
