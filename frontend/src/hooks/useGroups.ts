// Prayer Group 관리 Hook
import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import {
  fetchMyGroups,
  fetchAllGroups,
  fetchGroup,
  fetchGroupPreview,
  createGroup,
  joinGroup,
  leaveGroup,
  addGroupMembers,
  fetchGroupMembers,
  updateGroup,
  deleteGroup,
  kickGroupMember,
  transferGroupAdmin,
  checkinGroup,
  fetchGroupDigest,
  fetchDiscoverGroups,
  joinOpenGroup,
  requestJoinGroup,
  fetchJoinRequests,
  decideJoinRequest,
  fetchGroupCare,
  setGroupPinned,
} from '../api/group'
import type { CreateGroupRequest, UpdateGroupRequest, JoinGroupRequest, GroupListResponse } from '../types/prayer'
import type { MutationFeedback } from './mutationFeedback'

// Query Keys
export const groupKeys = {
  all: ['groups'] as const,
  myGroups: () => [...groupKeys.all, 'my'] as const,
  allGroups: () => [...groupKeys.all, 'all'] as const,
  detail: (id: number) => [...groupKeys.all, 'detail', id] as const,
  preview: (code: string) => [...groupKeys.all, 'preview', code] as const,
  members: (id: number) => [...groupKeys.all, 'members', id] as const,
  digest: (id: number) => [...groupKeys.all, 'digest', id] as const,
  discover: () => [...groupKeys.all, 'discover'] as const,
  joinRequests: (id: number) => [...groupKeys.all, 'join-requests', id] as const,
  care: (id: number) => [...groupKeys.all, 'care', id] as const,
}

// 내 그룹 목록 조회
/**
 * 기도 생성·응답·삭제·"기도했어요" 뒤 그룹 통계(기도 수·응답률·함께 기도한 횟수)를 stale 처리한다.
 *
 * 내 그룹 목록(myGroups)은 홈 GroupFilter 가 항상 active 로 들고 있어서 groupKeys.all 을 그냥
 * 무효화하면 "기도했어요" 한 번마다 /groups/my 가 다시 나갔다(홈에서 가장 잦은 행동). 목록엔
 * 이름·멤버 수뿐이라 즉시 갱신이 필요 없다 — stale 만 표시해 다음 마운트(refetchOnMount)에 맡기고,
 * 방 홈(detail·digest 등)처럼 수치가 보이는 쿼리만 active 면 바로 다시 받는다.
 */
export const invalidateGroupStats = (queryClient: QueryClient) => {
  queryClient.invalidateQueries({ queryKey: groupKeys.myGroups(), refetchType: 'none' })
  queryClient.invalidateQueries({
    queryKey: groupKeys.all,
    predicate: (q) => q.queryKey[1] !== 'my',
  })
}

export const useMyGroups = (enabled = true) => {
  return useQuery({
    queryKey: groupKeys.myGroups(),
    queryFn: fetchMyGroups,
    enabled,
    staleTime: 1000 * 60 * 5, // 5분
    // 가입·탈퇴 시점엔 이 쿼리가 비활성이라 stale 마크만 되는데,
    // 전역 refetchOnMount:false와 겹치면 목록 재진입 시에도 옛 캐시가 보인다
    // (캐시는 즉시 보여주고 뒤에서 갱신)
    refetchOnMount: true,
  })
}

// 전체 그룹 목록 조회
export const useAllGroups = () => {
  return useQuery({
    queryKey: groupKeys.allGroups(),
    queryFn: fetchAllGroups,
    staleTime: 1000 * 60 * 5,
    // 내 그룹 목록과 같은 이유 — 가입 여부·인원수가 담겨 있다
    refetchOnMount: true,
  })
}

// 기도방 상세 조회 (통계·테마·오늘의 성구 포함)
export const useGroup = (groupId: number) => {
  return useQuery({
    queryKey: groupKeys.detail(groupId),
    queryFn: () => fetchGroup(groupId),
    enabled: groupId > 0,
    staleTime: 1000 * 60, // 응답률이 실시간에 가깝게 보이도록 1분
  })
}

// 초대 링크 랜딩용 미리보기
export const useGroupPreview = (inviteCode: string) => {
  return useQuery({
    queryKey: groupKeys.preview(inviteCode),
    queryFn: () => fetchGroupPreview(inviteCode),
    enabled: inviteCode.length >= 6,
    retry: false,
  })
}

