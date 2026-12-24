// 편집기 도구 조각 — 단추·펼침 판·색 고르기와 이름으로 부르는 서식 동작
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useEditorState, type Editor } from '@tiptap/react'

export const COLORS = [['red', '빨강'], ['orange', '주황'], ['green', '초록'], ['blue', '파랑'], ['navy', '남색'], ['purple', '보라'], ['brown', '밤색'], ['gray', '회색']] as const
export const MARKERS = [['yellow', '노랑'], ['green', '연두'], ['blue', '하늘'], ['pink', '분홍'], ['orange', '살구'], ['purple', '연보라']] as const
export const FONTS = [['serif', '명조'], ['sans', '고딕'], ['batang', '고운바탕'], ['dodum', '고운돋움'], ['pen', '손글씨']] as const
export const SIZES = ['16', '18', '20', '22', '26', '30', '36', '44'] as const
export const BLOCKS = [['p', '본문'], ['h2', '큰 제목'], ['h3', '작은 제목'], ['quote', '인용'], ['callout', '강조 상자']] as const
export const GAPS = [['tight', '좁게'], [null, '보통'], ['wide', '넓게']] as const
const BASE_SIZE = '22'

const ICONS: Record<string, ReactNode> = {
  undo: <path d="M7.5 5L4 8.5 7.5 12M4.5 8.5h7a4.5 4.5 0 010 9H9" />,
  redo: <path d="M12.5 5L16 8.5 12.5 12M15.5 8.5h-7a4.5 4.5 0 000 9H11" />,
  bold: <path d="M6 4h4.8a3 3 0 010 6H6zM6 10h5.6a3 3 0 010 6H6z" strokeWidth={2.4} />,
  italic: <path d="M9 4h6M5 16h6M12.2 4L7.8 16" />,
  underline: <path d="M6 3.5v6a4 4 0 008 0v-6M4.5 17h11" />,
  strike: <path d="M3.5 10h13M13.6 6.3C13.1 4.9 11.8 4 10 4 8 4 6.6 5 6.6 6.6c0 1 .6 1.8 1.8 2.4M7 13.4c.4 1.6 1.6 2.6 3.3 2.6 2 0 3.5-1 3.5-2.7" />,
  left: <path d="M3.5 5h13M3.5 10h8M3.5 15h11" />,
  center: <path d="M3.5 5h13M6 10h8M4.5 15h11" />,
  right: <path d="M3.5 5h13M8.5 10h8M5.5 15h11" />,
  justify: <path d="M3.5 5h13M3.5 10h13M3.5 15h13" />,
  bullet: <path d="M4.2 5.5h.01M4.2 10h.01M4.2 14.5h.01M8 5.5h8M8 10h8M8 14.5h8" />,
  ordered: <path d="M8 5.5h8M8 10h8M8 14.5h8M3.6 4.4l1-.5v3.2M3.2 12.2c0-1.3 2-1.1 2 0 0 .9-2 1.4-2 3h2.2" />,
  task: <path d="M3 5.5l1.3 1.3L6.6 4M3 13l1.3 1.3 2.3-2.8M10 5.5h7M10 13.5h7" />,
  quote: <path d="M8 6H4.5v4H8v.6c0 1.9-1.1 3-3 3.4M15.5 6H12v4h3.5v.6c0 1.9-1.1 3-3 3.4" />,
  callout: <path d="M4.5 4h11a1.5 1.5 0 011.5 1.5v9a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 013 14.5v-9A1.5 1.5 0 014.5 4zM6.5 8.5h7M6.5 11.5h4" />,
  divider: <path d="M3 10h14" />,
  photo: <path d="M5 4.2h10a2 2 0 012 2v7.6a2 2 0 01-2 2H5a2 2 0 01-2-2V6.2a2 2 0 012-2zM7.6 8.4h.01M3.4 13.6l3.7-3.2 3.1 2.6 2.3-1.8 4.1 3.4" />,
  verse: <path d="M10 5.6C8.4 4.4 6.4 3.9 3.5 4v11c2.9-.1 4.9.4 6.5 1.6 1.6-1.2 3.6-1.7 6.5-1.6V4c-2.9-.1-4.9.4-6.5 1.6zM10 5.6v11" />,
  link: <path d="M8.5 11.5a3 3 0 004.2 0l2.6-2.6a3 3 0 00-4.2-4.2l-.9.9M11.5 8.5a3 3 0 00-4.2 0l-2.6 2.6a3 3 0 004.2 4.2l.9-.9" />,
  clear: <path d="M5 4.5h10M10 4.5L8.6 11M4 16.5h5M12.5 12.5l4 4M16.5 12.5l-4 4" />,
  table: <path d="M4.5 4h11A1.5 1.5 0 0117 5.5v9a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 013 14.5v-9A1.5 1.5 0 014.5 4zM3 8h14M3 12h14M10 4v12" />,
  mic: <path d="M10 3a2.5 2.5 0 012.5 2.5v4a2.5 2.5 0 01-5 0v-4A2.5 2.5 0 0110 3zM5 9.5a5 5 0 0010 0M10 14.5V17M7.5 17h5" />,
  more: <path d="M4.5 10h.01M10 10h.01M15.5 10h.01" strokeWidth={3} />,
  gap: <path d="M9 5h8M9 10h8M9 15h8M4.5 4v12M2.8 5.7L4.5 4l1.7 1.7M2.8 14.3L4.5 16l1.7-1.7" />,
}
export const Glyph = ({ name }: { name: string }) => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
)

