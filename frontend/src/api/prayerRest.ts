// 기도멍(창가) — "지금 함께 깨어 있는 사람" 수 + 말 없이 오가는 신호
//
// 서버는 숫자와 신호만 안다. 창가 화면에서 쓴 기도 글은 이 API 를 포함해 어디로도 보내지 않는다.
// 신호 셋(올려드렸다·불빛을 건넸다·불을 켜두고 갔다)에도 글·이름은 실리지 않는다.
import { request, requestRaw } from './utils/request'

export interface RestPresence {
  /** 지금 기도멍 화면에 머무는 사람 수 */
  total: number
  /** total 에 내가 들어있는지 (하트비트 응답은 true, 비로그인 조회는 false) */
  me_included: boolean
  /** 오늘 밤(지난 12시간) 이 창가에서 올라간 기도 수 */
  offers?: number
  /** 먼저 다녀간 사람이 켜두고 간 불 수(내가 켠 불은 빼고) */
  kept?: number
}

/** SSE `prayer_rest` — 머무는 사람에게만 온다 */
export type RestSignal =
  | { kind: 'offer'; offers?: number }
  | { kind: 'bless' }
  /** 누가 들어오거나 나갔다 — 나를 포함한 지금 사람 수 */
  | { kind: 'presence'; total: number }

export const sendRestHeartbeat = (): Promise<RestPresence> =>
  request<RestPresence>('/prayer-rest/presence', {
    method: 'POST',
    auth: 'required',
    errorMessage: '함께 머무는 자리를 알리지 못했습니다',
  })

export const getRestPresence = (): Promise<RestPresence> =>
  request<RestPresence>('/prayer-rest/presence', {
    auth: false,
    errorMessage: '함께 머무는 사람 수를 불러오지 못했습니다',
  })

/** 떠나기 — 탭이 닫히는 순간에도 나가야 하므로 keepalive */
export const leaveRest = (): Promise<void> =>
  requestRaw('/prayer-rest/presence', {
    method: 'DELETE',
    auth: 'required',
    keepalive: true,
    errorMessage: '떠남을 알리지 못했습니다',
  }).then(() => undefined)

/** 올려드렸다는 신호만 — 글은 보내지 않는다. 오늘 밤 몇 번째 기도인지 돌려준다 */
export const sendRestOffer = (): Promise<{ count: number }> =>
  request<{ count: number }>('/prayer-rest/offer', {
    method: 'POST',
    auth: 'required',
    errorMessage: '올려드림을 알리지 못했습니다',
  })

/** 건너편 창에 불빛 건네기 — 받는 사람은 서버가 무작위로 고른다(서로 모른다) */
export const sendRestBless = (): Promise<{ delivered: boolean }> =>
  request<{ delivered: boolean }>('/prayer-rest/bless', {
    method: 'POST',
    auth: 'required',
    errorMessage: '불빛을 건네지 못했습니다',
  })

/** 다음 사람을 위해 불 켜두고 가기 — 나가는 길이라 keepalive */
export const leaveRestLight = (): Promise<void> =>
  requestRaw('/prayer-rest/light', {
    method: 'POST',
    auth: 'required',
    keepalive: true,
    errorMessage: '불을 켜두지 못했습니다',
  }).then(() => undefined)
