// 새 글 쓰기·글 고치기 (Single Responsibility: 쓰는 동안의 글·사진 상태) — 화면은 PaperEditor, 보내기는 uploadPost
// 사진은 고르기·끌어다 놓기·붙여넣기(Ctrl+V)·바로 찍기로 넣고, 날짜는 사진에 남은 찍은 날로 맞춘다.
import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useEditorState } from '@tiptap/react'
import { useModalBackButton } from '../../../hooks/useModalBackButton'
import { useWakeLock } from '../../../hooks/useWakeLock'
import { useYegrinaRoomSender } from '../../../hooks/useYegrinaRooms'
import type { YegrinaDocNode, YegrinaPost, YegrinaRoom } from '../../../types/yegrina'
import { confirmDialog } from '../../../utils/confirmDialog'
import { kstDateKey } from '../../../utils/kstTime'
import { showToast } from '../../../utils/toast'
import VerseFinderDialog, { type PickedPassage } from '../../Ministry/VerseFinderDialog'
import { findCaptureDate } from '../captureDate'
import { docToText, PHOTO, settleDoc, textToDoc } from '../yegrinaDoc'
import { PLACES } from '../placeData'
import { findRoom } from '../yegrinaRooms'
import { MAX_BODY, MAX_PHOTOS, dayParts, type PhotoSlot } from '../yegrinaModel'
import { clearDraft, EMPTY_DRAFT, readDraft, writeDraft } from './draft'
import { PhotoTray } from './EditorSides'
import PaperEditor, { type PostMeta } from './PaperEditor'
import { refOf, resolveRef, startUpload, uploadPost } from './uploadPost'
import { insertPhotos, photoRefs, removePhoto, useYegrinaEditor, verseQuote, type PlacedPhoto } from './yegrinaEditor'
import '../yegrinaRich.css'
import './compose.css'

const DRAFT_DELAY_MS = 500

/** 아이폰 HEIC 는 윈도우에서 종류가 빈 값으로 온다 */
const isImage = (file: File) => file.type.startsWith('image/') || /\.hei[cf]$/i.test(file.name)
const toSlots = (files: File[]): PhotoSlot[] =>
  files.map((file) => ({ kind: 'new', file, url: URL.createObjectURL(file) }))

/** 저장된 글을 편집기에 — 글 속 사진 번호에 주소를 붙인다 */
const openDoc = (post: YegrinaPost): YegrinaDocNode => {
  if (!post.body_doc) return textToDoc(post.body ?? '')
  const content = (post.body_doc.content ?? []).flatMap((node) => {
    if (node.type !== PHOTO) return [node]
    const photo = post.photos.find((p) => String(p.id) === String(node.attrs?.ref))
    return photo ? [{ ...node, attrs: { ...node.attrs, src: photo.url } }] : []
  })
  return { type: 'doc', content: content.length > 0 ? content : [{ type: 'paragraph' }] }
}

interface YegrinaComposerProps {
  /** 넘기면 고치기, 없으면 새 이야기 */
  post?: YegrinaPost
  /** 밖에서 먼저 고른 사진 — 창이 열리자마자 담겨 있다 */
  initialFiles?: File[]
  /** 이미 있는 사진첩 이름 */
  albums?: string[]
  /** 고를 수 있는 방 */
  rooms: YegrinaRoom[]
  /** 미리보기 — 서버로 보내지 않고 올리는 흉내만 낸다 */
  demo?: boolean
  onClose: () => void
  /** 서버 내용이 바뀌었을 때 — 목록을 새로 받는다. 새 글을 다 올렸으면 그 글의 날짜를 넘긴다 */
  onChanged: (newDay?: string) => void
}

