// 사진 올리기·고치기 창 (Single Responsibility: 예그리나 글 입력과 사진 나눠 올리기)
// 사진은 3장씩 차례로 보낸다 — 중간에 끊겨도 올라간 사진은 남고, 다시 누르면 나머지만 올린다.
// 새 이야기는 사진이 다 올라갈 때까지 비공개로 두었다가 마지막에 공개한다.
import { useEffect, useRef, useState } from 'react'
import { createYegrinaPost, syncYegrinaPhotos, updateYegrinaPost } from '../../api/yegrina'
import DatePicker from '../../components/common/DatePicker'
import { FieldGroup, QuickChip } from '../../components/common/ComposerFields'
import { useModalBackButton } from '../../hooks/useModalBackButton'
import type { YegrinaPost, YegrinaPostInput } from '../../types/yegrina'
import { resizeImageToBlob } from '../../utils/imageResize'
import { kstDateKey } from '../../utils/kstTime'
import { showToast } from '../../utils/toast'
import AdminComposerShell from '../Admin/components/AdminComposerShell'
import { ComposerFooter } from '../Admin/components/AdminFormBits'
import { MAX_PHOTOS, adoptSaved, buildOrder, dayParts, type PhotoSlot } from './yegrinaModel'

const BATCH = 3
const UPLOAD_EDGE = 1600
const INPUT =
  'w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-white/[0.03] text-[16px] text-ink-strong placeholder:text-gray-400 dark:placeholder:text-white/30 focus:outline-none focus:border-brand transition-colors'

const savedIds = (slots: PhotoSlot[]) => slots.flatMap((s) => (s.kind === 'saved' ? [s.id] : [])).join(',')

const shrink = async (slot: PhotoSlot): Promise<Blob> => {
  if (slot.kind !== 'new') throw new Error('이미 올라간 사진입니다')
  try {
    return await resizeImageToBlob(slot.file, UPLOAD_EDGE, 0.85, true)
  } catch {
    throw new Error(`'${slot.file.name}' 사진을 읽지 못했어요. 이 사진을 빼고 다시 올려 주세요.`)
  }
}

interface YegrinaComposerProps {
  /** 넘기면 고치기, 없으면 새 이야기 */
  post?: YegrinaPost
  onClose: () => void
  /** 서버 내용이 바뀌었을 때 — 목록을 새로 받는다 */
  onChanged: () => void
}

