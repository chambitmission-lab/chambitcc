import { useSyncExternalStore } from 'react'
import { computeAdventStart } from './churchCalendar'
import giftsImg from '../assets/hero/xmas-gifts.webp'
import treeImg from '../assets/news/xmas-tree.webp'

/**
 * /groups 성탄 장식 기간 — /news 와 같게 대림절 첫 주일 ~ 12월 31일.
 * 개발·확인용: localStorage 'groups-xmas-preview' = 'on' | 'off' 로 기간과 상관없이 켜고 끈다.
 * 시안: dev/groups-xmas?v=a3〔시안 화면은 2026-12-18 정리 — git 기록〕
 */
export const isGroupsChristmasSeason = (now: Date = new Date()): boolean => {
  try {
    const v = localStorage.getItem('groups-xmas-preview')
    if (v === 'on') return true
    if (v === 'off') return false
  } catch {
    /* 저장소 막힘 — 날짜로만 정한다 */
  }
  const y = now.getFullYear()
  const start = computeAdventStart(y)
  const end = new Date(y, 11, 31, 23, 59, 59)
  return now >= start && now <= end
}

// ── 장식 청크 받기 ──────────────────────────────────────
// 예전엔 화면 청크(MyGroups)가 평가된 뒤에야 장식 청크를, 장식 청크가 평가된 뒤에야 트리·선물 그림을 불러
// 세 단계로 줄을 섰고, 장식을 React.lazy + Suspense 로 꽂아 청크가 이미 와 있어도 목록이 먼저 그려진 뒤
// 장식이 따로(되살림 지연까지 얹혀) 붙었다. 이제 화면 청크·장식 청크·그림을 한꺼번에 부르고,
// 받은 모듈을 여기 들고 있다가 화면이 그릴 때 바로 건넨다 — 목록과 장식이 같은 커밋에 뜬다.
export type GroupsXmasModule = typeof import('../pages/Groups/christmas/GroupsChristmas')

let xmasModule: GroupsXmasModule | null = null
let xmasPending: Promise<GroupsXmasModule | null> | null = null
const xmasListeners = new Set<() => void>()

/** 장식 청크와 트리·선물 그림을 함께 받는다. 여러 번 불러도 요청은 한 번, 실패는 삼키고 다음 호출에 다시 시도한다 */
export const loadGroupsXmas = (): Promise<GroupsXmasModule | null> => {
  if (xmasModule) return Promise.resolve(xmasModule)
  if (!xmasPending) {
    // 그림은 청크를 기다리지 않고 나란히 — 받아서 디코드까지 해 둔다(트리가 한 박자 늦게 붙지 않게)
    if (typeof Image !== 'undefined') {
      for (const src of [treeImg, giftsImg]) {
        const img = new Image()
        img.src = src
        void img.decode?.().catch(() => undefined)
      }
    }
    xmasPending = import('../pages/Groups/christmas/GroupsChristmas').then(
      (m) => {
        xmasModule = m
        xmasListeners.forEach((fn) => fn())
        return m
      },
      () => {
        xmasPending = null
        return null
      },
    )
  }
  return xmasPending
}

const subscribeXmas = (fn: () => void) => {
  xmasListeners.add(fn)
  return () => {
    xmasListeners.delete(fn)
  }
}

/** 받아 둔 장식 모듈 — 아직이면 null(오는 순간 다시 그린다). Suspense 를 거치지 않아 이미 받았으면 첫 렌더에 바로 그려진다 */
export const useGroupsXmas = (enabled: boolean): GroupsXmasModule | null => {
  const m = useSyncExternalStore(subscribeXmas, () => xmasModule)
  return enabled ? m : null
}
