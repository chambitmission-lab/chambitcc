// 선거 SSE(election_update) → react-query 캐시 동기화
//
// 표 한 장마다 선거인 전원이 상세를 다시 받으면 요청이 (선거인 수)² 로 불어난다 —
// 200명이 몇 분 안에 투표하면 수만 건. 그래서 이벤트에 실려 오는 값으로 나눠 처리한다.
//   - kind 'ballot' (표가 들어옴/빠짐): 성도 화면에서 바뀌는 건 투표율뿐이라 캐시의
//     voted_count·voters_total 만 고친다(요청 0). 득표가 보이는 화면(실시간 공개·관리자
//     현황판)만 다시 받되, 몰아서 받도록 스로틀한다.
//   - 그 밖(회차 열림·마감·선거 수정): 드문 일이지만 접속한 회원 전원에게 같은 순간에 온다.
//     관리 화면을 쓰는 기기는 바로, 성도 화면은 몇 초 안에 흩뜨려 다시 받는다 — 한 프로세스
//     서버에 로그인 요청 수백 개가 한 박자에 몰리지 않게(명단 투표 쪽 electionGuestLiveSync 와 같은 이유).
//   - kind 가 없는 옛 서버: 예전처럼 다시 받되 스로틀만 건다(utils/invalidateThrottled).
//
// 키는 hooks/useElections.ts 의 electionKeys 와 같은 리터럴이다 — 그쪽이
// notificationStream 을 import 하므로 여기서 되가져오면 순환한다.
import type { QueryClient, QueryKey } from '@tanstack/react-query'
import type { AssemblyBoard, ElectionDetail, ElectionSummary } from '../types/election'
import {
  parseElectionUpdate,
  sameCounts,
  sameRound,
  withRoundCounts,
  withVoteCounts,
  type ElectionUpdateEvent,
} from './electionLiveEvent'
import { invalidateThrottled } from './invalidateThrottled'

const ALL: QueryKey = ['elections']
const LIST_KEYS: QueryKey[] = [
  ['elections', 'list'],
  ['elections', 'admin'],
]
/** 공동의회 현황판 탭 — ['elections', 'assembly-board', 공동의회 id] 들의 앞머리 */
const BOARDS: QueryKey = ['elections', 'assembly-board']
const detailKey = (id: number): QueryKey => ['elections', 'detail', id]
const adminDetailKey = (id: number): QueryKey => ['elections', 'admin-detail', id]

/** 이미 무효화된 캐시는 건드리지 않는다 — setQueryData 가 무효 표시를 지워 버린다 */
const patchable = (qc: QueryClient, queryKey: QueryKey): boolean => {
  const state = qc.getQueryState(queryKey)
  return !!state?.data && !state.isInvalidated
}

const patchList = (qc: QueryClient, queryKey: QueryKey, ev: ElectionUpdateEvent): void => {
  if (!patchable(qc, queryKey)) return
  const list = qc.getQueryData<ElectionSummary[]>(queryKey)
  const row = list?.find((e) => e.id === ev.election_id)
  if (!row) return
  if (!sameRound(row, ev)) {
    // 캐시가 다른 회차를 보고 있다 — 신호를 놓친 것이니 통째로 다시 받는다
    void qc.invalidateQueries({ queryKey })
    return
  }
  if (sameCounts(row, ev)) return
  qc.setQueryData<ElectionSummary[]>(queryKey, (old) => old && withVoteCounts(old, ev))
}

const patchDetail = (qc: QueryClient, ev: ElectionUpdateEvent): void => {
  const queryKey = detailKey(ev.election_id)
  if (!patchable(qc, queryKey)) return
  const detail = qc.getQueryData<ElectionDetail>(queryKey)
  const last = detail?.rounds[detail.rounds.length - 1]
  if (!detail || !last || last.round_no !== ev.round_no || last.status !== ev.round_status) {
    void qc.invalidateQueries({ queryKey })
    return
  }
  if (last.result) {
    // 진행 중인데 득표가 보인다 = 실시간 공개 선거. 득표는 이벤트에 없으니 다시 받는다
    invalidateThrottled(qc, queryKey)
    return
  }
  if (sameCounts(last, ev)) return
  qc.setQueryData<ElectionDetail>(queryKey, (old) => old && withRoundCounts(old, last.id, ev))
}

