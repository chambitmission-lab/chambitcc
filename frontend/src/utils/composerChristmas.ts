import { useSyncExternalStore } from 'react'
import { computeAdventStart } from './churchCalendar'

/**
 * 홈(PC) 기도 작성 카드 성탄 장식 기간 — 대림절 첫 주일 ~ 12월 25일(성탄일까지. /news·/groups 는 12/31).
 * 개발·확인용: localStorage 'composer-xmas-preview' = 'on' | 'off' 로 기간과 상관없이 켜고 끈다.
 * 2026-12-18 시안 A2+M3 확정(dev/composer-xmas — 적용 후 정리, git 기록).
 */
export const isComposerChristmasSeason = (now: Date = new Date()): boolean => {
  try {
    const v = localStorage.getItem('composer-xmas-preview')
    if (v === 'on') return true
    if (v === 'off') return false
  } catch {
    /* 저장소 막힘 — 날짜로만 정한다 */
  }
  const y = now.getFullYear()
  const start = computeAdventStart(y)
  const end = new Date(y, 11, 25, 23, 59, 59)
  return now >= start && now <= end
}

// ── 장식 청크 ─────────────────────────────────────────
// 그 기간에만 받는다. React.lazy + Suspense 대신 받은 모듈을 들고 있다가 바로 건넨다(/groups 와 같은 방식) —
// 이미 받아 있으면 카드 첫 렌더에 장식이 같이 뜬다.
export type ComposerXmasModule = typeof import('../pages/Home/christmas/ComposerChristmas')

let mod: ComposerXmasModule | null = null
let pending: Promise<ComposerXmasModule | null> | null = null
const listeners = new Set<() => void>()

export const loadComposerXmas = (): Promise<ComposerXmasModule | null> => {
  if (mod) return Promise.resolve(mod)
  if (!pending) {
    pending = import('../pages/Home/christmas/ComposerChristmas').then(
      (m) => {
        mod = m
        listeners.forEach((fn) => fn())
        return m
      },
      () => {
        pending = null
        return null
      },
    )
  }
  return pending
}

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/** 받아 둔 장식 모듈 — 기간이 아니거나 아직 안 왔으면 null(오는 순간 다시 그린다) */
export const useComposerXmas = (): ComposerXmasModule | null => {
  const m = useSyncExternalStore(subscribe, () => mod)
  return m
}
