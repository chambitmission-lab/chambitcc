import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import type { ElectionDetail, ElectionSummary, GuestHome } from '../types/election'
import {
  GUEST_SPREAD_MS,
  GUEST_SPREAD_PATCHED_MS,
  applyGuestUpdate,
  guestDetailKey,
  guestHomeKey,
  patchHomeAfterVote,
} from './electionGuestLiveSync'

const summary = (id: number, over: Partial<ElectionSummary> = {}): ElectionSummary =>
  ({
    id,
    title: `선거 ${id}`,
    status: 'active',
    current_round_no: 1,
    current_round_status: 'open',
    voted_count: 10,
    voters_total: 600,
    has_voted: false,
    can_vote: true,
    ...over,
  }) as ElectionSummary

const detail = (over: Record<string, unknown> = {}): ElectionDetail =>
  ({
    id: 2,
    voted_count: 10,
    voters_total: 600,
    rounds: [{ id: 21, round_no: 1, status: 'open', voted_count: 10, voters_total: 600, result: null, ...over }],
  }) as unknown as ElectionDetail

const seed = (elections: ElectionSummary[], d?: ElectionDetail) => {
  const qc = new QueryClient()
  qc.setQueryData(guestHomeKey(), { assembly_title: '공동의회', elections } as GuestHome)
  if (d) qc.setQueryData(guestDetailKey(2), d)
  return qc
}

const event = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    election_id: 2,
    kind: 'ballot',
    round_no: 1,
    round_status: 'open',
    voted_count: 11,
    voters_total: 600,
    ...over,
  })

const home = (qc: QueryClient) => qc.getQueryData<GuestHome>(guestHomeKey())
const row = (qc: QueryClient, id = 2) => home(qc)?.elections.find((e) => e.id === id)

describe('applyGuestUpdate — 표가 들어옴(ballot)', () => {
  it('투표율만 캐시에서 고치고 다시 받지 않는다', () => {
    const qc = seed([summary(1), summary(2)], detail())
    expect(applyGuestUpdate(qc, event())).toBeNull()
    expect(home(qc)?.elections.map((e) => e.voted_count)).toEqual([10, 11])
    const d = qc.getQueryData<ElectionDetail>(guestDetailKey(2))
    expect(d?.voted_count).toBe(11)
    expect(d?.rounds[0].voted_count).toBe(11)
  })

  it('표 수가 그대로면 캐시를 새로 만들지 않는다(다시 그리지 않는다)', () => {
    const qc = seed([summary(2)], detail())
    const beforeHome = home(qc)
    const beforeDetail = qc.getQueryData(guestDetailKey(2))
    applyGuestUpdate(qc, event({ voted_count: 10 }))
    expect(home(qc)).toBe(beforeHome)
    expect(qc.getQueryData(guestDetailKey(2))).toBe(beforeDetail)
  })

  it('캐시가 다른 회차를 보고 있으면 건드리지 않는다', () => {
    const qc = seed([summary(2)], detail())
    applyGuestUpdate(qc, event({ round_no: 2 }))
    expect(row(qc)?.voted_count).toBe(10)
    expect(qc.getQueryData<ElectionDetail>(guestDetailKey(2))?.voted_count).toBe(10)
  })

  it('득표가 보이는(실시간 공개) 상세는 건드리지 않는다', () => {
    const qc = seed([summary(2)], detail({ result: { tallies: [] } }))
    applyGuestUpdate(qc, event())
    expect(qc.getQueryData<ElectionDetail>(guestDetailKey(2))?.voted_count).toBe(10)
  })
})

describe('applyGuestUpdate — 투표 시작·마감(state)', () => {
  it('새 회차가 열리면 대기 화면을 바로 투표할 수 있게 고치고, 다시 받기는 넉넉히 흩뜨린다', () => {
    const qc = seed([summary(2, { current_round_status: 'closed', has_voted: true, can_vote: false })])
    const spread = applyGuestUpdate(qc, event({ kind: 'state', round_no: 2, voted_count: 0 }))
    expect(spread).toBe(GUEST_SPREAD_PATCHED_MS)
    expect(row(qc)).toMatchObject({
      current_round_no: 2,
      current_round_status: 'open',
      has_voted: false,
      can_vote: true,
      voted_count: 0,
    })
  })

  it('첫 투표가 시작되면 준비 중이던 선거가 진행 중이 된다', () => {
    const qc = seed([summary(2, { status: 'draft', current_round_no: null, current_round_status: null, can_vote: false })])
    applyGuestUpdate(qc, event({ kind: 'state' }))
    expect(row(qc)).toMatchObject({ status: 'active', current_round_no: 1, can_vote: true })
  })

  it('마감되면 투표 버튼이 사라지고, 이미 한 투표 기록은 남는다', () => {
    const qc = seed([summary(2, { has_voted: true, can_vote: false })])
    applyGuestUpdate(qc, event({ kind: 'state', round_status: 'closed' }))
    expect(row(qc)).toMatchObject({ current_round_status: 'closed', has_voted: true, can_vote: false })
  })

  it('같은 회차가 다시 열려도(마감 취소) 이미 투표한 분에게 버튼을 주지 않는다', () => {
    const qc = seed([summary(2, { current_round_status: 'closed', has_voted: true, can_vote: false })])
    applyGuestUpdate(qc, event({ kind: 'state' }))
    expect(row(qc)).toMatchObject({ has_voted: true, can_vote: false })
  })

  it('목록에 없던 선거면 캐시는 그대로 두고 기본 창으로 다시 받는다', () => {
    const qc = seed([summary(1)])
    const before = home(qc)
    expect(applyGuestUpdate(qc, event({ kind: 'state', election_id: 99 }))).toBe(GUEST_SPREAD_MS)
    expect(home(qc)).toBe(before)
  })
})

describe('applyGuestUpdate — 읽을 수 없는 신호', () => {
  it('캐시는 그대로 두고 다시 받는다', () => {
    const qc = seed([summary(2)])
    const before = home(qc)
    expect(applyGuestUpdate(qc, '{깨진')).toBe(GUEST_SPREAD_MS)
    expect(home(qc)).toBe(before)
  })
})

describe('patchHomeAfterVote', () => {
  const voted = { id: 2, status: 'active', current_round_no: 1, current_round_status: 'open', voted_count: 11, voters_total: 600, has_voted: true, can_vote: false } as ElectionDetail

  it('투표 응답으로 그 선거 줄만 고친다', () => {
    const qc = seed([summary(1), summary(2)])
    expect(patchHomeAfterVote(qc, voted)).toBe(true)
    const home = qc.getQueryData<GuestHome>(guestHomeKey())!
    expect(home.elections[1]).toMatchObject({ has_voted: true, can_vote: false, voted_count: 11 })
    expect(home.elections[0]).toMatchObject({ has_voted: false, can_vote: true, voted_count: 10 })
  })

  it('캐시가 없거나 목록에 없는 선거면 고치지 않는다', () => {
    expect(patchHomeAfterVote(new QueryClient(), voted)).toBe(false)
    expect(patchHomeAfterVote(seed([summary(1)]), voted)).toBe(false)
  })

  it('무효화된 캐시는 건드리지 않는다 — 다시 받게 둔다', async () => {
    const qc = seed([summary(2)])
    await qc.invalidateQueries({ queryKey: guestHomeKey() })
    expect(patchHomeAfterVote(qc, voted)).toBe(false)
    expect(qc.getQueryData<GuestHome>(guestHomeKey())!.elections[0].has_voted).toBe(false)
  })
})