/** 공동의회 현황판 탭(소속 선거 요약 묶음) — 목록과 같은 방식으로 투표 수만 고친다(요청 0).
 * 예전엔 이 캐시를 15초 폴링으로만 맞췄다. 종이 표·최근 흐름은 이벤트에 없어 폴링 안전망이 채운다. */
const patchBoards = (qc: QueryClient, ev: ElectionUpdateEvent): void => {
  for (const [queryKey, board] of qc.getQueriesData<AssemblyBoard>({ queryKey: BOARDS })) {
    const row = board?.elections.find((e) => e.id === ev.election_id)
    if (!row || !patchable(qc, queryKey)) continue
    if (!sameRound(row, ev)) {
      void qc.invalidateQueries({ queryKey })
      continue
    }
    if (sameCounts(row, ev)) continue
    qc.setQueryData<AssemblyBoard>(queryKey, (old) => old && { ...old, elections: withVoteCounts(old.elections, ev) })
  }
}

/** 성도 화면이 회차 열림·마감 뒤 다시 받기를 흩뜨리는 창.
 * 운영 서버 실측(2026-12-09)으로 조회 처리량이 초당 10~15건이라 2.5초 창은 회원 300명에 초당 120건이 몰렸다.
 * 명단 투표의 넉넉한 창(GUEST_SPREAD_PATCHED_MS)과 같은 6초로 둔다 — 투표 버튼은 평균 3초 뒤에 바뀐다. */
export const MEMBER_SPREAD_MS = 6000

/** 성도 화면이 쓰는 캐시 — 이 밖의 선거 캐시(관리 목록·현황판·명부·운영 기록…)가 있으면 관리 기기다 */
const VOTER_SCOPES = new Set(['list', 'detail'])
const isDeskDevice = (qc: QueryClient): boolean =>
  qc
    .getQueryCache()
    .findAll({ queryKey: ALL })
    .some((q) => !VOTER_SCOPES.has(String(q.queryKey[1])))

let spreadTimer: ReturnType<typeof setTimeout> | null = null

/** 회차 열림·마감·선거 수정 — 관리 기기는 바로, 성도 기기는 흩뜨려서 전부 다시 받는다 */
const refetchAfterStateChange = (qc: QueryClient): void => {
  if (isDeskDevice(qc)) {
    void qc.invalidateQueries({ queryKey: ALL })
    return
  }
  if (spreadTimer) return // 이미 예약됐다 — 그때 받는 값이 이 신호까지 담는다
  spreadTimer = setTimeout(() => {
    spreadTimer = null
    void qc.invalidateQueries({ queryKey: ALL })
  }, Math.random() * MEMBER_SPREAD_MS)
}

export const applyElectionUpdate = (qc: QueryClient, raw: string): void => {
  const ev = parseElectionUpdate(raw)
  if (!ev || !ev.kind) {
    invalidateThrottled(qc, ALL)
    return
  }
  if (ev.kind !== 'ballot') {
    refetchAfterStateChange(qc)
    return
  }
  for (const key of LIST_KEYS) patchList(qc, key, ev)
  patchBoards(qc, ev)
  patchDetail(qc, ev)
  // 현황판은 득표·선거인별 투표 여부·종이 표까지 바뀐다 — 다시 받되 몰아서.
  // 표 수가 이미 같으면 내가 방금 넣은 종이 표의 되울림이다(응답으로 캐시를 맞춰 둔 상태).
  const board = qc.getQueryData<ElectionDetail>(adminDetailKey(ev.election_id))
  const boardRound = board?.rounds[board.rounds.length - 1]
  const echoed =
    boardRound?.round_no === ev.round_no &&
    boardRound?.status === ev.round_status &&
    boardRound?.voted_count === ev.voted_count
  if (!echoed) invalidateThrottled(qc, adminDetailKey(ev.election_id))
}
