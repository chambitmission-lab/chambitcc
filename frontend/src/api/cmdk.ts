// ⌘K 메뉴 찾기 — "지금 참빛에서 많이 찾는" 순위와, 팔레트에서 연 항목 보내기.
// 보내기는 이동과 동시에 일어나 응답을 기다리지 않는다(keepalive) — 토큰 갱신·재시도 대기열도 타지 않는다.
// 사람 수만 세려고 기기마다 임의 값 하나를 둔다(계정은 붙이지 않는다).
import { API_V1 } from '../config/api'
import { safeStorage } from '../utils/safeStorage'
import { request } from './utils/request'

export type CmdkKind = 'page' | 'ref' | 'verse' | 'sermon'

export interface CmdkPopularItem {
  rank: number
  key: string
  kind: CmdkKind
  label: string
  people: number
  trend: 'up' | 'down' | 'same' | 'new'
  delta: number
}

const BASE = `${API_V1}/cmdk`
const VISITOR_KEY = 'chambit:cmdk-visitor'

const visitorId = (): string => {
  const saved = safeStorage.get(VISITOR_KEY)
  if (saved) return saved
  const id =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  safeStorage.set(VISITOR_KEY, id)
  return id
}

export const fetchCmdkPopular = async (): Promise<CmdkPopularItem[]> =>
  (await request<{ items: CmdkPopularItem[] }>(`${BASE}/popular`, { auth: false })).items ?? []

export const sendCmdkOpen = (item: { key: string; kind: CmdkKind; label: string }) => {
  try {
    void fetch(`${BASE}/opens`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...item, label: item.label.slice(0, 120), visitor: visitorId() }),
    }).catch(() => {})
  } catch {
    // 순위 재료일 뿐 — 실패해도 성도 화면엔 아무 일 없다
  }
}
