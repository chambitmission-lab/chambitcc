import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createYegrinaPost, syncYegrinaPhotos, updateYegrinaPost } from '../../../api/yegrina'
import type { YegrinaPost } from '../../../types/yegrina'
import { PHOTO, textToDoc } from '../yegrinaDoc'
import type { PhotoSlot } from '../yegrinaModel'
import { startUpload, uploadPost } from './uploadPost'

vi.mock('../../../api/yegrina', () => ({ createYegrinaPost: vi.fn(), syncYegrinaPhotos: vi.fn(), updateYegrinaPost: vi.fn() }))
vi.mock('../../../utils/imageResize', () => ({ resizeImageToBlob: vi.fn(async () => new Blob()) }))

const input = { title: '산책', body: '글', place: '', room: null, album: '', taken_on: '2026-12-23', is_published: true }
const fresh = (name: string): PhotoSlot => ({ kind: 'new', file: { name } as File, url: name })
const answer = (ids: number[]) =>
  ({ id: 7, photos: ids.map((id, i) => ({ id, url: 'u' + id, thumb_url: null, sort_order: i + 1 })) }) as unknown as YegrinaPost

const create = vi.mocked(createYegrinaPost)
const sync = vi.mocked(syncYegrinaPhotos)
const update = vi.mocked(updateYegrinaPost)

describe('예그리나 나눠 올리기', () => {
  beforeEach(() => void vi.resetAllMocks())

  it('세 장씩 비공개로 보내고 마지막에 공개한다', async () => {
    create.mockResolvedValue(answer([1, 2, 3]))
    sync.mockResolvedValue(answer([1, 2, 3, 4]))
    const labels: string[] = []
    const slots = ['a', 'b', 'c', 'd'].map(fresh)
    await uploadPost({ state: startUpload(), input, doc: textToDoc('글'), slots, onSlots: () => {}, onProgress: (l) => labels.push(l) })
    expect(create.mock.calls[0][0].is_published).toBe(false)
    expect(create.mock.calls[0][1]).toHaveLength(3)
    expect(sync.mock.calls[0].slice(0, 2)).toEqual([7, ['1', '2', '3', 'new:0']])
    expect(update).toHaveBeenCalledWith(7, { ...input, body_doc: null })
    expect(labels).toEqual(['사진 올리는 중 0/4', '사진 올리는 중 3/4', '사진 올리는 중 4/4'])
  })

  it('끊긴 뒤 다시 누르면 새 글을 또 만들지 않고 남은 사진만 보낸다', async () => {
    create.mockResolvedValue(answer([1, 2, 3]))
    sync.mockRejectedValueOnce(new Error('끊김')).mockResolvedValue(answer([1, 2, 3, 4]))
    const state = startUpload()
    let slots = ['a', 'b', 'c', 'd'].map(fresh)
    const doc = { type: 'doc', content: [{ type: PHOTO, attrs: { ref: 'a' } }, { type: PHOTO, attrs: { ref: 'gone' } }] }
    const job = () => uploadPost({ state, input, doc, slots, onSlots: (next) => { slots = next }, onProgress: () => {} })
    await expect(job()).rejects.toThrow('끊김')
    expect(update).not.toHaveBeenCalled()
    await job()
    expect(create).toHaveBeenCalledTimes(1)
    expect(sync.mock.calls[1][2]).toHaveLength(1)
    // 글 속 사진은 이 기기의 주소에서 올라간 번호로 바뀌고, 없는 사진은 빠진다
    expect(update.mock.calls[0][1].body_doc?.content?.map((n) => n.attrs?.ref)).toEqual(['1'])
  })

  it('고치기에서 사진을 그대로 두면 사진은 보내지 않는다', async () => {
    const state = startUpload(answer([1, 2]))
    const slots: PhotoSlot[] = [1, 2].map((id) => ({ kind: 'saved', id, url: 'u' + id }))
    await uploadPost({ state, input, doc: textToDoc('글'), slots, onSlots: () => {}, onProgress: () => {} })
    expect(create).not.toHaveBeenCalled()
    expect(sync).not.toHaveBeenCalled()
    expect(update).toHaveBeenCalledTimes(1)
  })
})
