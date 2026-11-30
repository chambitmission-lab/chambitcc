// 선거 실시간 신호(election_update) 한 건 — 모양·읽기·캐시에 표 수를 옮겨 적는 순수 함수.
//
// 회원 쪽(electionLiveSync, 로그인 알림 스트림)과 명단 투표 쪽(electionGuestLiveSync, 공동의회 채널)이
// 같은 신호를 받는다. 언제 다시 받을지는 양쪽이 다르게 정하고, 신호를 읽고 숫자를 옮기는 일만 여기서 함께 쓴다.
import type { ElectionDetail, ElectionRoundStatus } from '../types/election'

export interface ElectionUpdateEvent {
  election_id: number
  /** ballot = 표가 들어옴/빠짐, state = 회차 열림·마감 등. 옛 서버는 보내지 않는다 */
  kind?: 'ballot' | 'state'
  round_no: number | null
  round_status: ElectionRoundStatus | null
  voted_count: number
  voters_total: number
}

export const parseElectionUpdate = (raw: string): ElectionUpdateEvent | null => {
  try {
    const ev = JSON.parse(raw) as ElectionUpdateEvent
    return typeof ev?.election_id === 'number' ? ev : null
  } catch {
    return null
  }
}

interface VoteCounts {
  voted_count: number
  voters_total: number
}

export const sameCounts = (row: VoteCounts, ev: ElectionUpdateEvent): boolean =>
  row.voted_count === ev.voted_count && row.voters_total === ev.voters_total

/** 목록·현황판 줄이 신호와 같은 회차를 보고 있는가 */
export const sameRound = (
  row: { current_round_no?: number | null; current_round_status?: ElectionRoundStatus | null },
  ev: ElectionUpdateEvent,
): boolean => row.current_round_no === ev.round_no && row.current_round_status === ev.round_status

/** 선거 요약 줄들 중 신호의 선거만 표 수를 고친다 */
export const withVoteCounts = <T extends { id: number } & VoteCounts>(rows: T[], ev: ElectionUpdateEvent): T[] =>
  rows.map((e) => (e.id === ev.election_id ? { ...e, voted_count: ev.voted_count, voters_total: ev.voters_total } : e))

/** 선거 상세와 그 회차(roundId)의 표 수를 고친다 */
export const withRoundCounts = <T extends ElectionDetail>(detail: T, roundId: number, ev: ElectionUpdateEvent): T => ({
  ...detail,
  voted_count: ev.voted_count,
  voters_total: ev.voters_total,
  rounds: detail.rounds.map((r) =>
    r.id === roundId ? { ...r, voted_count: ev.voted_count, voters_total: ev.voters_total } : r,
  ),
})