// 그룹 생성
export const useCreateGroup = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (data: CreateGroupRequest) => createGroup(data),
    onSuccess: () => {
      // 토스트는 모달에서 처리하므로 제거 — 상세 포함 전체 무효화
      // 비활성 쿼리는 stale 마크만 — 전역 refetchOnMount:true 라 화면에 돌아오면 그때 재조회한다.
      // (예전 refetchType:'all' 은 persist 로 복원된 지난 방문 방들까지 전부 즉시 재요청했다)
      queryClient.invalidateQueries({ queryKey: groupKeys.all })
    },
    onError: () => {
      // 에러는 모달에서 처리하므로 토스트 제거
    },
  })
}

// 그룹 가입
export const useJoinGroup = (feedback?: MutationFeedback) => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (data: JoinGroupRequest) => joinGroup(data),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: groupKeys.all })
      feedback?.onSuccess?.(data, variables)
    },
    onError: (error: Error, variables) => {
      feedback?.onError?.(error, variables)
    },
  })
}

// 앱 사용자 바로 초대 (관리자 전용)
export const useAddGroupMembers = (feedback?: MutationFeedback) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ groupId, userIds }: { groupId: number; userIds: number[] }) =>
      addGroupMembers(groupId, userIds),
    onSuccess: (data, variables) => {
      // 성공 토스트는 호출부에서 처리 (추가/건너뜀을 구분해 안내)
      queryClient.invalidateQueries({ queryKey: groupKeys.all })
      feedback?.onSuccess?.(data, variables)
    },
    onError: (error: Error, variables) => {
      feedback?.onError?.(error, variables)
    },
  })
}

// 그룹 탈퇴
export const useLeaveGroup = (feedback?: MutationFeedback) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (groupId: number) => leaveGroup(groupId),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: groupKeys.all })
      feedback?.onSuccess?.(data, variables)
    },
    onError: (error: Error, variables) => {
      feedback?.onError?.(error, variables)
    },
  })
}

// 내 목록 위에 고정/해제 — 누르는 즉시 목록 순서를 바꾸고(낙관적), 실패하면 되돌린다.
// 정렬 규칙은 서버(get_my_groups)와 같다: 방금 고정한 방이 맨 위, 풀린 방은 다음 새로고침 때 활동순 자리로.
export const usePinGroup = (feedback?: MutationFeedback) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ groupId, pinned }: { groupId: number; pinned: boolean }) => setGroupPinned(groupId, pinned),
    onMutate: async ({ groupId, pinned }) => {
      await queryClient.cancelQueries({ queryKey: groupKeys.myGroups() })
      const prev = queryClient.getQueryData<GroupListResponse>(groupKeys.myGroups())
      if (prev) {
        const items = prev.data.items.map((g) => (g.id === groupId ? { ...g, is_pinned: pinned } : g))
        const target = items.find((g) => g.id === groupId)
        const rest = items.filter((g) => g.id !== groupId)
        const firstUnpinned = rest.findIndex((g) => !g.is_pinned)
        const at = pinned ? 0 : firstUnpinned === -1 ? rest.length : firstUnpinned
        if (target) rest.splice(at, 0, target)
        queryClient.setQueryData<GroupListResponse>(groupKeys.myGroups(), { ...prev, data: { ...prev.data, items: rest } })
      }
      return { prev }
    },
    onError: (error: Error, variables, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(groupKeys.myGroups(), ctx.prev)
      feedback?.onError?.(error, variables)
    },
    onSuccess: (data, variables) => feedback?.onSuccess?.(data, variables),
    onSettled: () => queryClient.invalidateQueries({ queryKey: groupKeys.myGroups() }),
  })
}

// 그룹 멤버 목록 (멤버만)
export const useGroupMembers = (groupId: number, enabled = true) => {
  return useQuery({
    queryKey: groupKeys.members(groupId),
    queryFn: () => fetchGroupMembers(groupId),
    enabled: enabled && groupId > 0,
    staleTime: 1000 * 60,
    refetchOnMount: true,
  })
}

// 그룹 정보 수정 (관리자만)
export const useUpdateGroup = (feedback?: MutationFeedback) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ groupId, data }: { groupId: number; data: UpdateGroupRequest }) =>
      updateGroup(groupId, data),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: groupKeys.all })
      feedback?.onSuccess?.(data, variables)
    },
    onError: (error: Error, variables) => {
      feedback?.onError?.(error, variables)
    },
  })
}

