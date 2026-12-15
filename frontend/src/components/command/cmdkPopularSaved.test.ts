// "많이 찾는" 순위 — 응답이 없을 때 그릴 마지막 순위 저장과, 매달린 요청 끊기
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchCmdkPopular, readSavedCmdkPopular } from '../../api/cmdk'

const item = (rank: number, key: string) => ({ rank, key, kind: 'page', label: key, count: 3, trend: 'new', delta: 0 })
const ok = (items: unknown[]) => new Response(JSON.stringify({ items }), { status: 200, headers: { 'Content-Type': 'application/json' } })

describe('많이 찾는 순위 — 마지막으로 받은 순위', () => {
  beforeEach(() => {
    // 테스트 환경(node)엔 저장소가 없다 — 메모리로 흉내 낸다
    const mem = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    })
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('받은 순위를 저장해 두고, 다음에 응답이 없어도 읽을 수 있다', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ok([item(1, '/bible'), item(2, '/news')])))
    expect(readSavedCmdkPopular()).toBeUndefined()
    await fetchCmdkPopular()
    expect(readSavedCmdkPopular()?.map((x) => x.key)).toEqual(['/bible', '/news'])
  })

  it('빈 순위는 저장된 순위를 덮지 않고, 7일 지난 순위·깨진 값은 버린다', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ok([item(1, '/bible')])))
    await fetchCmdkPopular()
    vi.stubGlobal('fetch', vi.fn(async () => ok([])))
    await fetchCmdkPopular()
    expect(readSavedCmdkPopular()).toHaveLength(1)
    vi.advanceTimersByTime(1000 * 60 * 60 * 24 * 7 + 1)
    expect(readSavedCmdkPopular()).toBeUndefined()
    localStorage.setItem('chambit:cmdk-popular', JSON.stringify({ at: Date.now(), items: [{ key: 'https://evil.example' }, 3] }))
    expect(readSavedCmdkPopular()).toBeUndefined()
  })

  it('다른 날 받은 순위는 순서만 쓰고 오르내림은 뗀다', async () => {
    vi.setSystemTime(new Date('2026-12-14T12:00:00+09:00'))
    vi.stubGlobal('fetch', vi.fn(async () => ok([
      { ...item(1, '/bible'), trend: 'up', delta: 2, prev_rank: 3 },
      { ...item(2, '/news'), trend: 'down', delta: 1, prev_rank: 1 },
    ])))
    await fetchCmdkPopular()
    expect(readSavedCmdkPopular()?.map((x) => x.trend)).toEqual(['up', 'down'])
    vi.setSystemTime(new Date('2026-12-15T08:00:00+09:00'))
    const next = readSavedCmdkPopular()
    expect(next?.map((x) => x.key)).toEqual(['/bible', '/news'])
    expect(next?.map((x) => [x.trend, x.delta, x.prev_rank])).toEqual([['same', 0, undefined], ['same', 0, undefined]])
  })

  it('8초 동안 답이 없으면 요청을 끊는다', async () => {
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
    })))
    const pending = fetchCmdkPopular()
    const failed = expect(pending).rejects.toThrow()
    await vi.advanceTimersByTimeAsync(8000)
    await failed
  })
})
