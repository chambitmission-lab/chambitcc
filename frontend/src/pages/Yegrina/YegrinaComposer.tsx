// 사진 올리기·고치기 창 (Single Responsibility: 예그리나 글 입력과 사진 나눠 올리기)
// 사진은 3장씩 차례로 보낸다 — 중간에 끊겨도 올라간 사진은 남고, 다시 누르면 나머지만 올린다.
// 사진은 고르기·끌어다 놓기·붙여넣기(Ctrl+V)·바로 찍기로 넣고, 날짜는 사진에 남은 찍은 날로 맞춘다.
// 새 이야기는 사진이 다 올라갈 때까지 비공개로 두었다가 마지막에 공개한다.
import { useCallback, useEffect, useRef, useState } from 'react'
import { createYegrinaPost, syncYegrinaPhotos, updateYegrinaPost } from '../../api/yegrina'
import DatePicker from '../../components/common/DatePicker'
import { FieldGroup, QuickChip } from '../../components/common/ComposerFields'
import { useFileDrop } from '../../hooks/useFileDrop'
import { useModalBackButton } from '../../hooks/useModalBackButton'
import { useWakeLock } from '../../hooks/useWakeLock'
import type { YegrinaPost, YegrinaPostInput, YegrinaRoom } from '../../types/yegrina'
import { resizeImageToBlob } from '../../utils/imageResize'
import { kstDateKey } from '../../utils/kstTime'
import { safeStorage } from '../../utils/safeStorage'
import { showToast } from '../../utils/toast'
import AdminComposerShell from '../Admin/components/AdminComposerShell'
import { ComposerFooter } from '../Admin/components/AdminFormBits'
import { findCaptureDate } from './captureDate'
import { ALBUM_IDEAS, ROOM_LABELS, SHELVES } from './yegrinaRooms'
import { MAX_BODY, MAX_PHOTOS, adoptSaved, buildOrder, dayParts, moveSlot, type PhotoSlot } from './yegrinaModel'

const BATCH = 3
const UPLOAD_EDGE = 1600
const INPUT =
  'w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-white/[0.03] text-[16px] text-ink-strong placeholder:text-gray-400 dark:placeholder:text-white/30 focus:outline-none focus:border-brand transition-colors'

const PICK =
  'cursor-pointer rounded-2xl px-4 py-6 text-center transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-brand'

/** 쓰다 만 글 — 창을 닫거나 앱이 꺼져도 다음에 이어 쓴다(사진은 남길 수 없다) */
const DRAFT_KEY = 'yegrina:draft'
interface Draft {
  title: string
  body: string
  place: string
  room: YegrinaRoom | null
}
const EMPTY_DRAFT: Draft = { title: '', body: '', place: '', room: 'today' }
const readDraft = (): Draft => ({ ...EMPTY_DRAFT, ...(safeStorage.getJson(DRAFT_KEY) as Partial<Draft> | null | undefined) })

const Choice = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`min-h-[44px] rounded-xl px-4 text-[16px] font-semibold transition-colors ${active ? 'bg-brand text-white' : 'bg-[var(--surface-inset)] text-ink-strong hover:bg-[var(--brand-soft-strong)]'}`}
  >
    {children}
  </button>
)

/** 아이폰 HEIC 는 윈도우에서 종류가 빈 값으로 온다 */
const isImage = (file: File) => file.type.startsWith('image/') || /\.hei[cf]$/i.test(file.name)
const toSlots = (files: File[]): PhotoSlot[] =>
  files.map((file) => ({ kind: 'new', file, url: URL.createObjectURL(file) }))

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
  /** 밖에서 먼저 고른 사진 — 창이 열리자마자 담겨 있다 */
  initialFiles?: File[]
  /** 이미 있는 사진첩 이름 */
  albums?: string[]
  /** 미리보기 — 서버로 보내지 않고 올리는 흉내만 낸다 */
  demo?: boolean
  onClose: () => void
  /** 서버 내용이 바뀌었을 때 — 목록을 새로 받는다. 새 글을 다 올렸으면 그 글의 날짜를 넘긴다 */
  onChanged: (newDay?: string) => void
}

