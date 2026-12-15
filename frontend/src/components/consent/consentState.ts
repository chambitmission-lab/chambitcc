// 동의 체크 상태 — 항목은 전부 필수라 '다 찼는가' 하나만 본다
import { CONSENT_KEYS, type ConsentKey } from '../../content/legal/legal'

export type ConsentState = Record<ConsentKey, boolean>

export const emptyConsent = (): ConsentState =>
  Object.fromEntries(CONSENT_KEYS.map((k) => [k, false])) as ConsentState

export const allAgreed = (state: ConsentState) => CONSENT_KEYS.every((k) => state[k])
