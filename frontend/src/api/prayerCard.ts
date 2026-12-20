// 한 해 기도제목 카드 API — 성도 작성 · 홈 배너 · 교역자 열람/확인 · 대리 등록 · 관리자 설정
// 볼 수 있는 범위는 서버가 지킨다: 목회자는 전부, 관리자(목회자 아님)는 자기가 대신 옮겨 적은 카드만
import { request, requestRaw } from './utils/request'

export interface PrayerCardCampaign {
  id: number
  year: number
  title: string
  theme_text: string | null
  theme_ref: string | null
  guide: string | null
  /** 성도가 새로 쓰고 고칠 수 있는가 */
  is_open: boolean
  show_on_home: boolean
  home_starts_on: string | null
  home_ends_on: string | null
  /** 지금 홈 배너가 뜨는 중인가(받기·배너 켬 + 기간 안) */
  home_visible_now: boolean
  card_count?: number
}

/** 카드에 적는 내용 — 성도 작성과 대리 등록이 같은 모양 */
export interface PrayerCardContent {
  parish: string | null
  zone: string | null
  cell: string | null
  name: string
  item1: string | null
  item2: string | null
  item3: string | null
  item4: string | null
  etc: string | null
  wants_visit: boolean
}

export interface PrayerCard extends PrayerCardContent {
  id: number
  campaign_id: number
  source: 'member' | 'proxy'
  created_at: string
  updated_at: string
}

/** 교역자 화면용 — 확인·메모가 붙는다(성도 본인에겐 내려가지 않음) */
export interface StaffPrayerCard extends PrayerCard {
  user_id: number | null
  entered_by: number | null
  entered_by_name: string | null
  reviewed: boolean
  reviewed_by_name: string | null
  reviewed_at: string | null
  pastor_note: string | null
}

export interface MyPrayerCard {
  /** null 이면 지금은 카드를 받지 않는다 */
  campaign: PrayerCardCampaign | null
  card: PrayerCard | null
  /** 아직 안 냈을 때 미리 채울 값(이름·지난해 교구/지구/구역) */
  prefill: Pick<PrayerCardContent, 'name' | 'parish' | 'zone' | 'cell'> | null
}

export interface StaffCardList {
  campaign: PrayerCardCampaign
  /** 목회자만 확인·메모할 수 있다 */
  can_review: boolean
  items: StaffPrayerCard[]
}

export type CampaignInput = Partial<Omit<PrayerCardCampaign, 'id' | 'home_visible_now' | 'card_count'>>

// ── 성도 ──────────────────────────────────────────────────────────────

export const getPrayerCardHomeBanner = (): Promise<PrayerCardCampaign | null> =>
  request('/prayer-cards/home-banner', { auth: 'required', errorMessage: '기도제목 카드 정보를 불러오지 못했습니다' })

export const getMyPrayerCard = (): Promise<MyPrayerCard> =>
  request('/prayer-cards/mine', { auth: 'required', errorMessage: '기도제목 카드를 불러오지 못했습니다' })

export const saveMyPrayerCard = (data: PrayerCardContent): Promise<PrayerCard> =>
  request('/prayer-cards/mine', { method: 'PUT', auth: 'required', json: data, errorMessage: '카드를 저장하지 못했습니다' })

// ── 교역자·관리자 ─────────────────────────────────────────────────────

export const getStaffCampaigns = (): Promise<PrayerCardCampaign[]> =>
  request('/prayer-cards/staff/campaigns', { auth: 'required', errorMessage: '기도제목 카드 목록을 불러오지 못했습니다' })

export const getStaffCards = (campaignId: number): Promise<StaffCardList> =>
  request(`/prayer-cards/staff/campaigns/${campaignId}/cards`, { auth: 'required', errorMessage: '카드를 불러오지 못했습니다' })

export const createProxyCard = (campaignId: number, data: PrayerCardContent): Promise<StaffPrayerCard> =>
  request(`/prayer-cards/staff/campaigns/${campaignId}/cards`, {
    method: 'POST',
    auth: 'required',
    json: data,
    errorMessage: '카드를 등록하지 못했습니다',
  })

export const updateProxyCard = (cardId: number, data: PrayerCardContent): Promise<StaffPrayerCard> =>
  request(`/prayer-cards/staff/cards/${cardId}`, { method: 'PUT', auth: 'required', json: data, errorMessage: '카드를 고치지 못했습니다' })

export const deletePrayerCard = async (cardId: number): Promise<void> => {
  await requestRaw(`/prayer-cards/staff/cards/${cardId}`, { method: 'DELETE', auth: 'required', errorMessage: '카드를 지우지 못했습니다' })
}

export const reviewPrayerCard = (
  cardId: number,
  data: { reviewed?: boolean; pastor_note?: string },
): Promise<StaffPrayerCard> =>
  request(`/prayer-cards/staff/cards/${cardId}/review`, { method: 'PATCH', auth: 'required', json: data, errorMessage: '저장하지 못했습니다' })

// ── 관리자 ────────────────────────────────────────────────────────────

export const createCampaign = (data: CampaignInput & { year: number }): Promise<PrayerCardCampaign> =>
  request('/prayer-cards/admin/campaigns', { method: 'POST', auth: 'required', json: data, errorMessage: '카드를 열지 못했습니다' })

export const updateCampaign = (id: number, data: CampaignInput): Promise<PrayerCardCampaign> =>
  request(`/prayer-cards/admin/campaigns/${id}`, { method: 'PUT', auth: 'required', json: data, errorMessage: '설정을 저장하지 못했습니다' })

export const deleteCampaign = async (id: number): Promise<void> => {
  await requestRaw(`/prayer-cards/admin/campaigns/${id}`, { method: 'DELETE', auth: 'required', errorMessage: '지우지 못했습니다' })
}
