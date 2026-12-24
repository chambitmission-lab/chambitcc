// 쓰다 만 글 — 창을 닫거나 앱이 꺼져도 다음에 이어 쓴다(사진은 남길 수 없다)
import type { YegrinaDocNode } from '../../../types/yegrina'
import { safeStorage } from '../../../utils/safeStorage'
import { FIRST_ROOM } from '../yegrinaRooms'

const DRAFT_KEY = 'yegrina:draft'

export interface Draft {
  title: string
  /** 꾸미기가 생기기 전에 남긴 글 */
  body?: string
  doc?: YegrinaDocNode
  place: string
  room: string | null
}

export const EMPTY_DRAFT: Draft = { title: '', place: '', room: FIRST_ROOM }
export const readDraft = (): Draft => ({ ...EMPTY_DRAFT, ...(safeStorage.getJson(DRAFT_KEY) as Partial<Draft> | null | undefined) })
export const writeDraft = (draft: Draft) => safeStorage.setJson(DRAFT_KEY, draft)
export const clearDraft = () => safeStorage.remove(DRAFT_KEY)
