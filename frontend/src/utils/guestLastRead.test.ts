import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getGuestLastRead, saveGuestLastRead } from './guestLastRead'

describe('비로그인 이어 읽기 자리', () => {
  const store = new Map<string, string>()
  beforeEach(() => {
    store.clear()
    vi.stubGlobal('window', { localStorage: fake })
    vi.stubGlobal('localStorage', fake)
  })
  const fake = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  }

  it('저장한 장을 돌려주고, 없으면 null', () => {
    expect(getGuestLastRead()).toBeNull()
    saveGuestLastRead(41, 3)
    expect(getGuestLastRead()).toEqual({ book: 41, chapter: 3 })
  })

  it('깨진 값은 없는 것으로 본다', () => {
    for (const bad of ['{', 'null', '{"book":70,"chapter":1}', '{"book":"41","chapter":3}']) {
      store.set('guest-last-read', bad)
      expect(getGuestLastRead()).toBeNull()
    }
  })
})