/** 누르는 순간 글의 선택이 풀리지 않게 한다 */
export const keep = (e: React.MouseEvent) => e.preventDefault()

/** 단추 아래로 펼치는 판. 화면 가장자리를 넘지 않게 자리를 잡는다 */
export const Pop = ({ label, title, className, width = 220, children }: {
  label: ReactNode; title: string; className?: string; width?: number; children: (close: () => void) => ReactNode
}) => {
  const root = useRef<HTMLSpanElement>(null)
  const [at, setAt] = useState<React.CSSProperties | null>(null)
  const open = at !== null
  useEffect(() => {
    if (!open) return
    const away = (e: Event) => {
      if (!root.current?.contains(e.target as globalThis.Node)) setAt(null)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAt(null)
    window.addEventListener('pointerdown', away)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', away)
      window.removeEventListener('keydown', esc)
    }
  }, [open])
  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (open) return setAt(null)
    const r = e.currentTarget.getBoundingClientRect()
    const left = Math.max(8, Math.min(r.left, innerWidth - width - 8))
    setAt(r.top > innerHeight * 0.6 ? { left, bottom: innerHeight - r.top + 8, width } : { left, top: r.bottom + 8, width })
  }
  return (
    <span ref={root}>
      <button type="button" className={className} title={title} aria-label={title} aria-expanded={open} onMouseDown={keep} onClick={toggle}>{label}</button>
      {at && <div className="yw-pop" style={at}>{children(() => setAt(null))}</div>}
    </span>
  )
}

/** 커서가 놓인 자리의 서식 */
export const useFormat = (editor: Editor) =>
  useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      on: Object.fromEntries(
        ['bold', 'italic', 'underline', 'strike', 'bulletList', 'orderedList', 'taskList', 'link'].map((n) => [n, e.isActive(n)]),
      ) as Record<string, boolean>,
      block: e.isActive('heading', { level: 2 }) ? 'h2' : e.isActive('heading', { level: 3 }) ? 'h3' : e.isActive('blockquote') ? 'quote' : e.isActive('callout') ? 'callout' : 'p',
      align: ['center', 'right', 'justify'].find((a) => e.isActive({ textAlign: a })) ?? 'left',
      color: (e.getAttributes('ygrColor').v ?? null) as string | null,
      marker: (e.getAttributes('ygrMarker').v ?? null) as string | null,
      font: (e.getAttributes('ygrFont').v ?? 'serif') as string,
      size: (e.getAttributes('ygrSize').v ?? BASE_SIZE) as string,
      gap: (e.getAttributes('paragraph').gap ?? null) as string | null,
      table: e.isActive('table'),
      undo: e.can().undo(),
      redo: e.can().redo(),
      length: e.state.doc.textContent.length,
    }),
  })
