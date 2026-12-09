// 로그인 실패 안내 — 아이디 로그인(Login)과 카카오 기존 계정 연결(KakaoCallback)이 같이 쓴다.
// 백엔드 detail 문구는 한국어/영어로 고정되어 있으므로 그대로 노출하지 않고,
// 현재 선택된 언어에 맞는 번역 메시지로 바꿔서 보여준다.
import { getAuthReason, getLoginRemaining } from '../../api/auth'
import { isApiError } from '../../api/utils/request'
import type { useLanguage } from '../../contexts/LanguageContext'

type Translate = ReturnType<typeof useLanguage>['t']

export interface LoginErrorNotice {
  message: string
  /** 승인 대기는 "기다리면 되는 상태"라 경고가 아닌 안내 톤 */
  tone: 'error' | 'info'
}

export const loginErrorNotice = (error: unknown, t: Translate): LoginErrorNotice => {
  if (isApiError(error, 401)) {
    let message = t('loginInvalidCredentials')
    const remaining = getLoginRemaining(error)
    if (remaining !== null) {
      message += ' ' + t('loginRemainingAttempts').replace('{count}', String(remaining))
    }
    return { message, tone: 'error' }
  }
  // 403은 사유가 여러 개(승인 대기 / 거절 / 잠김 / 정지)라 X-Auth-Reason 헤더로 구분한다
  if (isApiError(error, 403)) {
    const reason = getAuthReason(error)
    return {
      message: t(
        reason === 'pending_approval'
          ? 'loginPendingApproval'
          : reason === 'rejected'
            ? 'loginRejectedAccount'
            : reason === 'locked'
              ? 'loginLockedAccount'
              : 'loginInactiveAccount',
      ),
      tone: reason === 'pending_approval' ? 'info' : 'error',
    }
  }
  // 같은 IP 의 실패가 10분 20회를 넘김 (백엔드 login_failure_limiter)
  if (isApiError(error, 429)) return { message: t('loginTooManyAttempts'), tone: 'error' }
  return { message: t('loginFailed'), tone: 'error' }
}
