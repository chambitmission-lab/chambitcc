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
import { docToText, settleDoc } from '../yegrinaDoc'
import { PLACES } from '../placeData'
import { MAX_BODY, MAX_PHOTOS, dayParts, type PhotoSlot } from '../yegrinaModel'
import { clearDraft, draftKey, isEmptyDraft, postBase, readDraft, sweepDrafts, writeDraft, type Draft } from './draft'
import DraftGate from './DraftGate'
import { keepPhoto, newFileKey } from './draftPhotos'
import { PhotoTray } from './EditorSides'
import PaperEditor, { type PostMeta } from './PaperEditor'
import { freshStart, isImage, resumeStart, toSlots, type Start } from './start'
import { refOf, resolveRef, startUpload, uploadPost } from './uploadPost'
import { useDictation } from './useDictation'
import { insertPhotos, photoRefs, removePhoto, useYegrinaEditor, verseQuote, type PlacedPhoto } from './yegrinaEditor'
import '../yegrinaRich.css'
import './compose.css'

const DRAFT_DELAY_MS = 500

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
  /** newDay: 새 글이 놓인 날. saved: 고친 글(서버가 돌려준 모습) — 끊겨서 어디까지 됐는지 모르면 둘 다 없다 */
  onChanged: (newDay?: string, saved?: YegrinaPost) => void
}