export type Format = ReturnType<typeof useFormat>

export const setBlock = (editor: Editor, block: string) => {
  const chain = editor.chain().focus()
  // 인용·상자 안에 있으면 먼저 꺼낸다
  if (editor.isActive('blockquote') || editor.isActive('callout')) chain.lift(editor.isActive('callout') ? 'callout' : 'blockquote')
  if (block === 'h2' || block === 'h3') chain.setHeading({ level: block === 'h2' ? 2 : 3 }).run()
  else if (block === 'quote') chain.setParagraph().setBlockquote().run()
  else if (block === 'callout') chain.setParagraph().toggleWrap('callout').run()
  else chain.setParagraph().run()
}
/** 값이 없거나 기본값이면 서식을 걷는다 */
export const setValue = (editor: Editor, mark: string, v: string | null) => {
  const chain = editor.chain().focus()
  if (v === null || v === 'serif' || v === BASE_SIZE) chain.unsetMark(mark, { extendEmptyMarkRange: true }).run()
  else chain.setMark(mark, { v }).run()
}

/** 이름만으로 되는 동작 */
export const run = (editor: Editor, name: string) => {
  const c = editor.chain().focus()
  const table: Record<string, () => boolean> = {
    undo: () => c.undo().run(),
    redo: () => c.redo().run(),
    bold: () => c.toggleBold().run(),
    italic: () => c.toggleItalic().run(),
    underline: () => c.toggleUnderline().run(),
    strike: () => c.toggleStrike().run(),
    bulletList: () => c.toggleBulletList().run(),
    orderedList: () => c.toggleOrderedList().run(),
    taskList: () => c.toggleTaskList().run(),
    divider: () => c.setHorizontalRule().run(),
    clear: () => c.unsetAllMarks().run(),
    table: () => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
    addRow: () => c.addRowAfter().run(),
    addColumn: () => c.addColumnAfter().run(),
    deleteRow: () => c.deleteRow().run(),
    deleteColumn: () => c.deleteColumn().run(),
    deleteTable: () => c.deleteTable().run(),
  }
  table[name]?.()
}

export const Swatches = ({ kind, value, onPick }: { kind: 'c' | 'm'; value: string | null; onPick: (v: string | null) => void }) => (
  <div className="yw-swatches">
    <button type="button" aria-pressed={value === null} onMouseDown={keep} onClick={() => onPick(null)}>
      <i className="is-none">{kind === 'c' ? '가' : ''}</i>{kind === 'c' ? '기본' : '없음'}
    </button>
    {(kind === 'c' ? COLORS : MARKERS).map(([v, name]) => (
      <button key={v} type="button" aria-pressed={value === v} onMouseDown={keep} onClick={() => onPick(v)}>
        <i {...{ ['data-' + kind]: v }}>가</i>{name}
      </button>
    ))}
  </div>
)

export const LinkForm = ({ editor, close }: { editor: Editor; close: () => void }) => {
  const [url, setUrl] = useState((editor.getAttributes('link').href as string | undefined) ?? '')
  const apply = () => {
    const href = url.trim()
    const chain = editor.chain().focus().extendMarkRange('link')
    if (!href) chain.unsetLink().run()
    else {
      const full = /^(https?:\/\/|mailto:|tel:)/i.test(href) ? href : 'https://' + href
      if (editor.state.selection.empty && !editor.isActive('link')) chain.insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href: full } }] }).run()
      else chain.setLink({ href: full }).run()
    }
    close()
  }
  return (
    <div className="yw-link">
      <input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && apply()} placeholder="주소를 붙여넣으세요" aria-label="주소" />
      <button type="button" className="yw-go" onClick={apply}>{url.trim() ? '걸기' : '풀기'}</button>
    </div>
  )
}
