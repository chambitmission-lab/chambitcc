// 명단 투표 React Query 훅 — 성도(입장권) 쪽과 관리자(명단·입장 화면·안내 데스크) 쪽.
//
// 실시간: 명단 투표자는 로그인 알림 스트림이 없으므로 공동의회 채널 하나(/elections/guest/stream)를 따로 듣는다.
//   - kind 'state'(투표 시작·마감): 신호에 실린 회차·상태로 대기 화면을 바로 고치고, 정확한 값은 사람마다
//     0~6초 흩뜨려 다시 받는다(600명이 같은 순간 받으면 한 프로세스 서버에 몰린다 — 부하 시험 결과).
//   - kind 'ballot'(표가 들어옴): 투표율만 캐시에서 고친다(요청 0).
//   - 끊기면 지수 백오프로 다시 붙고, 그동안은 15초 폴링이 안전망이다.
// 입장권이 풀리면(데스크 '입장 풀기') 서버가 403 → 입장권을 지우고 입장 화면으로 돌아간다.
import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { API_V1 } from '../config/api'
import { streamSSE } from '../api/sse'
import {
  VOTE_PASS_HEADER,
  cancelGuestPaper,
  castGuestVote,
  getEntryScreen,
  getGuestElection,
  getGuestHome,
  getGuestRoster,
  issueGuestPaper,
  resetGuestEntry,
  saveGuestRoster,
  setEntryOpen,
} from '../api/electionGuest'
import type { BulkResult, ElectionDetail, GuestHome, GuestRoster, GuestRow } from '../types/election'
import { isApiError } from '../api/utils/request'
import { votePass } from '../utils/votePass'
import { electionKeys } from './useElections'
import type { MutationFeedback } from './mutationFeedback'

export const guestKeys = {
  all: ['election-guest'] as const,
  home: () => [...guestKeys.all, 'home'] as const,
  detail: (id: number) => [...guestKeys.all, 'detail', id] as const,
  roster: (assemblyId: number) => [...electionKeys.all, 'guest-roster', assemblyId] as const,
  entry: (assemblyId: number) => [...electionKeys.all, 'entry', assemblyId] as const,
}

/** 입장권이 풀렸는지(403) — 화면은 입장권을 지우고 입장 화면으로 돌아간다 */
export const isPassRevoked = (error: unknown): boolean => isApiError(error, 403)

// ── 실시간 ────────────────────────────────────────────────────────────

let streamConnected = false

interface GuestUpdate {
  election_id: number
  kind?: 'ballot' | 'state'
  round_no: number | null
  round_status: string | null
  voted_count: number
  voters_total: number
}

const spreadInvalidate = (qc: QueryClient, windowMs = 2500) => {
  // 같은 순간 600명이 다시 받지 않게 흩뜨린다
  window.setTimeout(() => void qc.invalidateQueries({ queryKey: guestKeys.all }), Math.random() * windowMs)
}

/** 투표 시작·마감 신호로 대기 화면을 바로 고친다 — 서버에 다시 묻지 않고도 버튼이 즉시 바뀐다.
 *  정확한 값(종이 용지를 받은 분의 can_vote 등)은 뒤이어 흩뜨린 조회가 맞춘다. 목록에 없던 선거면 false */
const patchHomeState = (qc: QueryClient, ev: GuestUpdate): boolean => {
  let known = false
  qc.setQueryData<GuestHome>(guestKeys.home(), (old) => {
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
              current_round_status: ev.round_status as GuestHome['elections'][number]['current_round_status'],
              voted_count: ev.voted_count,
              voters_total: ev.voters_total,
              has_voted: newRound ? false : e.has_voted,
              can_vote: open && (newRound || e.can_vote),
            }
      ),
    }
  })
  return known
}

