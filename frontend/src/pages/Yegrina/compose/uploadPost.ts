// 글과 사진 올리기 (Single Responsibility: 나눠 보내고, 끊기면 남은 것부터 잇기) — 화면은 모른다
// 사진은 3장씩 차례로 보낸다. 새 이야기는 사진이 다 올라갈 때까지 비공개로 두었다가 마지막에 공개한다.
import { createYegrinaPost, syncYegrinaPhotos, updateYegrinaPost } from '../../../api/yegrina'
import type { YegrinaDocNode, YegrinaPost, YegrinaPostInput } from '../../../types/yegrina'
import { resizeImageToBlob } from '../../../utils/imageResize'
import { isPlainDoc, settleDoc } from '../yegrinaDoc'
import { adoptSaved, buildOrder, type PhotoSlot } from '../yegrinaModel'

const BATCH = 3
const UPLOAD_EDGE = 1600

/** 어디까지 올렸는지 — 창이 열려 있는 동안 들고 있다가 다시 누르면 이어 쓴다 */
export interface UploadState {
  /** 서버에 만들어진 글 — 새 이야기도 첫 묶음이 올라가면 생긴다 */
  postId: number | null
  /** 서버가 지금 가진 사진 차례 */
  serverIds: string
  /** 이 기기의 사진 주소 → 올라간 뒤의 번호 */
  savedRefs: Map<string, string>
  /** 올라간 사진의 큰 그림 주소 — 사진 칸에는 작은 사본만 있다 */
  fullUrls: Map<number, string>
}

export const startUpload = (post?: YegrinaPost): UploadState => ({
  postId: post?.id ?? null,
  serverIds: (post?.photos ?? []).map((p) => p.id).join(','),
  savedRefs: new Map(),
  fullUrls: new Map((post?.photos ?? []).map((p) => [p.id, p.url])),
})

/** 글 속에서 사진을 가리키는 이름 — 올라간 사진은 번호, 아직이면 이 기기의 주소 */
export const refOf = (slot: PhotoSlot) => (slot.kind === 'saved' ? String(slot.id) : slot.url)
export const resolveRef = (state: UploadState, ref: string) => state.savedRefs.get(ref) ?? ref

/** 방금 올린 큰 사진을 한 번 받아 둔다 — 올린 분 가까운 엣지 캐시에 들어가 처음 보는 성도도 빨리 받는다(작은 사본은 사진 칸이 받는다) */
const warm = (url: string) => {
  if (typeof Image !== 'undefined') new Image().src = url
}

const savedIds = (slots: PhotoSlot[]) => slots.flatMap((s) => (s.kind === 'saved' ? [s.id] : [])).join(',')

const shrink = async (slot: PhotoSlot): Promise<Blob> => {
  if (slot.kind !== 'new') throw new Error('이미 올라간 사진입니다')
  try {
    return await resizeImageToBlob(slot.file, UPLOAD_EDGE, 0.85, true)
  } catch {
    throw new Error(`'${slot.file.name}' 사진을 읽지 못했어요. 이 사진을 빼고 다시 올려 주세요.`)
  }
}

interface UploadJob {
  state: UploadState
  input: Omit<YegrinaPostInput, 'body_doc'>
  doc: YegrinaDocNode
  slots: PhotoSlot[]
  /** 한 묶음이 올라갈 때마다 — 올라간 사진으로 바뀐 칸 */
  onSlots: (slots: PhotoSlot[]) => void
  onProgress: (label: string) => void
}

/** 다 올리고 난 글(서버가 돌려준 모습)을 돌려준다 */
export const uploadPost = async ({ state, input, doc, slots, onSlots, onProgress }: UploadJob): Promise<YegrinaPost> => {
  let work = slots
  const waiting = () => work.filter((s) => s.kind === 'new')
  const total = waiting().length
  const report = () => onProgress(total > 0 ? `사진 올리는 중 ${total - waiting().length}/${total}` : '저장 중…')
  const settle = (sent: PhotoSlot[], saved: YegrinaPost) => {
    const next = adoptSaved(work, sent, saved.photos)
    // 글 속 사진은 이 기기의 주소로 가리키고 있다 — 받은 번호를 적어 둔다
    work.forEach((slot, i) => {
      const now = next[i]
      if (slot.kind !== 'new' || now.kind !== 'saved') return
      state.savedRefs.set(slot.url, String(now.id))
      state.fullUrls.set(now.id, slot.url)
      const full = saved.photos.find((p) => p.id === now.id)?.url
      if (full) warm(full)
    })
    work = next
    state.serverIds = saved.photos.map((p) => p.id).join(',')
    onSlots(work)
    report()
  }

  report()
  if (state.postId === null) {
    const batch = waiting().slice(0, BATCH)
    const created = await createYegrinaPost({ ...input, body_doc: null, is_published: false }, await Promise.all(batch.map(shrink)))
    state.postId = created.id
    settle(batch, created)
  }
  while (waiting().length > 0 || savedIds(work) !== state.serverIds) {
    const batch = waiting().slice(0, BATCH)
    const { order, sent } = buildOrder(work, batch)
    settle(sent, await syncYegrinaPhotos(state.postId, order, await Promise.all(batch.map(shrink))))
  }
  const uploaded = new Set(work.map(refOf))
  const settled = settleDoc(doc, (ref) => {
    const id = resolveRef(state, ref)
    return uploaded.has(id) ? id : null
  })
  // 꾸미지 않은 글은 글자만 둔다 — 옛 글과 똑같이 보인다
  return updateYegrinaPost(state.postId, { ...input, body_doc: isPlainDoc(settled) ? null : settled })
}
