// 한 해 기도제목 카드 React Query 훅 — 캐시만 다루고 토스트는 호출부에 맡긴다
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createCampaign,
  createProxyCard,
  deleteCampaign,
  deletePrayerCard,
  getMyPrayerCard,
  getPrayerCardHomeBanner,
  getStaffCampaigns,
  getStaffCards,
  reviewPrayerCard,
  saveMyPrayerCard,
  updateCampaign,
  updateProxyCard,
  type CampaignInput,
  type PrayerCardContent,
} from '../api/prayerCard'

export const prayerCardKeys = {
  all: ['prayer-cards'] as const,
  homeBanner: () => [...prayerCardKeys.all, 'home-banner'] as const,
  mine: () => [...prayerCardKeys.all, 'mine'] as const,
  staff: () => [...prayerCardKeys.all, 'staff'] as const,
  campaigns: () => [...prayerCardKeys.staff(), 'campaigns'] as const,
  cards: (campaignId: number) => [...prayerCardKeys.staff(), 'cards', campaignId] as const,
}

// ── 성도 ──────────────────────────────────────────────────────────────

/** 홈 배너 — 카드를 내면 바로 사라져야 하므로 짧게 */
export const usePrayerCardHomeBanner = (enabled = true) =>
  useQuery({
    queryKey: prayerCardKeys.homeBanner(),
    queryFn: getPrayerCardHomeBanner,
    enabled,
    staleTime: 1000 * 60 * 3,
  })

export const useMyPrayerCard = (enabled = true) =>
  useQuery({ queryKey: prayerCardKeys.mine(), queryFn: getMyPrayerCard, enabled, staleTime: 1000 * 30 })

export const useSaveMyPrayerCard = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: PrayerCardContent) => saveMyPrayerCard(data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: prayerCardKeys.mine() })
      qc.setQueryData(prayerCardKeys.homeBanner(), null)
    },
  })
}

// ── 교역자·관리자 ─────────────────────────────────────────────────────

export const useStaffCampaigns = (enabled = true) =>
  useQuery({ queryKey: prayerCardKeys.campaigns(), queryFn: getStaffCampaigns, enabled, staleTime: 1000 * 30 })

export const useStaffCards = (campaignId: number | null, enabled = true) =>
  useQuery({
    queryKey: prayerCardKeys.cards(campaignId ?? 0),
    queryFn: () => getStaffCards(campaignId!),
    enabled: enabled && !!campaignId,
    staleTime: 1000 * 30,
  })

/** 카드 하나가 바뀌면 목록·해별 장수를 함께 새로 받는다 */
const useInvalidateStaff = () => {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: prayerCardKeys.staff() })
}

export const useSaveProxyCard = () => {
  const invalidate = useInvalidateStaff()
  return useMutation({
    mutationFn: ({ campaignId, cardId, data }: { campaignId: number; cardId: number | null; data: PrayerCardContent }) =>
      cardId ? updateProxyCard(cardId, data) : createProxyCard(campaignId, data),
    onSuccess: () => void invalidate(),
  })
}

export const useDeletePrayerCard = () => {
  const invalidate = useInvalidateStaff()
  return useMutation({ mutationFn: (cardId: number) => deletePrayerCard(cardId), onSuccess: () => void invalidate() })
}

export const useReviewPrayerCard = () => {
  const invalidate = useInvalidateStaff()
  return useMutation({
    mutationFn: ({ cardId, data }: { cardId: number; data: { reviewed?: boolean; pastor_note?: string } }) =>
      reviewPrayerCard(cardId, data),
    onSuccess: () => void invalidate(),
  })
}

/** 관리자 설정 — 성도 쪽 배너·작성 화면도 바로 따라오게 전부 무효화 */
export const useSaveCampaign = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number | null; data: CampaignInput & { year?: number } }) =>
      id ? updateCampaign(id, data) : createCampaign(data as CampaignInput & { year: number }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: prayerCardKeys.all }),
  })
}

export const useDeleteCampaign = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deleteCampaign(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: prayerCardKeys.all }),
  })
}