const applyGuestUpdate = (qc: QueryClient, raw: string) => {
  let ev: GuestUpdate
  try {
    ev = JSON.parse(raw) as GuestUpdate
  } catch {
    return
  }
  if (ev.kind !== 'ballot') {
    // 화면은 바로 바꾸고, 다시 받기는 넉넉히(6초) 흩뜨린다 — 600명 부하 시험에서 2.5초 창은 한 프로세스에 몰렸다
    spreadInvalidate(qc, patchHomeState(qc, ev) ? 6000 : 2500)
    return
  }
  qc.setQueryData<GuestHome>(guestKeys.home(), (old) => {
    if (!old) return old
    const row = old.elections.find((e) => e.id === ev.election_id)
    if (!row || row.current_round_no !== ev.round_no || row.current_round_status !== ev.round_status) return old
    return {
      ...old,
      elections: old.elections.map((e) =>
        e.id === ev.election_id ? { ...e, voted_count: ev.voted_count, voters_total: ev.voters_total } : e,
      ),
    }
  })
  qc.setQueryData<ElectionDetail>(guestKeys.detail(ev.election_id), (old) => {
    const last = old?.rounds[old.rounds.length - 1]
    if (!old || !last || last.round_no !== ev.round_no || last.status !== ev.round_status || last.result) return old
    return {
      ...old,
      voted_count: ev.voted_count,
      voters_total: ev.voters_total,
      rounds: old.rounds.map((r) =>
        r.id === last.id ? { ...r, voted_count: ev.voted_count, voters_total: ev.voters_total } : r,
      ),
    }
  })
}

/** 입장한 휴대폰이 공동의회 채널을 듣는다 — 화면이 떠 있는 동안만 */
export const useGuestLive = (enabled: boolean) => {
  const qc = useQueryClient()
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    let retryMs = 3000
    let stopped = false
    let everConnected = false
    // LTE 로 투표한다 — 화면을 껐다 켜거나 기지국이 바뀌면 연결이 끊긴다. 다시 보이는 순간 기다리지 않고
    // 바로 붙고(기다리던 백오프를 깨운다), 그동안 놓친 상태도 맞춘다
    let wake: (() => void) | null = null
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      retryMs = 3000
      wake?.()
      void qc.invalidateQueries({ queryKey: guestKeys.all })
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)

    const loop = async () => {
      while (!stopped) {
        const pass = votePass.get()
        if (!pass) return
        try {
          await streamSSE(
            `${API_V1}/elections/guest/stream`,
            { signal: controller.signal, anonymous: true, headers: { [VOTE_PASS_HEADER]: pass.token } },
            (event, data) => {
              if (event === 'connected') {
                streamConnected = true
                retryMs = 3000
                // 끊긴 사이 놓친 신호가 있을 수 있다 — 다시 붙으면 한 번 맞춘다
                if (everConnected) spreadInvalidate(qc)
                everConnected = true
              } else if (event === 'election_update') {
                applyGuestUpdate(qc, data)
              } else if (event === 'resync') {
                spreadInvalidate(qc)
              }
            },
          )
        } catch {
          if (controller.signal.aborted) return
        }
        streamConnected = false
        if (stopped) return
        await new Promise<void>((r) => {
          const id = window.setTimeout(r, Math.round(retryMs * (0.5 + Math.random())))
          wake = () => {
            window.clearTimeout(id)
            r()
          }
        })
        wake = null
        // 투표 중엔 오래 기다리면 안 된다 — 최대 15초 (그 사이는 15초 폴링이 안전망)
        retryMs = Math.min(retryMs * 2, 15_000)
      }
    }
    void loop()
    return () => {
      stopped = true
      streamConnected = false
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onVisible)
      wake?.()
      controller.abort()
    }
  }, [enabled, qc])
}

const safetyPoll = () => (streamConnected ? 1000 * 60 * 2 : 1000 * 15)

// ── 성도 ──────────────────────────────────────────────────────────────

export const useGuestHome = (enabled: boolean) =>
  useQuery({
    queryKey: guestKeys.home(),
    queryFn: getGuestHome,
    enabled,
    staleTime: 1000 * 5,
    refetchInterval: safetyPoll,
    refetchIntervalInBackground: false,
    retry: (count, error) => !isPassRevoked(error) && count < 2,
  })

export const useGuestElection = (id: number, enabled: boolean) =>
  useQuery({
    queryKey: guestKeys.detail(id),
    queryFn: () => getGuestElection(id),
    enabled: enabled && id > 0,
    staleTime: 1000 * 5,
    refetchInterval: safetyPoll,
    refetchIntervalInBackground: false,
    retry: (count, error) => !isPassRevoked(error) && !isApiError(error, 404) && count < 2,
  })

type GuestVoteVars = { id: number; candidateIds: number[]; abstain?: boolean }

export const useCastGuestVote = (feedback?: MutationFeedback<ElectionDetail, GuestVoteVars>) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, candidateIds, abstain }: GuestVoteVars) => castGuestVote(id, candidateIds, abstain),
    onSuccess: (result, variables) => {
      qc.setQueryData(guestKeys.detail(variables.id), result)
      void qc.invalidateQueries({ queryKey: guestKeys.home() })
      feedback?.onSuccess?.(result, variables)
    },
    onError: (error: Error, variables) => {
      void qc.invalidateQueries({ queryKey: guestKeys.detail(variables.id) })
      feedback?.onError?.(error, variables)
    },
  })
}

