// 당회소식 훅 - React Query
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createCouncil,
  deleteCouncil,
  fetchAdminCouncil,
  fetchCouncil,
  importLegacyCouncil,
  updateCouncil,
} from '../api/council'
import type { CouncilPayload } from '../types/council'

export const councilKeys = {
  all: ['council'] as const,
  admin: ['council', 'admin'] as const,
}

/** /news 당회 탭 — 공개 조회 */
export const useCouncil = () =>
  useQuery({
    queryKey: councilKeys.all,
    queryFn: fetchCouncil,
    staleTime: 1000 * 60 * 5,
  })

/** 관리자 — 비공개 포함, 항상 최신 */
export const useAdminCouncil = (enabled = true) =>
  useQuery({
    queryKey: councilKeys.admin,
    queryFn: fetchAdminCouncil,
    enabled,
    refetchOnMount: 'always',
    staleTime: 0,
  })

/** 변경 후 공개/관리자 쿼리 모두 되살림 */
const useInvalidateCouncil = () => {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: councilKeys.all })
  }
}

export const useCreateCouncil = () => {
  const invalidate = useInvalidateCouncil()
  return useMutation({ mutationFn: (data: CouncilPayload) => createCouncil(data), onSuccess: invalidate })
}

export const useUpdateCouncil = () => {
  const invalidate = useInvalidateCouncil()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<CouncilPayload> }) => updateCouncil(id, data),
    onSuccess: invalidate,
  })
}

export const useDeleteCouncil = () => {
  const invalidate = useInvalidateCouncil()
  return useMutation({ mutationFn: (id: number) => deleteCouncil(id), onSuccess: invalidate })
}

export const useImportLegacyCouncil = () => {
  const invalidate = useInvalidateCouncil()
  return useMutation({ mutationFn: importLegacyCouncil, onSuccess: invalidate })
}
