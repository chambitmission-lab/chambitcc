// 의견 보내기 API (app_feedbacks) — 보내기·내 의견은 로그인한 성도, 나머지는 관리자.
import { API_V1 } from '../config/api'
import type {
  Feedback,
  FeedbackAdminItem,
  FeedbackAdminList,
  FeedbackAdminPatch,
  FeedbackCreatePayload,
} from '../types/feedback'
import { request, requestRaw } from './utils/request'

const BASE = `${API_V1}/feedback`

// ── 성도 ─────────────────────────────────────────────

export const sendFeedback = (data: FeedbackCreatePayload): Promise<Feedback> =>
  request<Feedback>(BASE, { method: 'POST', json: data, auth: 'required', errorMessage: '의견을 보내지 못했어요' })

export const fetchMyFeedback = (): Promise<Feedback[]> =>
  request<Feedback[]>(`${BASE}/me`, { auth: 'required', errorMessage: '보낸 의견을 불러오지 못했어요' })

/** 사진 한 장 올리기 — URL 은 보내기 요청에 실어 저장한다 */
export const uploadFeedbackImage = async (file: Blob, filename: string): Promise<string> => {
  const formData = new FormData()
  formData.append('file', file, filename)
  const body = await request<{ url: string }>(`${BASE}/upload-image`, {
    method: 'POST',
    body: formData,
    auth: 'required',
    errorMessage: '사진을 올리지 못했어요',
  })
  return body.url
}

// ── 관리자 ───────────────────────────────────────────

export const fetchAdminFeedback = (): Promise<FeedbackAdminList> =>
  request<FeedbackAdminList>(`${BASE}/admin`, { errorMessage: '의견을 불러오지 못했어요' })

export const updateAdminFeedback = (id: number, data: FeedbackAdminPatch): Promise<FeedbackAdminItem> =>
  request<FeedbackAdminItem>(`${BASE}/admin/${id}`, { method: 'PATCH', json: data, errorMessage: '저장하지 못했어요' })

export const deleteAdminFeedback = async (id: number): Promise<void> => {
  await requestRaw(`${BASE}/admin/${id}`, { method: 'DELETE', errorMessage: '삭제하지 못했어요' })
}
