import { describe, expect, it } from 'vitest'
import { toggleSelection } from './useBallotSelection'

describe('toggleSelection — 투표용지에서 후보 누르기', () => {
  it('안 고른 후보를 누르면 고르고, 다시 누르면 뺀다', () => {
    expect(toggleSelection([1], 2, 3)).toEqual([1, 2])
    expect(toggleSelection([1, 2], 1, 3)).toEqual([2])
  })

  it('다 골랐으면 더 받지 않는다', () => {
    const full = [1, 2]
    expect(toggleSelection(full, 3, 2)).toBe(full)
  })

  it('한 명만 고르는 회차(찬반 포함)는 누르는 대로 바꿔 준다', () => {
    expect(toggleSelection([1], 2, 1)).toEqual([2])
    expect(toggleSelection([2], 2, 1)).toEqual([])
  })
})
