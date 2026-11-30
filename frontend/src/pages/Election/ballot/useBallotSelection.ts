// 투표용지에서 고르는 일 — 고른 후보와 "제출 전 확인 창"의 상태만 맡는다(요청·화면은 모른다).
import { useState } from 'react'

/** 후보를 누를 때의 다음 선택. 한 명만 고르는 회차는 누르는 대로 바꾸고, 다 찼으면 더 받지 않는다 */
export const toggleSelection = (prev: number[], candidateId: number, max: number): number[] => {
  if (prev.includes(candidateId)) return prev.filter((x) => x !== candidateId)
  if (max === 1) return [candidateId]
  return prev.length >= max ? prev : [...prev, candidateId]
}

/** 확인 창이 묻는 것 — 고른 후보로 투표 / 기권 표 */
export type BallotConfirmKind = 'vote' | 'abstain'

export const useBallotSelection = (openRoundId: number | undefined, max: number) => {
  const [selected, setSelected] = useState<number[]>([])
  const [confirm, setConfirm] = useState<BallotConfirmKind | null>(null)

  // 회차가 바뀌면(1차 → 2차) 앞 회차에서 고르던 선택을 비운다 — 렌더 중 상태 조정(effect 불필요)
  const [selectedFor, setSelectedFor] = useState(openRoundId)
  if (selectedFor !== openRoundId) {
    setSelectedFor(openRoundId)
    setSelected([])
    setConfirm(null) // 확인 창을 띄운 채 회차가 닫혔다가 다음 회차가 열려도 저절로 뜨지 않게
  }

  return {
    selected,
    confirm,
    toggle: (candidateId: number) => setSelected((prev) => toggleSelection(prev, candidateId, max)),
    /** 고른 후보로 투표할지 묻는다 — 열린 회차가 없거나 아무도 안 골랐으면 묻지 않는다 */
    askVote: () => {
      if (openRoundId != null && selected.length) setConfirm('vote')
    },
    askAbstain: () => {
      if (openRoundId != null) setConfirm('abstain')
    },
    cancelConfirm: () => setConfirm(null),
    /** 제출이 끝났다 — 선택과 확인 창을 비운다 */
    clear: () => {
      setConfirm(null)
      setSelected([])
    },
  }
}
