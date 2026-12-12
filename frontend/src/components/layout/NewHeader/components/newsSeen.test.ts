// 소식 패널 배지 — 탭을 본 뒤에 올라온 글만 안 읽은 글
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isUnseen, newsSeen } from './newsSeen'

describe('newsSeen', () => {
  beforeEach(() => {
    const mem = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    })
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-12T10:00:00+09:00'))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('본 적 없는 탭은 전부 안 읽은 글, 본 뒤엔 그 뒤에 올라온 글만', () => {
    expect(newsSeen.get('bulletin')).toBeNull()
    expect(isUnseen(newsSeen.get('bulletin'), '2026-12-11T15:00:00')).toBe(true)
    newsSeen.mark('bulletin')
    const seen = newsSeen.get('bulletin')
    // 오프셋 없는 값은 KST 벽시계
    expect(isUnseen(seen, '2026-12-11T15:00:00')).toBe(false)
    expect(isUnseen(seen, '2026-12-12T09:59:00')).toBe(false)
    expect(isUnseen(seen, '2026-12-12T10:01:00')).toBe(true)
    expect(isUnseen(seen, '2026-12-12T01:30:00Z')).toBe(true)
    // 다른 탭은 그대로
    expect(newsSeen.get('notice')).toBeNull()
  })

  it('후보 중 가장 늦은 시각으로 보고, 날짜 전용 값은 건너뛴다', () => {
    newsSeen.mark('news')
    const seen = newsSeen.get('news')
    expect(isUnseen(seen, '2026-12-12T11:00:00', '2026-12-10T09:00:00')).toBe(true)
    expect(isUnseen(seen, '2026-12-13', '2026-12-11T09:00:00')).toBe(false)
    expect(isUnseen(seen, null, undefined)).toBe(false)
  })
})
