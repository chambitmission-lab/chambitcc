// 의견 보내기(/feedback) · 의견 데스크(/admin/feedback) — 백엔드 app/schemas/app_feedback.py 와 같은 꼴
export type FeedbackKind = 'bug' | 'inconvenience' | 'idea'
export type FeedbackStatus = 'received' | 'checking' | 'fixed' | 'later' | 'declined'

export const FEEDBACK_MAX_IMAGES = 3

export interface Feedback {
  id: number
  kind: FeedbackKind
  content: string
  image_urls: string[]
  page_path: string | null
  status: FeedbackStatus
  admin_reply: string | null
  replied_at: string | null
  created_at: string
  updated_at: string
}

export interface FeedbackAdminItem extends Feedback {
  user_id: number
  user_name: string
  user_avatar_url: string | null
  user_agent: string | null
  viewport: string | null
  app_version: string | null
  handled_by_name: string | null
}

export interface FeedbackAdminList {
  items: FeedbackAdminItem[]
  counts: Record<FeedbackStatus, number>
}

export interface FeedbackCreatePayload {
  kind: FeedbackKind
  content: string
  image_urls: string[]
  page_path: string | null
  user_agent: string | null
  viewport: string | null
  app_version: string | null
}

export interface FeedbackAdminPatch {
  status?: FeedbackStatus
  admin_reply?: string | null
  notify?: boolean
}

/** 관리자 화면 한국어 이름 — 성도 화면은 pages/Feedback/feedbackCopy.ts 가 언어별로 따로 쥔다 */
export const FEEDBACK_KIND_KO: Record<FeedbackKind, string> = {
  bug: '안 돼요',
  inconvenience: '불편해요',
  idea: '바라는 점',
}

export const FEEDBACK_STATUS_KO: Record<FeedbackStatus, string> = {
  received: '접수됨',
  checking: '확인 중',
  fixed: '고쳤어요',
  later: '다음에 반영',
  declined: '해당 없음',
}

/** 상태 칩 색 — 라이트/다크 한 벌 */
export const FEEDBACK_STATUS_TONE: Record<FeedbackStatus, string> = {
  received: 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200',
  checking: 'bg-[var(--brand-soft-strong)] text-brand',
  fixed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200',
  later: 'bg-violet-100 text-violet-800 dark:bg-violet-400/15 dark:text-violet-200',
  declined: 'bg-gray-200/80 text-gray-600 dark:bg-white/10 dark:text-white/65',
}
