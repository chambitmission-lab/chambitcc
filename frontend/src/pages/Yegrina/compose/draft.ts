// 쓰다 만 글 — 창을 닫거나 앱이 꺼져도 다음에 이어 쓴다. 새 글과 고치던 글을 따로 남긴다
// 꺼지는 순간에도 남도록 글은 localStorage 에 바로 적고, 사진 파일은 draftPhotos 에 둔다.
import type { YegrinaDocNode, YegrinaPost } from '../../../types/yegrina'
import { safeStorage } from '../../../utils/safeStorage'
import { sessionStore } from '../../../utils/tokenStore'
import { docToText } from '../yegrinaDoc'
import { dropPhotos, isFileKey, sweepPhotos } from './draftPhotos'

const PREFIX = 'yegrina:draft'
/** 고치다 만 글은 한 달 뒤에 치운다. 새 글은 치우지 않는다 */
const EDIT_KEEP_MS = 30 * 24 * 60 * 60 * 1000

export interface Draft {
  title: string
  place: string
  room: string | null
  /** 꾸미기가 생기기 전에 남긴 글 */
  body?: string
  doc?: YegrinaDocNode
  album?: string
  /** 날짜를 고른 글만 — 없으면 여는 날로 */
  takenOn?: string
  isPublished?: boolean
  /** 담은 사진 — 올라간 사진은 번호, 아직이면 draftPhotos 의 이름 */
  photos?: string[]
  savedAt?: number
  /** 쓴 사람 — 같은 기기의 다른 계정에는 보이지 않는다 */
  owner?: string | null
  /** 고치기 시작할 때의 글 */
  base?: string
}

export const draftKey = (post?: YegrinaPost, demo = false) =>
  [PREFIX, ...(demo ? ['demo'] : []), ...(post ? [post.id] : [])].join(':')

/** 고치는 사이 다른 기기에서 글이 바뀌었는지 견준다 */
export const postBase = (post: YegrinaPost): string => {
  const text = JSON.stringify([post.title, post.body, post.body_doc, post.place, post.room, post.album, post.taken_on, post.is_published, post.photos.map((p) => p.id)])
  let hash = 5381
  for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0
  return String(hash)
}

export const draftText = (draft: Draft) => (draft.doc ? docToText(draft.doc) : (draft.body ?? '')).trim()
export const isEmptyDraft = (draft: Draft) => !draft.title.trim() && !draft.place.trim() && !draft.photos?.length && !draftText(draft)

const parse = (key: string): Draft | null => {
  const saved = safeStorage.getJson(key)
  if (typeof saved !== 'object' || saved === null) return null
  return { title: '', place: '', room: null, ...(saved as Partial<Draft>) }
}

/** 이어 쓸 것이 없으면 null */
export const readDraft = (key: string): Draft | null => {
  const draft = parse(key)
  if (!draft || (draft.base === undefined && isEmptyDraft(draft))) return null
  return draft.owner && draft.owner !== sessionStore.get('username') ? null : draft
}
/** 적었으면 true */
export const writeDraft = (key: string, draft: Draft) =>
  safeStorage.setJson(key, { ...draft, savedAt: Date.now(), owner: sessionStore.get('username') })
export const clearDraft = (key: string) => {
  const photos = parse(key)?.photos ?? []
  safeStorage.remove(key)
  void dropPhotos(photos.filter(isFileKey))
}

/** 오래된 고치다 만 글과, 어느 글도 쓰지 않는 사진을 치운다 */
export const sweepDrafts = () => {
  let keys: string[] = []
  try {
    keys = Object.keys(localStorage).filter((key) => key === PREFIX || key.startsWith(PREFIX + ':'))
  } catch {
    return
  }
  const used = new Set<string>()
  for (const key of keys) {
    const draft = parse(key)
    if (draft?.base !== undefined && Date.now() - (draft.savedAt ?? 0) > EDIT_KEEP_MS) clearDraft(key)
    else draft?.photos?.forEach((photo) => used.add(photo))
  }
  void sweepPhotos(used)
}
