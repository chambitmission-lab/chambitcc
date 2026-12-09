// 선거 한 건이 지금 어느 단계인지 — 목록(ElectionList)과 "다음 차례"(ElectionDesk)가 같이 쓴다.
import type { ElectionSummary } from '../../../../types/election'

export type Phase = 'live' | 'wait' | 'settle' | 'draft' | 'done'

export const phaseOf = (e: ElectionSummary): Phase => {
  if (e.status === 'finished') return 'done'
  if (e.current_round_status === 'open') return 'live'
  if (!e.current_round_no) return 'draft'
  return (e.elected_count ?? 0) >= e.seats ? 'settle' : 'wait'
}

/** 한글 상태 — LIVE 같은 영어 금지 */
export const PHASE_LABEL: Record<Phase, (e: ElectionSummary) => string> = {
  live: () => '투표 중',
  wait: (e) => `${(e.current_round_no ?? 0) + 1}차 준비`,
  settle: () => '마무리',
  draft: () => '준비 중',
  done: () => '끝남',
}

export const mainAction = (phase: Phase, e: ElectionSummary): string => {
  if (phase === 'live') return '현황판 열기'
  if (phase === 'wait') return `${(e.current_round_no ?? 0) + 1}차 시작하기`
  if (phase === 'settle') return '선거 마치기'
  if (phase === 'draft') return '투표 시작하기'
  return '결과 보기'
}
