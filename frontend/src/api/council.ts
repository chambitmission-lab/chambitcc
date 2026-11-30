// 당회소식 API (council_meetings) — 목록·조회수는 공개, 나머지는 관리자.
import { API_V1 } from '../config/api'
import type { CouncilImportResult, CouncilMeeting, CouncilPayload } from '../types/council'
import { request, requestRaw } from './utils/request'

const BASE = `${API_V1}/council`

// ── 공개 ─────────────────────────────────────────────

export const fetchCouncil = (): Promise<CouncilMeeting[]> =>
  request<CouncilMeeting[]>(BASE, { errorMessage: '당회소식을 불러오지 못했습니다' })

/** 펼쳐 읽을 때 조회수 +1 — 실패해도 화면엔 영향 없다 */
export const countCouncilView = async (id: number): Promise<void> => {
  try {
    await requestRaw(`${BASE}/${id}/view`, { method: 'POST' })
  } catch {
    /* 조회수는 덤 */
  }
}

// ── 관리자 ───────────────────────────────────────────

export const fetchAdminCouncil = (): Promise<CouncilMeeting[]> =>
  request<CouncilMeeting[]>(`${BASE}/admin/all`, { errorMessage: '당회소식을 불러오지 못했습니다' })

export const createCouncil = (data: CouncilPayload): Promise<CouncilMeeting> =>
  request<CouncilMeeting>(BASE, { method: 'POST', json: data, errorMessage: '당회소식 등록에 실패했습니다' })

export const updateCouncil = (id: number, data: Partial<CouncilPayload>): Promise<CouncilMeeting> =>
  request<CouncilMeeting>(`${BASE}/${id}`, { method: 'PUT', json: data, errorMessage: '당회소식 수정에 실패했습니다' })

export const deleteCouncil = async (id: number): Promise<void> => {
  await requestRaw(`${BASE}/${id}`, { method: 'DELETE', errorMessage: '당회소식 삭제에 실패했습니다' })
}

export const importLegacyCouncil = (): Promise<CouncilImportResult> =>
  request<CouncilImportResult>(`${BASE}/admin/import-legacy`, {
    method: 'POST',
    errorMessage: '예전 홈페이지에서 가져오지 못했습니다',
  })
