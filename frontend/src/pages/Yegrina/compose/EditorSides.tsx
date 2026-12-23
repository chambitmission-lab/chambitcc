// 글 곁의 칸 — 사진, 말씀, 지난해 이맘때 글. 모두 글 속으로 이어지는 것만 둔다
import { useState } from 'react'
import type { Editor } from '@tiptap/react'
import { useBibleBooks, useBibleChapter, useBibleSearchInfinite } from '../../../hooks/useBible'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { useYegrinaCalendar, useYegrinaPosts } from '../../../hooks/useYegrina'
import { formatReference, parseBibleReference } from '../../Sermon/utils/sermonMeta'
import { nodeText } from '../yegrinaDoc'
import { dateLabel, dayParts, MAX_PHOTOS, moveSlot, type PhotoSlot } from '../yegrinaModel'
import { insertPhotos, PHOTO_MIME, VERSE_MIME, type PlacedPhoto, type Verse } from './yegrinaEditor'

const SHOWN = 12

interface Found { key: string; text: string; cite: string }

/** "시 23:1" 은 그 절, "시 23" 은 그 장, 낱말은 찾기 */
const refOf = (q: string) => {
  const exact = parseBibleReference(q)
  if (exact?.bookNumber) return exact
  const chapter = q.replace(/\s*[편장]\s*$/, '').match(/^(\D+?)\s*(\d+)$/)
  const ref = chapter ? parseBibleReference(chapter[1] + ' ' + chapter[2] + '장') : null
  return ref?.bookNumber ? ref : null
}

