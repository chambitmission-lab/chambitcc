// 교구 담당 · 인수인계 — 배정은 담임목사·관리자만(서버가 403), 심방 내용은 쓴 사람이 골라 넘긴 것만
import type { VisitKind } from './roster'
import { pastorDelete, pastorGet, pastorSend } from './_http'

/** 화면 범위 — 'mine' 내 교구 · 'all' 전체. 응답마다 실려 와 토글을 그린다 */
export type ScopeMode = 'mine' | 'all'

export interface PastorScope {
  mode: ScopeMode
  /** 내가 맡은 교구 이름들 */
  parishes: string[]
  /** 맡은 교구가 있어 '내 교구'로 볼 수 있는지 */
  available: boolean
}

export interface ParishPastor {
  user_id: number
  name: string
  avatar_url: string | null
  church_title: string | null
}

export interface ParishRow {
  name: string
  member_count: number
  pastors: ParishPastor[]
  /** 조직표 '담당' 줄과 이름이 맞는 교역자 — 저장 전 제안 */
  suggested_ids: number[]
}

export interface ParishOverview {
  can_assign: boolean
  me_id: number
  mine: string[]
  parishes: ParishRow[]
  pastors: ParishPastor[]
  member_total: number
  unassigned_count: number
  /** 교구가 비었지만 기도제목 카드에 교구가 적힌 성도 수 */
  card_fill_count: number
}

export interface HandoverItem {
  id: number
  member_user_id: number
  member_name: string | null
  member_avatar_url: string | null
  parish: string | null
  visit_date: string
  kind: VisitKind
  summary: string | null
  follow_up: string | null
  follow_up_date: string | null
  follow_up_open: boolean
  shared: Array<{ handover_id: number; to_user_id: number; to_name: string | null; acknowledged: boolean }>
}

export interface ParishSheet {
  member_count: number
  in_care: Array<{ member_user_id: number; member_name: string | null; kind: string; label: string; started_on: string }>
  long_unvisited_count: number
  quiet_visit_days: number
}

export interface HandoverPrepare {
  parish: string | null
  sheet: ParishSheet | null
  items: HandoverItem[]
}

export interface HandoverInboxItem {
  id: number
  from_name: string | null
  note: string | null
  acknowledged: boolean
  created_at: string | null
  visit: Omit<HandoverItem, 'shared'>
}

export interface HandoverInbox {
  unread: number
  items: HandoverInboxItem[]
}

export const fetchParishOverview = (): Promise<ParishOverview> =>
  pastorGet('/pastor/parishes', '교구 정보를 불러오지 못했습니다')

export const assignParish = (parish: string, pastorUserIds: number[]): Promise<ParishOverview> =>
  pastorSend('/pastor/parishes/assign', 'PUT', { parish, pastor_user_ids: pastorUserIds }, '교구 배정을 저장하지 못했습니다')

export const fillParishFromCards = (): Promise<ParishOverview & { filled: number }> =>
  pastorSend('/pastor/parishes/fill-from-cards', 'POST', {}, '기도제목 카드로 교구를 채우지 못했습니다')

export const fetchHandoverPrepare = (parish: string | null): Promise<HandoverPrepare> =>
  pastorGet(
    `/pastor/handover/prepare${parish ? `?parish=${encodeURIComponent(parish)}` : ''}`,
    '넘길 기록을 불러오지 못했습니다',
  )

export const createHandover = (body: { to_user_id: number; visit_ids: number[]; note?: string }): Promise<{ created: number; skipped: number }> =>
  pastorSend('/pastor/handover', 'POST', body, '인수인계를 저장하지 못했습니다')

export const fetchHandoverInbox = (): Promise<HandoverInbox> =>
  pastorGet('/pastor/handover/inbox', '넘겨받은 기록을 불러오지 못했습니다')

export const ackHandover = (id: number): Promise<void> =>
  pastorSend(`/pastor/handover/${id}/ack`, 'POST', {}, '확인 표시를 하지 못했습니다')

export const cancelHandover = (id: number): Promise<void> =>
  pastorDelete(`/pastor/handover/${id}`, '넘긴 기록을 거두지 못했습니다')

/** 범위 쿼리 꼬리 — 'auto' 면 서버가 기본(담임목사·배정 없음 = 전체)을 고른다 */
export const scopeQuery = (scope: ScopeMode | 'auto', lead: '?' | '&' = '?'): string =>
  scope === 'auto' ? '' : `${lead}scope=${scope}`
