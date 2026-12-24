// 글쓰기 창을 여는 모습 — 새 글, 있는 글, 쓰다 만 글을 같은 모양으로 만든다
import type { YegrinaDocNode, YegrinaPost, YegrinaRoom } from '../../../types/yegrina'
import { PHOTO, textToDoc } from '../yegrinaDoc'
import { MAX_PHOTOS, type PhotoSlot } from '../yegrinaModel'
import { findRoom, FIRST_ROOM } from '../yegrinaRooms'
import type { Draft } from './draft'
import { isFileKey, readPhotos } from './draftPhotos'
import type { PostMeta } from './PaperEditor'
import { refOf } from './uploadPost'

export interface Start {
  meta: PostMeta
  slots: PhotoSlot[]
  content: YegrinaDocNode
  /** 이 기기의 사진 주소 → 보관한 이름 */
  fileKeys: Map<string, string>
  /** 날짜를 이미 골랐으면 사진 날짜로 덮지 않는다 */
  dateChosen: boolean
  /** 쓰다 만 글을 이어 열었다 */
  resumed: boolean
}

/** 아이폰 HEIC 는 윈도우에서 종류가 빈 값으로 온다 */
export const isImage = (file: File) => file.type.startsWith('image/') || /\.hei[cf]$/i.test(file.name)
export const toSlots = (files: File[]): PhotoSlot[] =>
  files.map((file) => ({ kind: 'new', file, url: URL.createObjectURL(file) }))

/** 글 속 사진에 주소를 붙인다. 찾을 수 없는 사진은 뺀다 */
export const placePhotos = (doc: YegrinaDocNode, find: (ref: string) => { ref: string; src: string } | undefined): YegrinaDocNode => {
  const content = (doc.content ?? []).flatMap((node) => {
    if (node.type !== PHOTO) return [node]
    const photo = find(String(node.attrs?.ref))
    return photo ? [{ ...node, attrs: { ...node.attrs, ...photo } }] : []
  })
  return { type: 'doc', content: content.length > 0 ? content : [{ type: 'paragraph' }] }
}

const savedSlots = (post?: YegrinaPost): PhotoSlot[] =>
  (post?.photos ?? []).map((p) => ({ kind: 'saved', id: p.id, url: p.thumb_url || p.url }))
const savedPhoto = (post: YegrinaPost | undefined, ref: string) => {
  const photo = post?.photos.find((p) => String(p.id) === ref)
  return photo && { ref, src: photo.url }
}
/** 숨기거나 지운 방이면 다시 고르게 한다 */
const openRoom = (rooms: YegrinaRoom[], room: string | null) => (findRoom(rooms, room)?.is_hidden === false ? room : null)

export const freshStart = (post: YegrinaPost | undefined, rooms: YegrinaRoom[], today: string, files: File[] = []): Start => ({
  meta: {
    title: post?.title ?? '',
    place: post?.place ?? '',
    room: post ? post.room : openRoom(rooms, FIRST_ROOM),
    album: post?.album ?? '',
    takenOn: post?.taken_on ?? today,
    isPublished: post?.is_published ?? true,
  },
  slots: post ? savedSlots(post) : toSlots(files.filter(isImage).slice(0, MAX_PHOTOS)),
  content: post?.body_doc ? placePhotos(post.body_doc, (ref) => savedPhoto(post, ref)) : textToDoc(post?.body ?? ''),
  fileKeys: new Map(),
  dateChosen: !!post,
  resumed: false,
})

/** 쓰다 만 글을 되살린다. missing 은 이 기기에서 사라진 사진 수 */
export const resumeStart = async (
  draft: Draft, post: YegrinaPost | undefined, rooms: YegrinaRoom[], today: string, files: File[] = [],
): Promise<{ start: Start; missing: number }> => {
  const keys = draft.photos ?? []
  const kept = await readPhotos(keys.filter(isFileKey))
  const saved = savedSlots(post)
  const byKey = new Map<string, PhotoSlot>()
  for (const key of keys) {
    const file = kept.get(key)
    const slot = file ? toSlots([file])[0] : saved.find((s) => refOf(s) === key)
    if (slot) byKey.set(key, slot)
  }
  const slots = [...byKey.values()]
  const start: Start = {
    meta: {
      title: draft.title,
      place: draft.place,
      room: post && draft.room === post.room ? post.room : openRoom(rooms, draft.room),
      album: draft.album ?? '',
      takenOn: draft.takenOn ?? post?.taken_on ?? today,
      isPublished: draft.isPublished ?? true,
    },
    slots: [...slots, ...toSlots(files.filter(isImage).slice(0, MAX_PHOTOS - slots.length))],
    content: placePhotos(draft.doc ?? textToDoc(draft.body ?? ''), (key) => {
      const slot = byKey.get(key)
      if (!slot) return undefined
      return slot.kind === 'saved' ? savedPhoto(post, key) : { ref: slot.url, src: slot.url }
    }),
    fileKeys: new Map([...byKey].flatMap(([key, slot]) => (slot.kind === 'new' ? [[slot.url, key] as const] : []))),
    dateChosen: !!post || draft.takenOn !== undefined,
    resumed: true,
  }
  return { start, missing: keys.length - slots.length }
}