export const VerseBox = ({ onInsert }: { onInsert: (v: Verse) => void }) => {
  const [word, setWord] = useState('')
  const q = useDebouncedValue(word.trim(), 300)
  const ref = refOf(q)
  const chapter = useBibleChapter(ref?.bookNumber ?? 0, ref?.chapter ?? 0, !!ref)
  const search = useBibleSearchInfinite(ref || q.length < 2 ? '' : q)
  const { data: books } = useBibleBooks()
  const nameOf = (n?: number) => books?.find((b) => b.book_number === n)?.book_name_ko ?? ''
  const cite = (book: string, bookNumber: number, ch: number, verse: number) => formatReference({ book, bookNumber, chapter: ch, verse, verseEnd: null })

  let found: Found[] = []
  if (ref?.bookNumber) {
    const { book, bookNumber, chapter: ch, verse, verseEnd } = ref
    found = (chapter.data?.verses ?? [])
      .filter((v) => !v.merged_into && (verse == null || (v.verse >= verse && v.verse <= (verseEnd ?? verse))))
      .map((v) => ({ key: String(v.verse), text: v.text.trim(), cite: cite(book, bookNumber, ch, v.verse) }))
  } else if (q.length >= 2) {
    found = (search.data?.pages ?? []).flatMap((p) => p.results).slice(0, SHOWN)
      .map((v) => ({ key: [v.book_number, v.chapter, v.verse].join('-'), text: v.text.trim(), cite: cite(nameOf(v.book_number), v.book_number ?? 0, v.chapter, v.verse) }))
  }
  const busy = ref ? chapter.isFetching : search.isFetching
  return (
    <section>
      <h3>말씀 넣기</h3>
      <input className="yw-find" value={word} onChange={(e) => setWord(e.target.value)} placeholder="시 23:1 또는 평안" aria-label="말씀 찾기" />
      {q && found.length === 0 && <p>{busy ? '찾고 있어요' : '찾지 못했어요'}</p>}
      {found.length > 0 && (
        <ul className="yw-verses">
          {found.map((v) => (
            <li key={v.key}>
              <button
                type="button" draggable title="누르면 커서 자리에, 끌면 놓은 자리에 들어가요"
                onDragStart={(e) => { e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData(VERSE_MIME, JSON.stringify({ text: v.text, cite: v.cite })) }}
                onClick={() => onInsert(v)}
              >
                <b>{v.cite}</b>{v.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** 지난해 이달에 쓰신 글 가운데 오늘과 가장 가까운 날 — 없으면 자리도 두지 않는다 */
export const MemoryBox = ({ today }: { today: string }) => {
  const [open, setOpen] = useState(false)
  const { year, day } = dayParts(today)
  const { data } = useYegrinaCalendar(year - 1 + today.slice(4, 7))
  const gap = (date: string) => Math.abs(dayParts(date).day - day)
  const near = [...(data?.days ?? [])].sort((a, b) => gap(a.date) - gap(b.date))[0]?.date
  const { posts } = useYegrinaPosts({ day: near }, near !== undefined)
  const post = near ? posts.find((p) => p.body) : undefined
  if (!post) return null
  return (
    <section>
      <h3>지난해 이맘때 쓰신 글</h3>
      <button type="button" className={'yw-memory' + (open ? ' is-open' : '')} aria-expanded={open} onClick={() => setOpen(!open)}>
        <small>{dateLabel(post.taken_on, true)}</small>
        <b>{post.title}</b>
        <span>{post.body_doc ? nodeText(post.body_doc) : post.body}</span>
      </button>
    </section>
  )
}

export const PhotoPick = ({ className, children, onFiles, camera = false }: {
  className: string; children: React.ReactNode; onFiles: (files: File[]) => void; camera?: boolean
}) => (
  <label className={className}>
    <input
      type="file" accept="image/*" className="sr-only" multiple={!camera} capture={camera ? 'environment' : undefined}
      onChange={(e) => {
        onFiles(Array.from(e.target.files ?? []))
        e.target.value = ''
      }}
    />
    {children}
  </label>
)

interface PhotoTrayProps {
  editor: Editor
  slots: PhotoSlot[]
  /** 글에 놓을 때 쓰는 이름과 주소 */
  placedOf: (slot: PhotoSlot) => PlacedPhoto
  /** 이미 글에 놓인 사진 */
  used: Set<string>
  onOrder: (slots: PhotoSlot[]) => void
  onFiles: (files: File[]) => void
  onRemove: (slot: PhotoSlot) => void
  /** 이 브라우저가 열지 못하는 사진 */
  onBroken: (slot: PhotoSlot) => void
}

export const PhotoTray = ({ editor, slots, placedOf, used, onOrder, onFiles, onRemove, onBroken }: PhotoTrayProps) => {
  const [from, setFrom] = useState<number | null>(null)
  return (
    <aside
      className="yw-tray"
      aria-label="사진"
      onDrop={(e) => {
        // 여기에 놓은 파일은 글에 넣지 않고 담아만 둔다
        e.preventDefault()
        onFiles(Array.from(e.dataTransfer.files))
      }}
    >
      <div className="yw-picks">
        <PhotoPick className="yw-pick" onFiles={onFiles}><b>사진 고르기</b><span>여기로 끌어다 놓아도 돼요</span></PhotoPick>
        <PhotoPick className="yw-pick is-camera" onFiles={onFiles} camera><b>바로 찍기</b></PhotoPick>
      </div>
      {slots.length > 0 && <p>{slots.length}장 담았어요 (최대 {MAX_PHOTOS}장).<span className="yw-drag-hint"> 끌어서 글 속에 넣거나 순서를 바꿔요.</span></p>}
      <ul>
        {slots.map((slot, i) => {
          const placed = placedOf(slot)
          return (
            <li
              key={slot.url}
              draggable
              className={from === i ? 'is-moving' : undefined}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'copyMove'
                e.dataTransfer.setData(PHOTO_MIME, JSON.stringify(placed))
                setFrom(i)
              }}
              onDragEnter={() => {
                if (from === null || from === i) return
                onOrder(moveSlot(slots, from, i))
                setFrom(i)
              }}
              onDragOver={(e) => e.preventDefault()}
              onDragEnd={() => setFrom(null)}
            >
              <img src={slot.url} alt={'담은 사진 ' + (i + 1)} draggable={false} onError={() => onBroken(slot)} />
              {i === 0 ? <em>대표</em> : <button type="button" className="yw-first" onClick={() => onOrder(moveSlot(slots, i, 0))}>대표로</button>}
              <button type="button" className="yw-drop" aria-label={'사진 ' + (i + 1) + ' 빼기'} onClick={() => onRemove(slot)}>×</button>
              {used.has(placed.ref) ? <small>글에 넣었어요</small> : <button type="button" className="yw-put" onClick={() => insertPhotos(editor, [placed])}>글에 넣기</button>}
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
