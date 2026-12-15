// 회원가입 첫 걸음에서 동의한 것을 카카오 가입 화면까지 이어 준다.
// 가입 화면에서 동의 → '카카오로 시작' → 돌아온 KakaoCallback 이 같은 약관에 또 체크하게 하지 않는다.
// 같은 탭에서만(sessionStorage), 같은 약관 버전일 때만 이어진다.
import { CONSENT_KEYS, CONSENT_VERSION } from '../../content/legal/legal'
import { emptyConsent, type ConsentState } from '../../components/consent/consentState'

const KEY = 'signup_consent_version'

export const rememberSignupConsent = () => {
  try {
    sessionStorage.setItem(KEY, CONSENT_VERSION)
  } catch {
    /* 저장이 막힌 브라우저 — 카카오 화면에서 한 번 더 체크하면 된다 */
  }
}

export const initialSignupConsent = (): ConsentState => {
  try {
    if (sessionStorage.getItem(KEY) === CONSENT_VERSION) {
      return Object.fromEntries(CONSENT_KEYS.map((k) => [k, true])) as ConsentState
    }
  } catch {
    /* 무시 */
  }
  return emptyConsent()
}
