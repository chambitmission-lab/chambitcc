import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { YegrinaPost, YegrinaRoom } from '../../../types/yegrina'
import { PHOTO, textToDoc } from '../yegrinaDoc'
import { clearDraft, draftKey, postBase, readDraft, writeDraft } from './draft'
import { readPhotos } from './draftPhotos'
import { resumeStart } from './start'

const box = vi.hoisted(() => ({ saved: new Map<string, string>(), user: 'pastor' as string | null }))
vi.mock('../../../utils/tokenStore', () => ({ sessionStore: { get: () => box.user } }))
vi.mock('../../../utils/safeStorage', () => ({
  safeStorage: {
    getJson: (key: string) => (box.saved.has(key) ? JSON.parse(box.saved.get(key)!) : undefined),
    setJson: (key: string, value: unknown) => !!box.saved.set(key, JSON.stringify(value)),
    remove: (key: string) => void box.saved.delete(key),
  },
}))
vi.mock('./draftPhotos', async (original) => ({ ...(await original<object>()), readPhotos: vi.fn(), dropPhotos: vi.fn() }))

const post = {
  id: 7, title: '산책', body: '글', body_doc: null, taken_on: '2026-12-20', place: null, room: 'today', album: null, is_published: true,
  photos: [{ id: 3, url: 'big3', thumb_url: 'small3', sort_order: 1 }],
} as YegrinaPost
const rooms = [{ slug: 'today', is_hidden: false }, { slug: 'old', is_hidden: true }] as YegrinaRoom[]
const draft = { title: '', place: '', room: 'today' }

describe('예그리나 쓰다 만 글', () => {
  beforeEach(() => {
    box.saved.clear()
    box.user = 'pastor'
  })

  it('새 글과 고치던 글을 따로 남긴다', () => {
    writeDraft(draftKey(), { ...draft, title: '새 글' })
    writeDraft(draftKey(post), { ...draft, title: '고치던 글', base: postBase(post) })
    expect(readDraft(draftKey())?.title).toBe('새 글')
    clearDraft(draftKey())
    expect(readDraft(draftKey())).toBeNull()
    expect(readDraft(draftKey(post))?.title).toBe('고치던 글')
  })

  it('빈 글은 묻지 않고, 다른 계정의 글은 보이지 않는다', () => {
    writeDraft(draftKey(), { ...draft, doc: textToDoc('') })
    expect(readDraft(draftKey())).toBeNull()
    writeDraft(draftKey(), { ...draft, title: '새 글' })
    box.user = 'other'
    expect(readDraft(draftKey())).toBeNull()
  })

  it('예전에 남긴 글도 읽는다', () => {
    box.saved.set(draftKey(), JSON.stringify({ title: '', body: '예전 글', place: '' }))
    expect(readDraft(draftKey())?.body).toBe('예전 글')
  })

  it('글이 바뀌면 바탕도 달라진다', () => {
    expect(postBase({ ...post })).toBe(postBase(post))
    expect(postBase({ ...post, body: '다른 글' })).not.toBe(postBase(post))
  })

  it('사진을 제자리에 되살리고 사라진 사진은 뺀다', async () => {
    vi.mocked(readPhotos).mockResolvedValue(new Map([['f-1', new File(['x'], 'a.jpg', { type: 'image/jpeg' })]]))
    const photo = (ref: string) => ({ type: PHOTO, attrs: { ref, caption: '', w: 'full' } })
    const doc = { type: 'doc', content: [photo('f-1'), photo('3'), photo('f-2')] }
    const { start, missing } = await resumeStart({ ...draft, room: 'old', photos: ['f-1', '3', 'f-2'], doc }, post, rooms, '2026-12-24')
    expect(missing).toBe(1)
    expect(start.slots.map((s) => s.kind)).toEqual(['new', 'saved'])
    expect(start.content.content?.map((n) => n.attrs?.ref)).toEqual([start.slots[0].url, '3'])
    expect(start.content.content?.[1].attrs?.src).toBe('big3')
    expect(start.fileKeys.get(start.slots[0].url)).toBe('f-1')
    expect(start.meta.room).toBeNull()
  })
})
