// 인증 API — 로그인·회원가입은 토큰 없이 보내는 유일한 요청들이라 auth: false 를 명시한다
import { isApiError, request } from './utils/request'

export interface LoginResponse {
  access_token: string
  refresh_token?: string
  username?: string
  full_name?: string
  avatar_url?: string | null
  is_pastor?: boolean
}

/** 가입 동의 — 화면이 보여 준 약관 버전과 체크한 항목 (백엔드 app/core/consent.py) */
export interface ConsentPayload {
  version: string
  items: string[]
}

export interface RegisterPayload {
  username: string
  password: string
  full_name: string | null
  consent: ConsentPayload
}

export interface RegisterResponse {
  approval_status?: 'pending' | 'approved' | string
  [key: string]: unknown
}

export interface SignupPolicy {
  require_approval: boolean
}

/** 로그인 사유 코드 — 403 일 때 백엔드가 X-Auth-Reason 헤더로 구분해 준다 */
export type AuthReason = 'pending_approval' | 'rejected' | 'locked' | 'inactive' | null

/**
 * 로그인. 백엔드 detail 문구는 언어가 고정돼 있어 화면에서 status/reason 으로
 * 번역 메시지를 고르므로, 서버 문구는 버리고 상태 코드만 전달한다.
 */
export const login = (username: string, password: string): Promise<LoginResponse> => {
  const form = new URLSearchParams()
  form.append('username', username)
  form.append('password', password)
  return request<LoginResponse>('/auth/login', {
    method: 'POST',
    auth: false,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
    errorMessage: 'LOGIN_FAILED',
    ignoreServerDetail: true,
  })
}

/** 403 응답의 사유 헤더. 로그인 에러가 아니면 null */
export const getAuthReason = (error: unknown): AuthReason => {
  if (!isApiError(error, 403)) return null
  const reason = error.response?.headers.get('X-Auth-Reason')
  if (reason === 'pending_approval' || reason === 'rejected' || reason === 'locked') return reason
  return 'inactive'
}

/** 401(비밀번호 틀림) 응답의 남은 시도 횟수 — 이만큼 더 틀리면 로그인이 잠긴다. 모르면 null */
export const getLoginRemaining = (error: unknown): number | null => {
  if (!isApiError(error, 401)) return null
  const raw = error.response?.headers.get('X-Login-Remaining')
  const n = raw == null ? NaN : Number(raw)
  return Number.isFinite(n) ? n : null
}

export const register = (payload: RegisterPayload): Promise<RegisterResponse> =>
  request<RegisterResponse>('/auth/register', {
    method: 'POST',
    auth: false,
    json: payload,
    errorMessage: 'REGISTER_FAILED',
  })

export const getSignupPolicy = (): Promise<SignupPolicy> =>
  request<SignupPolicy>('/auth/signup-policy', { auth: false })

/** 기존 회원 재동의 — 약관 도입 전 가입했거나 약관이 바뀌었을 때 (ConsentGate) */
export const agreeConsent = (consent: ConsentPayload): Promise<{ consent_needed: boolean }> =>
  request<{ consent_needed: boolean }>('/auth/consent', {
    method: 'POST',
    auth: 'required',
    json: consent,
    errorMessage: 'CONSENT_FAILED',
  })

/** 본인 등불 레벨 맞추기 — 프로필에서 계산한 레벨(0~10)을 서버에 둬 남의 피드·댓글 사진 후광에 쓴다 */
export const syncGlowLevel = (level: number): Promise<{ level: number }> =>
  request<{ level: number }>('/auth/me/glow-level', {
    method: 'PUT',
    auth: 'required',
    json: { level },
    errorMessage: 'GLOW_LEVEL_SYNC_FAILED',
  })
