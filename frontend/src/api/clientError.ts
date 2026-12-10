// 화면 건강 API (client_error_groups) — 관리자 전용. 보내기는 utils/clientErrorReporter 가 직접 한다
// (보고가 토큰 갱신·재시도·요청 대기열을 타면 고장 난 화면에서 더 엉킨다).
import { API_V1 } from '../config/api'
import type { ClientErrorAdminList, ClientErrorGroup, ClientErrorStatus } from '../types/clientError'
import { request, requestRaw } from './utils/request'

const BASE = `${API_V1}/client-errors`

export const fetchClientErrors = (days: number): Promise<ClientErrorAdminList> =>
  request<ClientErrorAdminList>(`${BASE}/admin`, { query: { days }, errorMessage: '화면 오류를 불러오지 못했어요' })

export const updateClientError = (id: number, status: ClientErrorStatus): Promise<ClientErrorGroup> =>
  request<ClientErrorGroup>(`${BASE}/admin/${id}`, { method: 'PATCH', json: { status }, errorMessage: '저장하지 못했어요' })

export const deleteClientError = async (id: number): Promise<void> => {
  await requestRaw(`${BASE}/admin/${id}`, { method: 'DELETE', errorMessage: '삭제하지 못했어요' })
}
