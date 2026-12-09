// 카카오 로그인 — 동의 화면으로 보내고, 돌아왔을 때 "내가 보낸 요청이 맞는지" 확인한다.
//
// 돌아오는 주소는 /oauth/kakao?code=…&state=… (해시 없음 — 카카오 콘솔에 등록하는 Redirect URI 는
// 해시를 가질 수 없다). index.html 의 인라인 스크립트가 이를 /#/oauth/kakao?code=… 로 바꿔 끼우고
// pages/Auth/KakaoCallback 이 받는다.
//
// SDK(utils/kakaoShare)는 쓰지 않는다 — 주소 하나로 보내면 되는 일에 SDK 로딩을 기다릴 이유가 없다.
import { safeStorage } from './safeStorage'

/** login: 로그인 화면에서 시작 · link: 계정 설정에서 "카카오 연결" */
export type KakaoIntent = 'login' | 'link'

const PENDING_KEY = 'kakao_oauth_pending'
/** 동의 화면에 머무를 수 있는 시간 — 넘으면 처음부터 다시 */
const PENDING_TTL_MS = 10 * 60 * 1000

/** 카카오 콘솔 > 카카오 로그인 > Redirect URI 에 등록하는 값과 글자 하나까지 같아야 한다 */
export const kakaoRedirectUri = (): string => `${window.location.origin}/oauth/kakao`

const randomState = (): string => {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * 카카오 동의 화면으로 이동한다.
 * state 는 sessionStorage 가 아니라 localStorage 에 둔다 — 폰에서 카카오톡 앱을 거쳐 돌아오면
 * 브라우저가 새 탭으로 여는 경우가 있어, 탭마다 따로인 sessionStorage 는 비어 있을 수 있다.
 */
export const startKakaoAuth = (intent: KakaoIntent, clientId: string): void => {
  const state = randomState()
  safeStorage.set(PENDING_KEY, JSON.stringify({ state, intent, at: Date.now() }))
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: kakaoRedirectUri(),
    state,
  })
  window.location.assign(`https://kauth.kakao.com/oauth/authorize?${params}`)
}

/**
 * 돌아온 state 가 내가 보낸 것이면 그때의 의도를 돌려주고 기록을 지운다(한 번만 쓴다).
 * 다르거나 없으면 null — 남이 만든 링크로 내 계정에 엉뚱한 카카오가 붙는 일을 막는다.
 */
export const consumeKakaoAuth = (state: string | null): KakaoIntent | null => {
  const raw = safeStorage.get(PENDING_KEY)
  safeStorage.remove(PENDING_KEY)
  if (!raw || !state) return null
  try {
    const pending = JSON.parse(raw) as { state?: string; intent?: string; at?: number }
    if (pending.state !== state) return null
    if (typeof pending.at !== 'number' || Date.now() - pending.at > PENDING_TTL_MS) return null
    return pending.intent === 'link' ? 'link' : 'login'
  } catch {
    return null
  }
}