const YegrinaComposer = ({ post, initialFiles, albums, rooms, demo = false, onClose, onChanged }: YegrinaComposerProps) => {
  const today = kstDateKey(new Date())
  const keepsDraft = !post && !demo
  const [draft] = useState(() => (keepsDraft ? readDraft() : EMPTY_DRAFT))
  const [meta, setMetaState] = useState<PostMeta>({
    title: post?.title ?? draft.title,
    place: post?.place ?? draft.place,
    // 쓰다 만 사이에 숨기거나 지운 방이면 다시 고르게 한다
    room: post ? post.room : findRoom(rooms, draft.room)?.is_hidden === false ? draft.room : null,
    album: post?.album ?? '',
    takenOn: post?.taken_on ?? today,
    isPublished: post?.is_published ?? true,
  })
  const [slots, setSlots] = useState<PhotoSlot[]>(
    () =>
      post?.photos.map((p) => ({ kind: 'saved' as const, id: p.id, url: p.thumb_url || p.url })) ??
      toSlots((initialFiles ?? []).filter(isImage).slice(0, MAX_PHOTOS)),
  )
  /** 날짜를 사진에서 읽어 맞췄다 */
  const [dateFromPhoto, setDateFromPhoto] = useState(false)
  const [findingVerse, setFindingVerse] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const submitting = progress !== null
  // 올리는 동안 휴대폰 화면이 꺼지면 전송이 끊긴다
  useWakeLock(submitting)

  const { send: sendRoom, busy: roomBusy } = useYegrinaRoomSender(demo)

  const [upload] = useState(() => startUpload(post))
  const objectUrls = useRef<string[]>(slots.flatMap((s) => (s.kind === 'new' ? [s.url] : [])))
  /** 날짜를 직접 골랐으면 사진 날짜로 덮어쓰지 않는다 */
  const dateChosen = useRef(!!post)
  const alive = useRef(true)
  /** 고친 데가 있다 */
  const touched = useRef(false)
  const finished = useRef(false)
  const draftTimer = useRef<number | undefined>(undefined)

  const resolve = (ref: string) => resolveRef(upload, ref)
  const placedOf = (slot: PhotoSlot): PlacedPhoto => ({
    ref: refOf(slot),
    src: (slot.kind === 'saved' && upload.fullUrls.get(slot.id)) || slot.url,
  })

  const adoptPhotoDate = useCallback(
    async (files: File[]) => {
      if (dateChosen.current) return
      const date = await findCaptureDate(files, today)
      if (!date || dateChosen.current || !alive.current) return
      dateChosen.current = true
      setMetaState((prev) => ({ ...prev, takenOn: date }))
      setDateFromPhoto(true)
    },
    [today],
  )

  /** 사진 칸에 담고, 담긴 것만 돌려준다 */
  const addFiles = (picked: File[]): PlacedPhoto[] => {
    if (submitting || picked.length === 0) return []
    const images = picked.filter(isImage)
    if (images.length === 0) {
      showToast('사진 파일만 담을 수 있어요', 'info')
      return []
    }
    const left = MAX_PHOTOS - slots.length
    if (images.length > left) showToast(`사진은 한 번에 ${MAX_PHOTOS}장까지 담을 수 있어요`, 'info')
    const added = toSlots(images.slice(0, left))
    objectUrls.current.push(...added.map((s) => s.url))
    touched.current = true
    setSlots((prev) => [...prev, ...added])
    void adoptPhotoDate(images)
    return added.map(placedOf)
  }

  const saveDraft = () => {
    window.clearTimeout(draftTimer.current)
    if (!keepsDraft || !editor || finished.current) return
    const doc = settleDoc(editor.getJSON() as YegrinaDocNode, () => null)
    writeDraft({ title: meta.title, place: meta.place, room: meta.room, doc })
  }
  const latestSave = useRef(saveDraft)
  const saveSoon = () => {
    window.clearTimeout(draftTimer.current)
    draftTimer.current = window.setTimeout(() => latestSave.current(), DRAFT_DELAY_MS)
  }

  const editor = useYegrinaEditor({
    content: post ? openDoc(post) : draft.doc?.content?.length ? draft.doc : textToDoc(draft.body ?? ''),
    onFiles: addFiles,
    onUpdate: () => {
      touched.current = true
      saveSoon()
    },
  })
  const written = useEditorState({
    editor,
    selector: ({ editor: e }) => ({ hasText: !!e?.state.doc.textContent.trim(), refs: e ? photoRefs(e).join('\n') : '' }),
  })
  const used = new Set((written?.refs ?? '').split('\n').map(resolve))
  const currentDoc = () => editor?.getJSON() as YegrinaDocNode
  // 사진이 있던 글에서 사진을 모두 뺄 수는 없다(서버 규칙). 그 밖에는 글만으로도 올린다
  const canSubmit = !submitting && (slots.length > 0 || (!post?.photos.length && !!written?.hasText))

  useEffect(() => {
    latestSave.current = saveDraft
  })
  const setMeta = (patch: Partial<PostMeta>) => {
    touched.current = true
    if (patch.takenOn) {
      dateChosen.current = true
      setDateFromPhoto(false)
    }
    setMetaState((prev) => ({ ...prev, ...patch }))
    saveSoon()
  }

  /** 새 글은 이 기기에 남지만 고치던 글과 고른 사진은 사라진다 */
  const loses = () => (post ? touched.current : slots.some((s) => s.kind === 'new'))
  const asking = useRef(false)
  const close = async () => {
    if (submitting || asking.current) return
    if (loses()) {
      asking.current = true
      const ok = await confirmDialog({
        title: post ? '고치기 그만두기' : '글쓰기 닫기',
        message: post ? '고친 내용을 저장하지 않고 닫을까요?' : '쓰신 글은 남지만, 고른 사진은 다시 담아야 해요. 닫을까요?',
        confirmText: '닫기',
      })
      asking.current = false
      if (!ok) return
    }
    onClose()
  }
  /** 뒤로 가기를 받을 자리를 쌓아 두었다 */
  const [backArmed, setBackArmed] = useState(true)
  useModalBackButton(() => {
    if (!submitting && !loses()) {
      onClose()
      return
    }
    // 뒤로 가기는 쌓아 둔 자리를 이미 써 버렸다 — 다시 쌓은 뒤 닫기 단추처럼 묻는다(올리는 중이면 그대로 둔다)
    setBackArmed(false)
    setTimeout(() => {
      if (!alive.current) return
      flushSync(() => setBackArmed(true))
      void close()
    }, 0)
  }, backArmed)
  useEffect(() => {
    alive.current = true
    const urls = objectUrls.current
    return () => {
      alive.current = false
      latestSave.current()
      // 개발 모드의 두 번 마운트에서 쓰는 중인 주소를 지우지 않게 한 틱 뒤에 확인한다
      setTimeout(() => {
        if (!alive.current) urls.forEach((url) => URL.revokeObjectURL(url))
      }, 0)
    }
  }, [])
  useEffect(() => {
    if (!initialFiles?.length) return
    if (initialFiles.length > MAX_PHOTOS) showToast(`사진은 한 번에 ${MAX_PHOTOS}장까지 담을 수 있어요`, 'info')
    void adoptPhotoDate(initialFiles)
  }, [initialFiles, adoptPhotoDate])

  // 종이를 빗나가 놓거나 붙여도 받는다 — 글 속에 놓은 것은 편집기가 먼저 받아 갔다(defaultPrevented)
  useEffect(() => {
    const handleOver = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
    }
    const handleDrop = (e: DragEvent) => {
      if (e.defaultPrevented || !e.dataTransfer?.types.includes('Files')) return
      e.preventDefault()
      addFiles(Array.from(e.dataTransfer.files))
    }
    const handlePaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter(isImage)
      if (e.defaultPrevented || files.length === 0 || e.clipboardData?.getData('text/plain').trim()) return
      e.preventDefault()
      addFiles(files)
    }
    window.addEventListener('dragover', handleOver)
    window.addEventListener('drop', handleDrop)
    window.addEventListener('paste', handlePaste)
    return () => {
      window.removeEventListener('dragover', handleOver)
      window.removeEventListener('drop', handleDrop)
      window.removeEventListener('paste', handlePaste)
    }
  })

  const removeSlot = (slot: PhotoSlot) => {
    touched.current = true
    setSlots((prev) => prev.filter((s) => s !== slot))
    if (editor) removePhoto(editor, (ref) => resolve(ref) === refOf(slot))
  }
  const dropUnreadable = (slot: PhotoSlot) => {
    if (slot.kind !== 'new') return
    removeSlot(slot)
    showToast(`'${slot.file.name}' 사진은 이 브라우저에서 열 수 없어 뺐어요`, 'error')
  }
  const insertVerse = (passage: PickedPassage, mode: 'quote' | 'inline') => {
    editor?.chain().focus().insertContent(mode === 'quote' ? verseQuote(passage) : `“${passage.text}” (${passage.cite})`).run()
    setFindingVerse(false)
  }

  const save = () => {
    const { month, day } = dayParts(meta.takenOn)
    const doc = currentDoc()
    const input = {
      title: meta.title.trim() || `${month}월 ${day}일`,
      body: docToText(doc),
      place: meta.place.trim(),
      room: meta.room,
      album: meta.album.trim(),
      taken_on: meta.takenOn,
      is_published: meta.isPublished,
    }
    return uploadPost({ state: upload, input, doc, slots, onSlots: setSlots, onProgress: setProgress })
  }

  const submit = async () => {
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
      finished.current = true
      if (keepsDraft) clearDraft()
      showToast(post ? '고쳤어요' : '올렸어요', 'success')
      onChanged(post ? undefined : meta.takenOn)
      onClose()
    } catch (err) {
      setError(`${err instanceof Error ? err.message : '올리지 못했습니다'} 다시 누르면 남은 것부터 이어서 올려요.`)
      if (upload.postId !== null) onChanged()
    } finally {
      setProgress(null)
    }
  }

  if (!editor) return null
  return (
    <>
      <PaperEditor
        editor={editor}
        heading={post ? '글 고치기' : '새 글 쓰기'}
        submitLabel={post ? '저장하기' : '올리기'}
        progress={progress}
        canSubmit={canSubmit}
        error={error}
        maxLength={MAX_BODY}
        meta={meta}
        setMeta={setMeta}
        rooms={rooms}
        roomBusy={roomBusy}
        onCreateRoom={async (room) => {
          const known = new Set(rooms.map((r) => r.slug))
          const made = (await sendRoom({ type: 'create', ...room }))?.find((r) => !known.has(r.slug))
          if (made) setMeta({ room: made.slug })
          return made !== undefined
        }}
        today={today}
        albums={slots.length > 0 ? [...new Set([...(albums ?? []), ...PLACES.map((p) => p.name)])] : null}
        dateNote={dateFromPhoto ? '사진을 찍은 날로 맞췄어요' : null}
        onClose={() => void close()}
        onSubmit={() => void submit()}
        onFiles={(files) => insertPhotos(editor, addFiles(files))}
        onVerse={() => setFindingVerse(true)}
        tray={
          <PhotoTray
            editor={editor}
            slots={slots}
            placedOf={placedOf}
            used={used}
            onOrder={(next) => {
              touched.current = true
              setSlots(next)
            }}
            onFiles={addFiles}
            onRemove={removeSlot}
            onBroken={dropUnreadable}
          />
        }
      />
      {findingVerse && <VerseFinderDialog language="ko" onInsert={insertVerse} onClose={() => setFindingVerse(false)} />}
    </>
  )
}

export default YegrinaComposer
