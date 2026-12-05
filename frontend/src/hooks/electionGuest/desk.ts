// 명단 투표 — 관리자·선관위원 쪽(명단 올리기·스크린 입장 화면·안내 데스크). 평소처럼 로그인으로 부른다.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  cancelGuestPaper,
  getEntryScreen,
  getGuestRoster,
  issueGuestPaper,
  resetAllGuestEntries,
  resetGuestEntry,
  saveGuestRoster,
  setEntryOpen,
} from '../../api/electionGuest'
import type { BulkResult, GuestRoster, GuestRow } from '../../types/election'
import { invalidateThrottled } from '../../utils/invalidateThrottled'
import type { MutationFeedback } from '../mutationFeedback'
import { electionKeys } from '../useElections'
import { guestKeys } from './keys'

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

/** 입장 모두 풀기 — 리허설 뒤 입장 기록 비우기. 스크린의 입장 인원도 바로 맞춘다 */
export const useResetAllGuestEntries = (assemblyId: number, feedback?: MutationFeedback<GuestRoster, void>) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => resetAllGuestEntries(assemblyId),
    onSuccess: (result) => {
      qc.setQueryData(guestKeys.roster(assemblyId), result)
      void qc.invalidateQueries({ queryKey: guestKeys.entry(assemblyId) })
      feedback?.onSuccess?.(result, undefined)
    },
    onError: (error: Error) => feedback?.onError?.(error, undefined),
  })
}

type PaperVars ={ guestId: number; cancel?: boolean }

export const useGuestPaper = (assemblyId: number, feedback?: MutationFeedback<BulkResult, PaperVars>) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ guestId, cancel }: PaperVars) =>
      cancel ? cancelGuestPaper(assemblyId, guestId) : issueGuestPaper(assemblyId, guestId),
    onSuccess: (result, vars) => {
      // 줄 선 분들께 연달아 누른다 — 바뀌는 건 명단과, 용지를 드린(되돌린) 선거의 현황판·운영 기록,
      // 탭 요약뿐이라 그것만 다시 받는다(선거 캐시 전체 무효화는 건당 요청 4~5개).
      // 회원 쪽 한 번에 교부(useAssemblyAction 'issue')와 같은 방식.
      void qc.invalidateQueries({ queryKey: guestKeys.roster(assemblyId) })
      for (const { id } of result.done) {
        invalidateThrottled(qc, electionKeys.adminDetail(id))
        void qc.invalidateQueries({ queryKey: electionKeys.audit(id) })
      }
      void qc.invalidateQueries({ queryKey: electionKeys.assemblyBoard(assemblyId) })
      invalidateThrottled(qc, electionKeys.adminList()) // PC 중계 화면의 '종이 표 n/m장'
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
