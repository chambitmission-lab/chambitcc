// 공지사항 API
import type { Notification, NotificationsResponse, CreateNotificationRequest, UpdateNotificationRequest } from '../types/notification'

import { request, requestRaw, type UntypedJson } from './utils/request'

/**
 * 공지사항 목록 조회 (페이지네이션)
 * 로그인 시 읽음 상태 및 unread_count 포함
 */
export const getNotifications = async (params?: {
  page?: number
  limit?: number
  /** true 면 개인 알림을 빼고 전체 공지만 — /news 공지 아카이브용 */
  announcementsOnly?: boolean
}): Promise<NotificationsResponse> => {


  const query = new URLSearchParams()
  if (params?.page) query.set('page', String(params.page))
  if (params?.limit) query.set('limit', String(params.limit))
  if (params?.announcementsOnly) query.set('announcements_only', 'true')
  const qs = query.toString()

  const data = await request<UntypedJson>(`/notifications${qs ? `?${qs}` : ''}`, { errorMessage: '공지사항을 불러오는데 실패했습니다' })

  return {
    notifications: data.notifications ?? [],
    total: data.total ?? 0,
    unread_count: data.unread_count ?? 0,
    unread_notice_count: data.unread_notice_count ?? null,
    unread_personal_count: data.unread_personal_count ?? null,
    page: data.page ?? params?.page ?? 1,
    has_next: data.has_next ?? false,
  }
}

/**
 * 공지사항 관리 목록 (관리자 전용)
 *
 * 공개용 목록과 달리 비공개 공지까지 포함하고, 개인 알림(기도 응답·타임캡슐 등
 * 시스템이 사용자별로 만든 알림)은 제외한다 — 관리 화면에서 남의 알림을
 * 수정·삭제하는 일이 없도록.
 */
export const getAdminNotifications = async (params?: {
  page?: number
  limit?: number
}): Promise<NotificationsResponse> => {
  const query = new URLSearchParams()
  if (params?.page) query.set('page', String(params.page))
  if (params?.limit) query.set('limit', String(params.limit))
  const qs = query.toString()

  const data = await request<UntypedJson>(`/notifications/admin${qs ? `?${qs}` : ''}`, { errorMessage: '공지사항을 불러오는데 실패했습니다' })

  return {
    notifications: data.notifications ?? [],
    total: data.total ?? 0,
    unread_count: 0,
    unread_notice_count: null,
    unread_personal_count: null,
    page: data.page ?? params?.page ?? 1,
    has_next: data.has_next ?? false,
  }
}

/**
 * 홈 팝업 공지 조회 (최신순, 최대 5건)
 * 로그인/비로그인 모두 조회 가능 — 로그인 시 is_read 포함
 */
export const getPopupNotifications = async (): Promise<Notification[]> => {
  const data = await request<UntypedJson>('/notifications/popups', { errorMessage: '팝업 공지를 불러오는데 실패했습니다' })
  return Array.isArray(data) ? data : []
}

/**
 * 공지 이미지 업로드 (관리자). multipart/form-data.
 * 업로드만 수행하고, 반환된 URL은 공지 생성/수정 시 image_url로 저장한다.
 */
export const uploadNotificationImage = async (file: File): Promise<string> => {
  const formData = new FormData()
  formData.append('file', file)

  const data = await request<UntypedJson>('/notifications/upload-image', {
    method: 'POST',
    body: formData,
    errorMessage: '이미지 업로드에 실패했습니다',
  })
  return data.url as string
}

/** 포스터에서 읽어 낸 공지 초안 — 저장된 것이 아니라 작성 화면에 채워 넣을 값 */
export interface NoticePosterDraft {
  title: string
  content: string
  /** 행사 마지막 날(YYYY-MM-DD) — 팝업 종료일 제안. 날짜를 못 찾으면 null */
  ends_on: string | null
}

/** AI 응답이 한없이 늦어지면 '읽는 중…'에 갇힌다 — 서버(50초)보다 조금 길게 기다리고 끊는다 */
const POSTER_READ_TIMEOUT_MS = 60_000

/**
 * 포스터 이미지에서 공지 제목·본문 초안 읽기 (관리자, Gemini).
 * 등록은 하지 않는다 — 관리자가 확인하고 고친 뒤 직접 저장한다.
 * signal: 작성 창을 닫거나 이미지를 지우면 기다리던 요청도 함께 끊는다
 */
export const readNotificationPoster = async (file: File, signal?: AbortSignal): Promise<NoticePosterDraft> => {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), POSTER_READ_TIMEOUT_MS)
  const abortFromOuter = () => controller.abort(signal?.reason)
  if (signal?.aborted) abortFromOuter()
  else signal?.addEventListener('abort', abortFromOuter, { once: true })

  const formData = new FormData()
  formData.append('file', file)
  try {
    const data = await request<UntypedJson>('/notifications/read-poster', {
      method: 'POST',
      body: formData,
      signal: controller.signal,
      errorMessage: '포스터 내용을 읽지 못했습니다',
    })
    return {
      title: typeof data.title === 'string' ? data.title : '',
      content: typeof data.content === 'string' ? data.content : '',
      ends_on: typeof data.ends_on === 'string' ? data.ends_on : null,
    }
  } finally {
    window.clearTimeout(timer)
    signal?.removeEventListener('abort', abortFromOuter)
  }
}

/**
 * 알림 읽음 처리 (로그인 필수)
 */
export const markAsRead = async (id: number): Promise<void> => {
  await requestRaw(`/notifications/${id}/read`, {
    method: 'POST',
    auth: 'required',
    errorMessage: '읽음 처리에 실패했습니다',
  })
}

/**
 * 모든 알림 읽음 처리 (로그인 필수)
 */
export const markAllAsRead = async (): Promise<void> => {
  await requestRaw('/notifications/read-all', {
    method: 'POST',
    auth: 'required',
    errorMessage: '읽음 처리에 실패했습니다',
  })
}

/**
 * 내 개인 알림 삭제 (로그인 필수) — 전체 공지는 서버가 404 로 막는다
 */
export const deleteMyNotification = async (id: number): Promise<void> => {
  await requestRaw(`/notifications/${id}/mine`, {
    method: 'DELETE',
    auth: 'required',
    errorMessage: '알림을 삭제하지 못했습니다',
  })
}

/**
 * 내 개인 알림 모두 삭제 (로그인 필수) — 전체 공지는 남는다
 */
export const deleteAllMyNotifications = async (): Promise<void> => {
  await requestRaw('/notifications/mine', {
    method: 'DELETE',
    auth: 'required',
    errorMessage: '알림을 삭제하지 못했습니다',
  })
}

/**
 * 공지사항 생성 (관리자 전용)
 */
export const createNotification = async (data: CreateNotificationRequest): Promise<Notification> => {
  return request<Notification>('/notifications', {
    method: 'POST',
    json: data,
    errorMessage: '공지사항 생성에 실패했습니다',
  })
}

/**
 * 공지사항 수정 (관리자 전용)
 */
export const updateNotification = async (id: number, data: UpdateNotificationRequest): Promise<Notification> => {
  return request<Notification>(`/notifications/${id}`, {
    method: 'PUT',
    json: data,
    errorMessage: '공지사항 수정에 실패했습니다',
  })
}

/**
 * 공지사항 삭제 (관리자 전용)
 */
export const deleteNotification = async (id: number): Promise<void> => {
  await requestRaw(`/notifications/${id}`, { method: 'DELETE', errorMessage: '공지사항 삭제에 실패했습니다' })
}
