// 외부 로그인(카카오) API — 백엔드 app/api/v1/endpoints/social_auth.py
// 로그인·가입·기존 계정 연결은 토큰 없이 보내고(auth: false), 계정 설정의 연결·해제만 로그인이 필요하다.
import { isApiError, request } from './utils/request'
import type { ConsentPayload, LoginResponse } from './auth'

export interface SocialProviders {
  /** 설정이 없으면 null — 화면이 카카오 버튼을 감춘다 */
  kakao: { client_id: string } | null
}

/**
 * ok: 로그인됨(토큰 포함) · needs_signup: 처음 보는 카카오 계정(signup_token 으로 가입하거나 기존 아이디에 연결)
 * · pending: 가입은 됐지만 관리자 승인 대기
 */
export interface SocialLoginResult extends Partial<LoginResponse> {
  status: 'ok' | 'needs_signup' | 'pending'
  signup_token?: string | null
}

export interface SocialStatus {
  has_password: boolean
  kakao_enabled: boolean
  kakao_linked: boolean
}

/** 409·401 의 사유 헤더 — taken(남이 쓰는 카카오) · already_linked(내게 다른 카카오가 있음) · expired(인증 시간 초과) */
export type SocialReason = 'taken' | 'already_linked' | 'expired' | null

export const getSocialReason = (error: unknown): SocialReason => {
  if (!isApiError(error)) return null
  const reason = error.response?.headers.get('X-Social-Reason')
  return reason === 'taken' || reason === 'already_linked' || reason === 'expired' ? reason : null
}

export const getSocialProviders = (): Promise<SocialProviders> =>
  request<SocialProviders>('/auth/social/providers', { auth: false })

export const kakaoLogin = (code: string, redirectUri: string): Promise<SocialLoginResult> =>
  request<SocialLoginResult>('/auth/social/kakao/login', {
    method: 'POST',
    auth: false,
    json: { code, redirect_uri: redirectUri },
    errorMessage: 'SOCIAL_FAILED',
    ignoreServerDetail: true,
  })

/** 새로 가입 — 이름 규칙 위반·중복은 서버 문구(detail)를 그대로 보여준다 (회원가입 화면과 같은 방식) */
export const socialSignup = (
  signupToken: string,
  fullName: string,
  consent: ConsentPayload
): Promise<SocialLoginResult> =>
  request<SocialLoginResult>('/auth/social/signup', {
    method: 'POST',
    auth: false,
    json: { signup_token: signupToken, full_name: fullName, consent },
    errorMessage: 'SOCIAL_FAILED',
  })

/** 기존 아이디·비밀번호를 확인하고 그 계정에 연결 — 실패 응답은 로그인과 같다(401/403/429) */
export const socialLinkExisting = (
  signupToken: string,
  username: string,
  password: string
): Promise<SocialLoginResult> =>
  request<SocialLoginResult>('/auth/social/link-existing', {
    method: 'POST',
    auth: false,
    json: { signup_token: signupToken, username, password },
    errorMessage: 'SOCIAL_FAILED',
    ignoreServerDetail: true,
  })

export const getSocialStatus = (): Promise<SocialStatus> =>
  request<SocialStatus>('/auth/social/status', { auth: 'required' })

export const kakaoLink = (code: string, redirectUri: string): Promise<SocialStatus> =>
  request<SocialStatus>('/auth/social/kakao/link', {
    method: 'POST',
    auth: 'required',
    json: { code, redirect_uri: redirectUri },
    errorMessage: 'SOCIAL_FAILED',
    ignoreServerDetail: true,
  })

export const kakaoUnlink = (): Promise<SocialStatus> =>
  request<SocialStatus>('/auth/social/kakao', {
    method: 'DELETE',
    auth: 'required',
    errorMessage: 'SOCIAL_FAILED',
    ignoreServerDetail: true,
  })