// 그룹 삭제 (관리자만)
export const useDeleteGroup = (feedback?: MutationFeedback) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (groupId: number) => deleteGroup(groupId),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: groupKeys.all })
      feedback?.onSuccess?.(data, variables)
    },
    onError: (error: Error, variables) => {
      feedback?.onError?.(error, variables)
    },
  })
}

// 멤버 내보내기 (관리자만)
export const useKickMember = (feedback?: MutationFeedback) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ groupId, userId }: { groupId: number; userId: number }) =>
      kickGroupMember(groupId, userId),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: groupKeys.all })
      feedback?.onSuccess?.(data, variables)
    },
    onError: (error: Error, variables) => {
      feedback?.onError?.(error, variables)
    },
  })
}

// 관리자 권한 이양
export const useTransferAdmin = (feedback?: MutationFeedback) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ groupId, newAdminUserId }: { groupId: number; newAdminUserId: number }) =>
      transferGroupAdmin(groupId, newAdminUserId),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: groupKeys.all })
      feedback?.onSuccess?.(data, variables)
    },
    onError: (error: Error, variables) => {
      feedback?.onError?.(error, variables)
    },
  })
}

// 이번 주 다이제스트 (멤버만)
export const useGroupDigest = (groupId: number, enabled = true) => {
  return useQuery({
    queryKey: groupKeys.digest(groupId),
    queryFn: () => fetchGroupDigest(groupId),
    enabled: enabled && groupId > 0,
    staleTime: 1000 * 60,
    refetchOnMount: true,
  })
}

// 오늘의 체크인 — 응답(최신 다이제스트)으로 캐시를 바로 채운다
export const useGroupCheckin = (feedback?: MutationFeedback) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (groupId: number) => checkinGroup(groupId),
    onSuccess: (res, groupId) => {
      queryClient.setQueryData(groupKeys.digest(groupId), res)
      feedback?.onSuccess?.(res, groupId)
    },
    onError: (error: Error, variables) => {
      feedback?.onError?.(error, variables)
    },
  })
}

// 그룹 둘러보기 — 공개·승인제 그룹
export const useDiscoverGroups = (enabled = true) => {
  return useQuery({
    queryKey: groupKeys.discover(),
    queryFn: fetchDiscoverGroups,
    enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnMount: true,
  })
}

// 공개 그룹 바로 가입
export const useJoinOpenGroup = (feedback?: MutationFeedback) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (groupId: number) => joinOpenGroup(groupId),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: groupKeys.all })
      feedback?.onSuccess?.(data, variables)
    },
    onError: (error: Error, variables) => {
      feedback?.onError?.(error, variables)
    },
  })
}

// 승인제 그룹 가입 신청
export const useRequestJoinGroup = (feedback?: MutationFeedback) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ groupId, message }: { groupId: number; message?: string }) =>
      requestJoinGroup(groupId, message),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: groupKeys.discover() })
      feedback?.onSuccess?.(data, variables)
    },
    onError: (error: Error, variables) => {
      feedback?.onError?.(error, variables)
    },
  })
}

// 가입 신청 목록 (관리자만)
export const useJoinRequests = (groupId: number, enabled = true) => {
  return useQuery({
    queryKey: groupKeys.joinRequests(groupId),
    queryFn: () => fetchJoinRequests(groupId),
    enabled: enabled && groupId > 0,
    staleTime: 1000 * 30,
    refetchOnMount: true,
  })
}

// 가입 신청 승인/거절 (관리자만)
export const useDecideJoinRequest = (feedback?: MutationFeedback<unknown, { approve: boolean }>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      groupId,
      requestId,
      approve,
    }: {
      groupId: number
      requestId: number
      approve: boolean
    }) => decideJoinRequest(groupId, requestId, approve),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: groupKeys.all })
      feedback?.onSuccess?.(data, variables)
    },
    onError: (error: Error, variables) => {
      feedback?.onError?.(error, variables)
    },
  })
}

// 리더 케어 신호 (관리자 전용)
export const useGroupCare = (groupId: number, enabled = true) => {
  return useQuery({
    queryKey: groupKeys.care(groupId),
    queryFn: () => fetchGroupCare(groupId),
    enabled: enabled && groupId > 0,
    staleTime: 1000 * 60 * 5,
  })
}