const Composer = ({ post, initialFiles, albums, rooms, demo = false, start, onClose, onChanged }: YegrinaComposerProps & { start: Start }) => {
  const today = kstDateKey(new Date())
  const key = draftKey(post, demo)
  const [meta, setMetaState] = useState(start.meta)
  const [slots, setSlots] = useState(start.slots)
  /** 날짜를 사진에서 읽어 맞췄다 */
  const [dateFromPhoto, setDateFromPhoto] = useState(false)
  const [findingVerse, setFindingVerse] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const submitting = progress !== null
  const { send: sendRoom, busy: roomBusy } = useYegrinaRoomSender(demo)

  const [upload] = useState(() => startUpload(post))
  const [base] = useState(() => post && postBase(post))
  const objectUrls = useRef<string[]>(slots.flatMap((s) => (s.kind === 'new' ? [s.url] : [])))
  /** 날짜를 직접 골랐으면 사진 날짜로 덮어쓰지 않는다 */
  const dateChosen = useRef(start.dateChosen)
  const alive = useRef(true)
  /** 고친 데가 있다 */
  const touched = useRef(start.resumed || !!initialFiles?.length)
  const finished = useRef(false)
  const draftTimer = useRef<number | undefined>(undefined)
  /** 이 기기에 남긴 때. 못 남겼으면 'failed' */
  const [kept, setKept] = useState<number | 'failed' | null>(null)
  const fileKeys = useRef(start.fileKeys)
  /** 아직 보관하는 중인 사진과 보관하지 못한 사진의 주소 */
  const unkept = useRef(new Set<string>())

  const resolve = (ref: string) => resolveRef(upload, ref)
  const placedOf = (slot: PhotoSlot): PlacedPhoto => ({
    ref: refOf(slot),
    src: (slot.kind === 'saved' && upload.fullUrls.get(slot.id)) || slot.url,
  })

  /** 사진 파일을 이 기기에 보관한다 — 창을 닫았다 열어도 다시 고르지 않는다 */
  const keepFiles = useCallback((added: PhotoSlot[]) => {
    for (const slot of added) {
      if (slot.kind !== 'new' || fileKeys.current.has(slot.url)) continue
      const name = newFileKey()
      fileKeys.current.set(slot.url, name)
      unkept.current.add(slot.url)
      void keepPhoto(name, slot.file).then((ok) => {
        if (ok) unkept.current.delete(slot.url)
        if (alive.current) latestSave.current()
      })
    }
  }, [])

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
    keepFiles(added)
    void adoptPhotoDate(images)
    return added.map(placedOf)
  }

  /** 보관한 이름 — 올리다 끊긴 사진도 처음 고른 파일로 되살린다 */
  const keptName = (slot: PhotoSlot) => {
    if (slot.kind === 'new') return fileKeys.current.get(slot.url) ?? null
    const first = [...upload.savedRefs].find(([, id]) => id === String(slot.id))?.[0]
    return (first && fileKeys.current.get(first)) || String(slot.id)
  }
  /** 지금 닫아도 잃을 것이 없으면 true */
  const saveDraft = (): boolean => {
    window.clearTimeout(draftTimer.current)
    if (!editor || finished.current || !touched.current) return true
    const names = new Map(slots.map((slot) => [refOf(slot), keptName(slot)]))
    const draft: Draft = {
      title: meta.title,
      place: meta.place,
      room: meta.room,
      album: meta.album,
      takenOn: dateChosen.current ? meta.takenOn : undefined,
      isPublished: meta.isPublished,
      photos: [...names.values()].filter((name) => name !== null),
      doc: settleDoc(editor.getJSON() as YegrinaDocNode, (ref) => names.get(resolve(ref)) ?? null),
      base,
    }
    if (!post && isEmptyDraft(draft)) {
      clearDraft(key)
      setKept(null)
      return true
    }
    const ok = writeDraft(key, draft) && !slots.some((slot) => unkept.current.has(slot.url))
    setKept(ok ? Date.now() : 'failed')
    return ok
  }
  const latestSave = useRef(saveDraft)
  const saveSoon = () => {
    window.clearTimeout(draftTimer.current)
    draftTimer.current = window.setTimeout(() => latestSave.current(), DRAFT_DELAY_MS)
  }

  const editor = useYegrinaEditor({
    content: start.content,
    onFiles: addFiles,
    onUpdate: () => {
      touched.current = true
      saveSoon()
    },
  })
  const voice = useDictation(editor)
  // 올리거나 말로 쓰는 동안 화면이 꺼지면 끊긴다
  useWakeLock(submitting || voice.on)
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

  // 사진을 담거나 빼거나 차례를 바꿔도 남긴다
  useEffect(() => {
    if (touched.current) saveSoon()
  }, [slots])

  const leave = () => {
    if (touched.current && readDraft(key)) showToast(post ? '고치시던 내용을 이 기기에 남겨 두었어요' : '쓰시던 글을 이 기기에 남겨 두었어요', 'info')
    onClose()
  }
  const asking = useRef(false)
  const close = async () => {
    if (submitting || asking.current) return
    voice.finish()
    if (!saveDraft()) {
      asking.current = true
      const ok = await confirmDialog({
        title: post ? '고치기 그만두기' : '글쓰기 닫기',
        message: '아직 이 기기에 다 저장하지 못했어요. 그래도 닫을까요?',
        confirmText: '닫기',
      })
      asking.current = false
      if (!ok) return
      onClose()
      return
    }
    leave()
  }
  /** 뒤로 가기를 받을 자리를 쌓아 두었다 */
  const [backArmed, setBackArmed] = useState(true)
  useModalBackButton(() => {
    if (!submitting) voice.finish()
    if (!submitting && saveDraft()) {
      leave()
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
    // 휴대폰·태블릿은 다른 앱으로 넘어간 채 꺼지기도 한다
    const saveNow = () => {
      if (document.visibilityState === 'hidden') latestSave.current()
    }
    document.addEventListener('visibilitychange', saveNow)
    return () => {
      document.removeEventListener('visibilitychange', saveNow)
      alive.current = false
      latestSave.current()
      // 개발 모드의 두 번 마운트에서 쓰는 중인 주소를 지우지 않게 한 틱 뒤에 확인한다
      setTimeout(() => {
        if (!alive.current) urls.forEach((url) => URL.revokeObjectURL(url))
      }, 0)
    }
  }, [])
  useEffect(() => {
    keepFiles(start.slots)
    if (!initialFiles?.length) return
    if (initialFiles.length > MAX_PHOTOS) showToast(`사진은 한 번에 ${MAX_PHOTOS}장까지 담을 수 있어요`, 'info')
    void adoptPhotoDate(initialFiles)
  }, [initialFiles, adoptPhotoDate, keepFiles, start])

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
    voice.finish()
    setError(null)
    try {
      if (demo) {
        setProgress('사진 올리는 중 (미리보기)')
        await new Promise((resolve) => setTimeout(resolve, 1200))
        finished.current = true
        clearDraft(key)
        showToast('미리보기라 실제로 올라가지는 않았어요', 'info')
        onClose()
        return
      }
      const saved = await save()
      finished.current = true
      clearDraft(key)
      showToast(post ? '고쳤어요' : '올렸어요', 'success')
      onChanged(post ? undefined : meta.takenOn, post ? saved : undefined)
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
        kept={kept}
        voice={voice}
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

/** 쓰다 만 글이 있으면 먼저 묻고, 없으면 바로 종이를 편다 */
const YegrinaComposer = (props: YegrinaComposerProps) => {
  const { post, initialFiles, rooms, demo } = props
  const today = kstDateKey(new Date())
  const key = draftKey(post, demo)
  const [draft] = useState(() => readDraft(key))
  const [start, setStart] = useState(() => (draft ? null : freshStart(post, rooms, today, initialFiles)))
  useEffect(sweepDrafts, [])
  if (start) return <Composer {...props} start={start} />
  if (!draft) return null
  return (
    <DraftGate
      draft={draft}
      editing={!!post}
      changed={!!post && draft.base !== postBase(post)}
      onResume={async () => {
        const { start: resumed, missing } = await resumeStart(draft, post, rooms, today, initialFiles)
        if (missing > 0) showToast(`사진 ${missing}장은 이 기기에 남아 있지 않아 다시 담아 주세요`, 'info')
        setStart(resumed)
      }}
      onFresh={() => {
        clearDraft(key)
        setStart(freshStart(post, rooms, today, initialFiles))
      }}
      onClose={props.onClose}
    />
  )
}

export default YegrinaComposer
