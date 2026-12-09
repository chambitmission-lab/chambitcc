// 명단 투표 실시간 신호(공동의회 채널의 election_update) → react-query 캐시.
//
// 캐시만 고치고, 서버에 다시 물을지는 "몇 ms 안에 흩뜨려 받으라"는 값으로 돌려준다 — 타이머는
// 부르는 쪽(hooks/electionGuest/live.ts)이 건다. 600명이 같은 순간 다시 받으면 한 프로세스 서버에 몰린다.
//   - kind 'state'(투표 시작·마감): 신호에 실린 회차·상태로 대기 화면을 바로 고치고, 정확한 값
//     (종이 용지를 받은 분의 can_vote 등)은 넉넉히(45초) 흩뜨려 다시 받는다.
//     로컬 부하 시험에서 2.5초 창은 p50 13초, 6초 창은 p95 0.37초였지만, 운영 서버 실측(2026-12-09)은
//     조회 처리량이 초당 10~15건이라 600명 × 6초(초당 100건)도 넘친다 — 45초면 초당 13건쯤이다.
//     버튼은 이미 바뀌어 있어 늦어지는 건 확인용 조회뿐이고, 투표 화면은 들어갈 때 따로 받는다(staleTime 5초).
//     그 사이 종이 용지를 받은 분에게 '투표하기'가 보일 수 있으나 서버가 거절한다.
//   - kind 'ballot'(표가 들어옴): 투표율만 캐시에서 고친다(요청 0).
import type { QueryClient, QueryKey } from '@tanstack/react-query'
import type { ElectionDetail, GuestHome } from '../types/election'
import {
  parseElectionUpdate,
  sameCounts,
  sameRound,
  withRoundCounts,
  withVoteCounts,
  type ElectionUpdateEvent,
} from './electionLiveEvent'

export const GUEST_ALL_KEY = ['election-guest'] as const
export const guestHomeKey = (): QueryKey => [...GUEST_ALL_KEY, 'home']
export const guestDetailKey = (id: number): QueryKey => [...GUEST_ALL_KEY, 'detail', id]

/** 다시 받기를 흩뜨리는 창 — 기본, 그리고 화면을 이미 고쳐 둔 뒤의 넉넉한 창 */
export const GUEST_SPREAD_MS = 2500
export const GUEST_SPREAD_PATCHED_MS = 45_000

/** 투표 시작·마감 신호로 대기 화면을 바로 고친다 — 서버에 다시 묻지 않고도 버튼이 즉시 바뀐다.
 *  목록에 없던 선거면 false */
const patchHomeState = (qc: QueryClient, ev: ElectionUpdateEvent): boolean => {
  let known = false
  qc.setQueryData<GuestHome>(guestHomeKey(), (old) => {
    const row = old?.elections.find((e) => e.id === ev.election_id)
    if (!old || !row || ev.round_no == null) return old
    known = true
    const newRound = ev.round_no !== row.current_round_no
    const open = ev.round_status === 'open'
    return {
      ...old,
      elections: old.elections.map((e) =>
        e.id !== ev.election_id
          ? e
          : {
              ...e,
              status: open ? 'active' : e.status,
              current_round_no: ev.round_no,
              current_round_status: ev.round_status,
              voted_count: ev.voted_count,
              voters_total: ev.voters_total,
              has_voted: newRound ? false : e.has_voted,
              paper_issued: newRound ? false : e.paper_issued,
              can_vote: open && (newRound || e.can_vote),
            },
      ),
    }
  })
  return known
}

/** 표 한 장 — 같은 회차를 보고 있는 캐시의 투표율만 고친다. 어긋나 있으면 그대로 둔다(안전망 폴링이 맞춘다) */
const patchTurnout = (qc: QueryClient, ev: ElectionUpdateEvent): void => {
  qc.setQueryData<GuestHome>(guestHomeKey(), (old) => {
    const row = old?.elections.find((e) => e.id === ev.election_id)
    if (!old || !row || !sameRound(row, ev) || sameCounts(row, ev)) return old
    return { ...old, elections: withVoteCounts(old.elections, ev) }
  })
  qc.setQueryData<ElectionDetail>(guestDetailKey(ev.election_id), (old) => {
    const last = old?.rounds[old.rounds.length - 1]
    if (!old || !last || last.round_no !== ev.round_no || last.status !== ev.round_status) return old
    // 진행 중인데 득표가 보인다 = 실시간 공개. 득표는 신호에 없으니 건드리지 않는다
    if (last.result || sameCounts(last, ev)) return old
    return withRoundCounts(old, last.id, ev)
  })
}

/**
 * 신호 한 건을 캐시에 적용한다.
 * @returns 이 시간(ms) 안에 흩뜨려 다시 받을 것 — 다시 받을 필요가 없으면 null
 */
export const applyGuestUpdate = (qc: QueryClient, raw: string): number | null => {
  const ev = parseElectionUpdate(raw)
  if (!ev) return GUEST_SPREAD_MS // 읽을 수 없는 신호 — 무엇이 바뀌었는지 모르니 다시 받는다
  if (ev.kind !== 'ballot') return patchHomeState(qc, ev) ? GUEST_SPREAD_PATCHED_MS : GUEST_SPREAD_MS
  patchTurnout(qc, ev)
  return null
}

/**
 * 내 투표가 끝났다 — 대기 화면의 그 선거 줄을 투표 응답(요약 필드가 다 들어 있다)으로 고친다.
 * 예전엔 투표마다 /guest/home 을 다시 받았다(600명 × 선거 수만큼, 가장 몰리는 순간에).
 * @returns 고쳤으면 true. 캐시가 없거나 그 줄이 없거나, 다시 받는 중(곧 옛 값이 덮어쓸 수 있다)이면
 *          false — 부르는 쪽이 예전처럼 다시 받는다
 */
export const patchHomeAfterVote = (qc: QueryClient, result: ElectionDetail): boolean => {
  const state = qc.getQueryState<GuestHome>(guestHomeKey())
  if (!state?.data || state.isInvalidated || state.fetchStatus === 'fetching') return false
  if (!state.data.elections.some((e) => e.id === result.id)) return false
  qc.setQueryData<GuestHome>(guestHomeKey(), (old) =>
    old && {
      ...old,
      elections: old.elections.map((e) =>
        e.id !== result.id
          ? e
          : {
              ...e,
              status: result.status,
              current_round_no: result.current_round_no,
              current_round_status: result.current_round_status,
              voted_count: result.voted_count,
              voters_total: result.voters_total,
              has_voted: result.has_voted,
              paper_issued: result.paper_issued,
              can_vote: result.can_vote,
            },
      ),
    },
  )
  return true
}