const YegrinaComposer = ({ post, onClose, onChanged }: YegrinaComposerProps) => {
  const today = kstDateKey(new Date())
  const [title, setTitle] = useState(post?.title ?? '')
  const [body, setBody] = useState(post?.body ?? '')
  const [place, setPlace] = useState(post?.place ?? '')
  const [takenOn, setTakenOn] = useState(post?.taken_on ?? today)
  const [isPublished, setIsPublished] = useState(post?.is_published ?? true)
  const [slots, setSlots] = useState<PhotoSlot[]>(
    () => post?.photos.map((p) => ({ kind: 'saved' as const, id: p.id, url: p.thumb_url || p.url })) ?? [],
  )
  const [progress, setProgress] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const submitting = progress !== null

  /** 서버에 만들어진 글 — 새 이야기도 첫 묶음이 올라가면 생긴다 */
  const postId = useRef<number | null>(post?.id ?? null)
  const serverIds = useRef(savedIds(slots))
  const objectUrls = useRef<string[]>([])

  const close = () => {
    if (!submitting) onClose()
  }
  useModalBackButton(onClose)
  useEffect(() => {
    const urls = objectUrls.current
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  const addFiles = (picked: File[]) => {
    const images = picked.filter((f) => f.type.startsWith('image/'))
    const room = MAX_PHOTOS - slots.length
    if (images.length > room) showToast(`사진은 한 번에 ${MAX_PHOTOS}장까지 담을 수 있어요`, 'info')
    const added = images.slice(0, room).map((file): PhotoSlot => {
      const url = URL.createObjectURL(file)
      objectUrls.current.push(url)
      return { kind: 'new', file, url }
    })
    setSlots((prev) => [...prev, ...added])
  }

  const makeCover = (index: number) =>
    setSlots((prev) => [prev[index], ...prev.filter((_, i) => i !== index)])

  const save = async () => {
    const { month, day } = dayParts(takenOn)
    const input: YegrinaPostInput = {
      title: title.trim() || `${month}월 ${day}일`,
      body: body.trim(),
      place: place.trim(),
      taken_on: takenOn,
      is_published: isPublished,
    }
    let work = slots
    const waiting = () => work.filter((s) => s.kind === 'new')
    const total = waiting().length
    const report = () => setProgress(total > 0 ? `사진 올리는 중 ${total - waiting().length}/${total}` : '저장 중…')
    const settle = (sent: PhotoSlot[], saved: YegrinaPost) => {
      work = adoptSaved(work, sent, saved.photos)
      serverIds.current = saved.photos.map((p) => p.id).join(',')
      setSlots(work)
      report()
    }

    report()
    if (postId.current === null) {
      const batch = waiting().slice(0, BATCH)
      const created = await createYegrinaPost({ ...input, is_published: false }, await Promise.all(batch.map(shrink)))
      postId.current = created.id
      settle(batch, created)
    }
    while (waiting().length > 0 || savedIds(work) !== serverIds.current) {
      const batch = waiting().slice(0, BATCH)
      const { order, sent } = buildOrder(work, batch)
      settle(sent, await syncYegrinaPhotos(postId.current, order, await Promise.all(batch.map(shrink))))
    }
    await updateYegrinaPost(postId.current, input)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting || slots.length === 0) return
    setError(null)
    try {
      await save()
      showToast(post ? '고쳤어요' : '사진을 올렸어요', 'success')
      onChanged()
      onClose()
    } catch (err) {
      setError(`${err instanceof Error ? err.message : '올리지 못했습니다'} 다시 누르면 남은 것부터 이어서 올려요.`)
      if (postId.current !== null) onChanged()
    } finally {
      setProgress(null)
    }
  }

  return (
    <AdminComposerShell
      eyebrow="예그리나"
      title={post ? '이야기 고치기' : '사진 올리기'}
      onClose={close}
      closeOnBackdrop={false}
      as="form"
      onSubmit={handleSubmit}
      gridCols="lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]"
      footer={
        <ComposerFooter
          onClose={close}
          canSubmit={slots.length > 0 && !submitting}
          submitting={submitting}
          submitLabel={post ? '저장하기' : '올리기'}
          submittingLabel={progress}
          cancelDisabled
        />
      }
      columns={[
        <fieldset key="photos" disabled={submitting} className="space-y-4">
          <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-[var(--brand-glow)] bg-[var(--brand-soft)] px-5 py-8 text-center hover:bg-[var(--brand-soft-strong)] transition-colors">
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                addFiles(Array.from(e.target.files ?? []))
                e.target.value = ''
              }}
            />
            <span className="block text-[18px] font-bold text-ink-strong">사진 고르기</span>
            <span className="block mt-1 text-[14px] text-gray-600 dark:text-white/60">
              여러 장을 한꺼번에 골라도 돼요 (최대 {MAX_PHOTOS}장)
            </span>
          </label>
          {slots.length > 0 && (
            <ul className="grid grid-cols-3 gap-2">
              {slots.map((slot, i) => (
                <li key={slot.kind === 'saved' ? slot.id : slot.url} className="relative aspect-square overflow-hidden rounded-xl bg-[var(--surface-inset)]">
                  <img src={slot.url} alt={`고른 사진 ${i + 1}`} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setSlots((prev) => prev.filter((s) => s !== slot))}
                    aria-label={`사진 ${i + 1} 빼기`}
                    className="absolute right-1 top-1 h-9 w-9 rounded-full bg-black/60 text-[18px] leading-none text-white"
                  >
                    ×
                  </button>
                  {i === 0 ? (
                    <span className="absolute bottom-1 left-1 rounded-full bg-brand px-2.5 py-1 text-[12px] font-bold text-white">대표</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => makeCover(i)}
                      className="absolute bottom-1 left-1 rounded-full bg-black/60 px-2.5 py-1 text-[12px] font-bold text-white"
                    >
                      맨 앞으로
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </fieldset>,
        <fieldset key="text" disabled={submitting} className="space-y-5">
          <FieldGroup label="제목">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              aria-label="제목"
              placeholder="비워 두면 날짜가 제목이 돼요"
              className={INPUT}
            />
          </FieldGroup>
          <FieldGroup label="이야기">
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={5000}
              rows={6}
              aria-label="이야기"
              placeholder="그날의 마음을 편하게 적어 주세요. 사진만 올려도 괜찮아요."
              className={`${INPUT} resize-none leading-[1.7]`}
            />
          </FieldGroup>
          <FieldGroup label="사진 속 날짜">
            <DatePicker value={takenOn} onChange={setTakenOn} maxDate={today} large className={`${INPUT} flex items-center justify-between text-left`} />
          </FieldGroup>
          <FieldGroup label="장소">
            <input
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              maxLength={100}
              aria-label="장소"
              placeholder="예) 강화도 바닷가"
              className={INPUT}
            />
          </FieldGroup>
          <FieldGroup label="누구에게 보일까요">
            <div className="flex gap-2">
              <QuickChip active={isPublished} onClick={() => setIsPublished(true)}>성도님 모두</QuickChip>
              <QuickChip active={!isPublished} onClick={() => setIsPublished(false)}>비공개</QuickChip>
            </div>
          </FieldGroup>
          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-600 dark:bg-red-500/10 dark:text-red-300">
              {error}
            </p>
          )}
        </fieldset>,
      ]}
    />
  )
}

export default YegrinaComposer
