// 명단 투표 — 성도(입장권) 쪽 조회·투표.
// 입장권이 풀리면(데스크 '입장 풀기') 서버가 403 → 화면은 입장권을 지우고 입장 화면으로 돌아간다.
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { castGuestVote, getGuestElection, getGuestHome } from '../../api/electionGuest'
import { isApiError } from '../../api/utils/request'
import type { ElectionDetail } from '../../types/election'
import { patchHomeAfterVote } from '../../utils/electionGuestLiveSync'
import { votePass } from '../../utils/votePass'
import type { MutationFeedback } from '../mutationFeedback'
import { guestKeys } from './keys'
import { guestSafetyPoll } from './live'

/** 입장권이 풀렸는지(403) — 화면은 입장권을 지우고 입장 화면으로 돌아간다 */
export const isPassRevoked = (error: unknown): boolean => isApiError(error, 403)

/** 앞사람(또는 풀린 입장권)의 캐시를 비운다 — 새로 입장할 때와 입장이 풀렸을 때 */
export const resetGuestCache = (qc: QueryClient): void => qc.removeQueries({ queryKey: guestKeys.all })

/** 입장권이 풀렸다 — 이 휴대폰의 입장권과 캐시를 함께 지운다 */
export const dropGuestPass = (qc: QueryClient): void => {
  votePass.clear()
  resetGuestCache(qc)
}

export const useGuestHome = (enabled: boolean) =>
  useQuery({
    queryKey: guestKeys.home(),
    queryFn: getGuestHome,
    enabled,
    staleTime: 1000 * 5,
    refetchInterval: guestSafetyPoll,
    refetchIntervalInBackground: false,
    retry: (count, error) => !isPassRevoked(error) && count < 2,
  })

export const useGuestElection = (id: number, enabled: boolean) =>
  useQuery({
    queryKey: guestKeys.detail(id),
    queryFn: () => getGuestElection(id),
    enabled: enabled && id > 0,
    staleTime: 1000 * 5,
    refetchInterval: guestSafetyPoll,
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
      // 대기 화면은 응답으로 바로 고친다 — 고칠 수 없을 때만 다시 받는다
      if (!patchHomeAfterVote(qc, result)) void qc.invalidateQueries({ queryKey: guestKeys.home() })
      feedback?.onSuccess?.(result, variables)
    },
    onError: (error: Error, variables) => {
      void qc.invalidateQueries({ queryKey: guestKeys.detail(variables.id) })
      feedback?.onError?.(error, variables)
    },
  })
}
