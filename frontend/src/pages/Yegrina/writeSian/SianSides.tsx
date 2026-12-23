// A안 양옆 칸 (DEV 전용) — 왼쪽 사진, 오른쪽 글 정보·말씀·지난 글. 모두 글 속으로 이어지는 것만 둔다
import { useState } from 'react'
import { useBibleBooks, useBibleChapter, useBibleSearchInfinite } from '../../../hooks/useBible'
import { useDebouncedValue } from '../../../hooks/useDebouncedValue'
import { formatReference, parseBibleReference } from '../../Sermon/utils/sermonMeta'
import { VERSE_MIME } from './sianEditor'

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

export const VerseBox = ({ onInsert }: { onInsert: (v: { text: string; cite: string }) => void }) => {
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

/** 지난해 이맘때 쓰신 글 — 시안이라 지어낸 글이다. 적용하면 실제 글에서 가장 가까운 날을 고른다 */
export const MemoryBox = () => {
  const [open, setOpen] = useState(false)
  return (
    <section>
      <h3>지난해 이맘때 쓰신 글</h3>
      <button type="button" className={'yw-memory' + (open ? ' is-open' : '')} aria-expanded={open} onClick={() => setOpen(!open)}>
        <small>2025년 12월 21일</small>
        <b>눈 덮인 예배당</b>
        <span>발자국 하나 없는 마당을 보며 처음 이곳에 오던 날을 떠올렸습니다. 그날도 눈이 왔고, 문을 열어 주던 분의 손이 따뜻했습니다. 시간이 흘러도 그 온기는 남아 있습니다.</span>
      </button>
    </section>
  )
}