// ── 관리자·선관위원 ───────────────────────────────────────────────────

/** 명단·안내 데스크 — live 면 투표 중 10초마다 (입장·투표 여부가 바뀐다) */
export const useGuestRoster = (assemblyId: number, live = false) =>
  useQuery({
    queryKey: guestKeys.roster(assemblyId),
    queryFn: () => getGuestRoster(assemblyId),
    enabled: assemblyId > 0,
    staleTime: 0,
    refetchInterval: live ? 1000 * 10 : false,
    refetchIntervalInBackground: false,
  })

type SaveRosterVars = { assemblyId: number; rows: GuestRow[] }

/** 명단 올리기 — 새 공동의회는 만든 뒤에야 id 가 생기므로 id 를 변수로 받는다 */
export const useSaveGuestRoster = (feedback?: MutationFeedback<GuestRoster, SaveRosterVars>) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ assemblyId, rows }: SaveRosterVars) => saveGuestRoster(assemblyId, rows),
    onSuccess: (result, vars) => {
      qc.setQueryData(guestKeys.roster(vars.assemblyId), result)
      void qc.invalidateQueries({ queryKey: electionKeys.all })
      feedback?.onSuccess?.(result, vars)
    },
    onError: (error: Error, vars) => feedback?.onError?.(error, vars),
  })
}

export const useResetGuestEntry = (assemblyId: number, feedback?: MutationFeedback<GuestRoster, number>) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (guestId: number) => resetGuestEntry(assemblyId, guestId),
    onSuccess: (result, guestId) => {
      qc.setQueryData(guestKeys.roster(assemblyId), result)
      feedback?.onSuccess?.(result, guestId)
    },
    onError: (error: Error, guestId) => feedback?.onError?.(error, guestId),
  })
}

type PaperVars = { guestId: number; cancel?: boolean }

export const useGuestPaper = (assemblyId: number, feedback?: MutationFeedback<BulkResult, PaperVars>) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ guestId, cancel }: PaperVars) =>
      cancel ? cancelGuestPaper(assemblyId, guestId) : issueGuestPaper(assemblyId, guestId),
    onSuccess: (result, vars) => {
      void qc.invalidateQueries({ queryKey: guestKeys.roster(assemblyId) })
      void qc.invalidateQueries({ queryKey: electionKeys.all })
      feedback?.onSuccess?.(result, vars)
    },
    onError: (error: Error, vars) => feedback?.onError?.(error, vars),
  })
}

/** 스크린 입장 화면 — 번호가 바뀌는 순간 맞춰 다시 받고, 그 사이엔 입장 인원만 10초마다 */
export const useEntryScreen = (assemblyId: number) => {
  const query = useQuery({
    queryKey: guestKeys.entry(assemblyId),
    queryFn: () => getEntryScreen(assemblyId),
    enabled: assemblyId > 0,
    staleTime: 0,
    refetchInterval: (q) => {
      const data = q.state.data
      if (!data?.entry_open) return 1000 * 10
      const sinceFetch = Date.now() - q.state.dataUpdatedAt
      const untilChange = data.seconds_left * 1000 - sinceFetch + 400
      return Math.max(1000, Math.min(untilChange, 1000 * 10))
    },
    refetchIntervalInBackground: true, // 프로젝터 화면은 포커스가 없을 때가 많다
  })
  return query
}

export const useSetEntryOpen = (assemblyId: number, feedback?: MutationFeedback<unknown, boolean>) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (open: boolean) => setEntryOpen(assemblyId, open),
    onSuccess: (result, open) => {
      qc.setQueryData(guestKeys.entry(assemblyId), result)
      void qc.invalidateQueries({ queryKey: electionKeys.assemblies() })
      void qc.invalidateQueries({ queryKey: guestKeys.roster(assemblyId) })
      feedback?.onSuccess?.(result, open)
    },
    onError: (error: Error, open) => feedback?.onError?.(error, open),
  })
}

/** 남은 초 — 화면의 카운트다운용(1초마다 다시 그린다) */
export const useCountdown = (secondsLeft: number | undefined, updatedAt: number) => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  if (secondsLeft == null) return null
  return Math.max(0, Math.round(secondsLeft - Math.max(0, now - updatedAt) / 1000))
}
