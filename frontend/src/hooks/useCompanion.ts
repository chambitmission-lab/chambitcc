import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { preloadRoute } from '../utils/routePreload'
import {
  acceptCompanion,
  cheerCompanion,
  getCompanion,
  getMyCompanions,
  inviteCompanion,
  leaveCompanion,
  updateCompanionGoal,
  updateCompanionTopic,
} from '../api/companion'
import type { CompanionDetail, CompanionGoal } from '../types/companion'

export const companionKeys = {
  all: ['companion'] as const,
  home: () => [...companionKeys.all, 'home'] as const,
  detail: (id: number) => [...companionKeys.all, 'detail', id] as const,
}

// 진행량은 둘의 기록에서 매번 다시 세므로 재진입 때마다 갱신한다(전역 refetchOnMount:false 의 예외)
export const useMyCompanions = (enabled = true) =>
  useQuery({
    queryKey: companionKeys.home(),
    queryFn: getMyCompanions,
    enabled,
    staleTime: 1000 * 30,
    refetchOnMount: true,
  })

export const useCompanion = (id: number, enabled = true) =>
  useQuery({
    queryKey: companionKeys.detail(id),
    queryFn: () => getCompanion(id),
    enabled: enabled && id > 0,
    staleTime: 1000 * 30,
    refetchOnMount: true,
  })

/** 동행 상세를 열기 전에 청크와 데이터를 같이 데운다 — 짝 카드·홈 발자국 버튼이 뜨는 순간 부른다.
 *  캐시가 30초 안이면 요청 없이 끝난다(진입 시 훅이 그 응답을 그대로 쓴다). */
export const warmCompanion = (qc: QueryClient, id: number): void => {
  void preloadRoute(`/companion/${id}`)
  void qc.prefetchQuery({
    queryKey: companionKeys.detail(id),
    queryFn: () => getCompanion(id),
    staleTime: 1000 * 30,
  })
}

export const useInviteCompanion = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, goal }: { userId: number; goal: CompanionGoal }) => inviteCompanion(userId, goal),
    // 쉬어간 짝에게 다시 걷자고 하면 그 동행 상세도 '지난 길'에서 바뀐다
    onSuccess: () => qc.invalidateQueries({ queryKey: companionKeys.all }),
  })
}

export const useAcceptCompanion = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => acceptCompanion(id),
    onSuccess: (detail) => {
      qc.setQueryData(companionKeys.detail(detail.id), detail)
      qc.invalidateQueries({ queryKey: companionKeys.home() })
    },
  })
}

export const useUpdateCompanionGoal = (id: number) =>
  useDetailMutation<CompanionGoal>(id, (goal) => updateCompanionGoal(id, goal))

// 상세 응답을 그대로 심고 목록(홈 발자국 버튼·카드)만 다시 받는다
const useDetailMutation = <TVars,>(id: number, fn: (vars: TVars) => Promise<CompanionDetail>) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (detail) => {
      qc.setQueryData(companionKeys.detail(id), detail)
      qc.invalidateQueries({ queryKey: companionKeys.home() })
    },
  })
}

export const useCheerCompanion = (id: number) => useDetailMutation<void>(id, () => cheerCompanion(id))

export const useUpdateCompanionTopic = (id: number) =>
  useDetailMutation<string>(id, (content) => updateCompanionTopic(id, content))

export const useLeaveCompanion = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => leaveCompanion(id),
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: companionKeys.detail(id) })
      qc.invalidateQueries({ queryKey: companionKeys.home() })
    },
  })
}