const YegrinaComposer = ({ post, initialFiles, albums, demo = false, onClose, onChanged }: YegrinaComposerProps) => {
  const today = kstDateKey(new Date())
  const keepsDraft = !post && !demo
  const [draft] = useState(() => (keepsDraft ? readDraft() : EMPTY_DRAFT))
  const [title, setTitle] = useState(post?.title ?? draft.title)
  const [body, setBody] = useState(post?.body ?? draft.body)
  const [place, setPlace] = useState(post?.place ?? draft.place)
  const [room, setRoom] = useState<YegrinaRoom | null>(post ? post.room : draft.room)
  const [album, setAlbum] = useState(post?.album ?? '')
  const [takenOn, setTakenOn] = useState(post?.taken_on ?? today)
  const [isPublished, setIsPublished] = useState(post?.is_published ?? true)
  const [slots, setSlots] = useState<PhotoSlot[]>(
    () =>
      post?.photos.map((p) => ({ kind: 'saved' as const, id: p.id, url: p.thumb_url || p.url })) ??
      toSlots((initialFiles ?? []).filter(isImage).slice(0, MAX_PHOTOS)),
  )
  /** 날짜를 사진에서 읽어 맞췄다 */
  const [dateFromPhoto, setDateFromPhoto] = useState(false)
  /** 휴대폰에서는 날짜·장소·공개를 접어 둔다 */
  const [showDetails, setShowDetails] = useState(!!post)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [progress, setProgress] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const submitting = progress !== null
  // 사진이 있던 글에서 사진을 모두 뺄 수는 없다(서버 규칙). 그 밖에는 글만으로도 올린다
  const canSubmit = !submitting && (slots.length > 0 || (!post?.photos.length && body.trim().length > 0))
  // 올리는 동안 휴대폰 화면이 꺼지면 전송이 끊긴다
  useWakeLock(submitting)

  /** 서버에 만들어진 글 — 새 이야기도 첫 묶음이 올라가면 생긴다 */
  const postId = useRef<number | null>(post?.id ?? null)
  const serverIds = useRef(savedIds(slots))
  const objectUrls = useRef<string[]>(slots.flatMap((s) => (s.kind === 'new' ? [s.url] : [])))
  /** 날짜를 직접 골랐으면 사진 날짜로 덮어쓰지 않는다 */
  const dateChosen = useRef(!!post)
  const alive = useRef(true)

  const close = () => {
    if (!submitting) onClose()
  }
  useModalBackButton(onClose)
  useEffect(() => {
    alive.current = true
    const urls = objectUrls.current
    return () => {
      alive.current = false
      // 개발 모드의 두 번 마운트에서 쓰는 중인 주소를 지우지 않게 한 틱 뒤에 확인한다
      setTimeout(() => {
        if (!alive.current) urls.forEach((url) => URL.revokeObjectURL(url))
      }, 0)
    }
  }, [])
  useEffect(() => {
    if (keepsDraft) safeStorage.setJson(DRAFT_KEY, { title, body, place, room })
  }, [keepsDraft, title, body, place, room])

  const adoptPhotoDate = useCallback(
    async (files: File[]) => {
      if (dateChosen.current) return
      const date = await findCaptureDate(files, today)
      if (!date || dateChosen.current || !alive.current) return
      dateChosen.current = true
      setTakenOn(date)
      setDateFromPhoto(true)
    },
    [today],
  )
  useEffect(() => {
    if (!initialFiles?.length) return
    if (initialFiles.length > MAX_PHOTOS) showToast(`사진은 한 번에 ${MAX_PHOTOS}장까지 담을 수 있어요`, 'info')
    void adoptPhotoDate(initialFiles)
  }, [initialFiles, adoptPhotoDate])

  const addFiles = (picked: File[]) => {
    if (submitting || picked.length === 0) return
    const images = picked.filter(isImage)
    if (images.length === 0) {
      showToast('사진 파일만 담을 수 있어요', 'info')
      return
    }
    const room = MAX_PHOTOS - slots.length
    if (images.length > room) showToast(`사진은 한 번에 ${MAX_PHOTOS}장까지 담을 수 있어요`, 'info')
    const added = toSlots(images.slice(0, room))
    objectUrls.current.push(...added.map((s) => s.url))
    setSlots((prev) => [...prev, ...added])
    void adoptPhotoDate(images)
  }
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    addFiles(Array.from(e.target.files ?? []))
    e.target.value = ''
  }
  const fileOver = useFileDrop(true, addFiles)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter(isImage)
      if (files.length === 0) return
      e.preventDefault()
      addFiles(files)
    }
    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  })

  const dropUnreadable = (slot: PhotoSlot) => {
    if (slot.kind !== 'new') return
    setSlots((prev) => prev.filter((s) => s !== slot))
    showToast(`'${slot.file.name}' 사진은 이 브라우저에서 열 수 없어 뺐어요`, 'error')
  }

  const save = async () => {
    const { month, day } = dayParts(takenOn)
    const input: YegrinaPostInput = {
      title: title.trim() || `${month}월 ${day}일`,
      body: body.trim(),
      place: place.trim(),
      room,
      album: album.trim(),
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
    if (!canSubmit) return
    setError(null)
    try {
      if (demo) {
        setProgress('사진 올리는 중 (미리보기)')
        await new Promise((resolve) => setTimeout(resolve, 1200))
        showToast('미리보기라 실제로 올라가지는 않았어요', 'info')
        onClose()
        return
      }
      await save()
      if (keepsDraft) safeStorage.remove(DRAFT_KEY)
      showToast(post ? '고쳤어요' : '올렸어요', 'success')
      onChanged(post ? undefined : takenOn)
      onClose()
    } catch (err) {
      setError(`${err instanceof Error ? err.message : '올리지 못했습니다'} 다시 누르면 남은 것부터 이어서 올려요.`)
      if (postId.current !== null) onChanged()
    } finally {
      setProgress(null)
    }
  }

  const { month, day } = dayParts(takenOn)

  return (
    <AdminComposerShell
      eyebrow="예그리나"
      title={post ? '글 고치기' : '새 글 쓰기'}
      onClose={close}
      closeOnBackdrop={false}
      as="form"
      onSubmit={handleSubmit}
      gridCols="lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]"
      footer={
        <ComposerFooter
          onClose={close}
          canSubmit={canSubmit}
          submitting={submitting}
          submitLabel={post ? '저장하기' : '올리기'}
          submittingLabel={progress}
          cancelDisabled
        />
      }
      columns={[
        <fieldset key="photos" disabled={submitting} className="space-y-4">
          <div className="flex gap-2">
            <label
              className={`${PICK} flex-1 border-2 border-dashed lg:py-9 ${fileOver ? 'border-brand bg-[var(--brand-soft-strong)]' : 'border-[var(--brand-glow)] bg-[var(--brand-soft)] hover:bg-[var(--brand-soft-strong)]'}`}
            >
              <input type="file" accept="image/*" multiple className="sr-only" onChange={pick} />
              <span className="block text-[18px] font-bold text-ink-strong">
                {fileOver ? '여기에 놓으세요' : slots.length > 0 ? '사진 더 고르기' : '사진 고르기'}
              </span>
              <span className="mt-1 hidden text-[14px] text-gray-600 dark:text-white/60 lg:block">
                폴더에서 끌어다 놓거나 복사한 사진을 붙여넣어도(Ctrl+V) 돼요
              </span>
              <span className="mt-1 block text-[14px] text-gray-600 dark:text-white/60">
                {slots.length > 0 ? `${slots.length}장 담았어요` : '여러 장을 한꺼번에'} (최대 {MAX_PHOTOS}장)
              </span>
            </label>
            {/* 카메라가 바로 열리는 칸 — 손가락으로 쓰는 기기에서만 */}
            <label className={`${PICK} hidden w-[34%] bg-[var(--surface-inset)] [@media(pointer:coarse)]:block`}>
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={pick} />
              <span className="block text-[18px] font-bold text-ink-strong">바로 찍기</span>
              <span className="mt-1 block text-[14px] text-gray-600 dark:text-white/60">카메라 열기</span>
            </label>
          </div>
          {slots.length > 1 && (
            <p className="hidden text-[14px] text-gray-600 dark:text-white/60 lg:block">사진을 끌어서 순서를 바꿀 수 있어요. 맨 앞 사진이 대표예요.</p>
          )}
          {slots.length > 0 && (
            <ul className="grid grid-cols-3 gap-2">
              {slots.map((slot, i) => (
                <li
                  key={slot.kind === 'saved' ? slot.id : slot.url}
                  draggable={!submitting}
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move'
                    e.dataTransfer.setData('text/plain', String(i))
                    setDragFrom(i)
                  }}
                  onDragOver={(e) => {
                    if (dragFrom !== null) e.preventDefault()
                  }}
                  onDrop={(e) => {
                    if (dragFrom === null) return
                    e.preventDefault()
                    setSlots((prev) => moveSlot(prev, dragFrom, i))
                    setDragFrom(null)
                  }}
                  onDragEnd={() => setDragFrom(null)}
                  className={`relative aspect-square overflow-hidden rounded-xl bg-[var(--surface-inset)] lg:cursor-grab ${dragFrom === i ? 'opacity-40' : ''}`}
                >
                  <img
                    src={slot.url}
                    alt={`고른 사진 ${i + 1}`}
                    draggable={false}
                    onError={() => dropUnreadable(slot)}
                    className="h-full w-full object-cover"
                  />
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
                      onClick={() => setSlots((prev) => moveSlot(prev, i, 0))}
                      className="absolute bottom-1 left-1 rounded-full bg-black/60 px-2.5 py-1 text-[12px] font-bold text-white"
                    >
                      맨 앞으로
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {slots.length > 0 && (
            <FieldGroup label="어느 사진첩에 넣을까요 (안 넣어도 돼요)">
              <input
                value={album}
                onChange={(e) => setAlbum(e.target.value)}
                maxLength={40}
                aria-label="사진첩 이름"
                placeholder="아래에서 고르거나 새 이름을 적어 주세요"
                className={INPUT}
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {(albums?.length ? albums : ALBUM_IDEAS).map((name) => (
                  <Choice key={name} active={album.trim() === name} onClick={() => setAlbum(album.trim() === name ? '' : name)}>{name}</Choice>
                ))}
              </div>
            </FieldGroup>
          )}
        </fieldset>,
        <fieldset key="text" disabled={submitting} className="space-y-5">
          <FieldGroup label="어느 방에 쓸까요">
            <div className="flex flex-wrap gap-2">
              {SHELVES.flatMap((s) => s.rooms).map((r) => (
                <Choice key={r} active={room === r} onClick={() => setRoom(room === r ? null : r)}>{ROOM_LABELS[r].ko}</Choice>
              ))}
            </div>
          </FieldGroup>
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
          <FieldGroup label="글">
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={MAX_BODY}
              rows={10}
              aria-label="글"
              placeholder="그날의 마음을 편하게 적어 주세요. 사진만 올려도 괜찮아요."
              className={`${INPUT} resize-y leading-[1.8]`}
            />
          </FieldGroup>
          <button
            type="button"
            onClick={() => setShowDetails(true)}
            className={`w-full items-center justify-between rounded-xl bg-[var(--surface-inset)] px-4 py-3.5 text-left text-[15px] text-ink-strong lg:hidden ${showDetails ? 'hidden' : 'flex'}`}
          >
            <span>
              {month}월 {day}일{place.trim() && ` · ${place.trim()}`} · {isPublished ? '성도님 모두' : '비공개'}
            </span>
            <span className="font-bold text-brand">바꾸기</span>
          </button>
          <div className={`space-y-5 ${showDetails ? '' : 'hidden lg:block'}`}>
          <FieldGroup label="날짜">
            <DatePicker
              value={takenOn}
              onChange={(date) => {
                dateChosen.current = true
                setDateFromPhoto(false)
                setTakenOn(date)
              }} maxDate={today} large className={`${INPUT} flex items-center justify-between text-left`} />
            {dateFromPhoto && (
              <p className="mt-2 text-[14px] text-gray-600 dark:text-white/60">사진을 찍은 날로 맞췄어요</p>
            )}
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
          </div>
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
