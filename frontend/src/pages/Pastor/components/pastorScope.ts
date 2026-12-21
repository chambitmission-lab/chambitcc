// 목회자 화면 범위(내 교구 | 전체) — 고른 값은 세션 메모리에만 둔다(목양 정보는 저장소에 남기지 않는 규칙과 같은 결).
// 한 화면에서 바꾸면 홈·돌봄 레이더·명부·비서가 같은 범위로 열린다. 고르기 전엔 'auto' — 서버 기본
// (배정 있는 교역자 = 내 교구, 담임목사·배정 없는 교역자 = 전체).
import { useSyncExternalStore } from 'react'
import type { PastorScopeKey } from '../../../hooks/queryKeys'
import type { ScopeMode } from '../../../api/pastor'

let choice: ScopeMode | null = null
const listeners = new Set<() => void>()

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export const setPastorScope = (mode: ScopeMode) => {
  choice = mode
  listeners.forEach(fn => fn())
}

/** 훅 밖(선요청)에서 — 화면 useQuery 와 같은 키를 데우도록 */
export const pastorScopeNow = (): PastorScopeKey => choice ?? 'auto'

/** 지금 범위 키 — 쿼리 키·요청 꼬리에 그대로 쓴다 */
export const usePastorScope = (): PastorScopeKey => useSyncExternalStore(subscribe, () => choice ?? 'auto')
