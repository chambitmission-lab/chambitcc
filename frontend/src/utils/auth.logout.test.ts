// 로그아웃 — 어느 길로 나가든 이전 사용자의 데이터가 메모리 캐시에 남지 않는다.
// 남으면 persist 구독이 그것을 익명 키로 다시 저장해, 같은 기기의 다음 사람에게 복원된다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const order: string[] = []
vi.mock('../config/persister', () => ({
  clearAllPersistedCache: vi.fn(() => {
    order.push('persisted')
  }),
}))
vi.mock('./pushNotification', () => ({
  unsubscribeFromPushNotifications: vi.fn(() => Promise.resolve()),
}))

import { queryClient } from '../config/queryClient'
import { isUserScopedQuery, logout } from './auth'
import { tokenStore } from './tokenStore'

const PUBLIC_KEYS = [
  ['bible', 'books'],
  ['bible', 'chapter', 1, 1],
  ['bible', 'story-body', 'ep1'],
]
const USER_KEYS = [
  ['bookmark', 'chapter', 1, 1],
  ['profile', 'detail'],
  ['prayers', 'list'],
  ['bible', 'atlas-progress'],
  ['bible', 'story-progress'],
]

describe('logout', () => {
  beforeEach(() => {
    order.length = 0
    queryClient.clear()
    for (const key of [...PUBLIC_KEYS, ...USER_KEYS]) queryClient.setQueryData(key, { mine: true })
  })

  it('사용자 데이터는 지우고 공개 성경 본문만 남긴다', async () => {
    await logout()
    for (const key of USER_KEYS) expect(queryClient.getQueryData(key), key.join('/')).toBeUndefined()
    for (const key of PUBLIC_KEYS) expect(queryClient.getQueryData(key), key.join('/')).toBeDefined()
  })

  it('메모리를 먼저 비운 뒤 저장 캐시를 지운다', async () => {
    const removed = vi.spyOn(queryClient, 'removeQueries').mockImplementation(() => {
      order.push('memory')
    })
    await logout()
    removed.mockRestore()
    expect(order).toEqual(['memory', 'persisted'])
  })

  it('토큰도 지운다', async () => {
    tokenStore.setAccess('a')
    await logout()
    expect(tokenStore.getAccess()).toBeNull()
  })
})

describe('isUserScopedQuery', () => {
  it('성경 앞머리라도 진행 기록은 사용자 데이터다', () => {
    expect(isUserScopedQuery({ queryKey: ['bible', 'atlas-progress'] })).toBe(true)
    expect(isUserScopedQuery({ queryKey: ['bible', 'chapter', 1, 1] })).toBe(false)
    expect(isUserScopedQuery({ queryKey: ['notifications'] })).toBe(true)
  })
})
