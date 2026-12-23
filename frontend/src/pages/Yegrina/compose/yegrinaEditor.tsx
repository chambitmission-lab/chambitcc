// 예그리나 편집기 (Single Responsibility: 글에 쓸 수 있는 서식과 사진·말씀을 끌어 놓는 동작)
// 서식 이름은 저장되는 이름이다 — 바꾸면 이미 저장된 글이 안 보인다. 그리는 쪽은 YegrinaRich
import { useEffect, useMemo, useRef, useState } from 'react'
import { Extension, Mark, Node, mergeAttributes, type JSONContent } from '@tiptap/core'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { TableKit } from '@tiptap/extension-table'
import TextAlign from '@tiptap/extension-text-align'
import { Placeholder } from '@tiptap/extensions'
import { Fragment, Slice, type Node as PMNode } from '@tiptap/pm/model'
import { NodeSelection } from '@tiptap/pm/state'
import { dropPoint } from '@tiptap/pm/transform'
import type { EditorView } from '@tiptap/pm/view'
import { NodeViewWrapper, ReactNodeViewRenderer, useEditor, type Editor, type NodeViewProps } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { PHOTO } from '../yegrinaDoc'

/** 사진 칸·말씀 칸에서 글로 끌어 넣을 때 쓰는 이름표 */
export const PHOTO_MIME = 'text/x-ygr-photo'
export const VERSE_MIME = 'text/x-ygr-verse'

/** 글에 놓을 사진 — ref 는 올라간 사진이면 번호, 아직이면 이 기기의 주소 */
export interface PlacedPhoto { ref: string; src: string }
export interface Verse { text: string; cite: string }

export const verseQuote = ({ text, cite }: Verse): JSONContent => ({
  type: 'blockquote',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text }] },
    { type: 'paragraph', content: [{ type: 'text', text: '— ' + cite, marks: [{ type: 'ygrSize', attrs: { v: '18' } }, { type: 'ygrColor', attrs: { v: 'gray' } }] }] },
  ],
})

/** 값 하나를 가진 글자 서식 — 색은 이름으로만 남겨 라이트·다크에서 각각 알맞은 색이 된다 */
const valueMark = (name: string, attr: string) =>
  Mark.create({
    name,
    addAttributes() {
      return { v: { default: null, parseHTML: (el) => el.getAttribute(attr), renderHTML: (attrs) => ({ [attr]: attrs.v }) } }
    },
    parseHTML: () => [{ tag: 'span[' + attr + ']' }],
    renderHTML: ({ HTMLAttributes }) => ['span', HTMLAttributes, 0],
  })

const LineGap = Extension.create({
  name: 'ygrLineGap',
  addGlobalAttributes: () => [
    {
      types: ['paragraph'],
      attributes: {
        gap: { default: null, parseHTML: (el) => el.getAttribute('data-gap'), renderHTML: (attrs) => (attrs.gap ? { 'data-gap': attrs.gap } : {}) },
      },
    },
  ],
})

const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'paragraph+',
  defining: true,
  parseHTML: () => [{ tag: 'div[data-callout]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-callout': '' }), 0],
})

/** 사진은 문단과 나란한 자리에만 — 목록·표·인용 안에는 들어가지 않는다 */
const Doc = Node.create({ name: 'doc', topNode: true, content: '(block | photo)+' })

const PHOTO_LAYOUTS = [['full', '크게'], ['mid', '중간'], ['half', '나란히'], ['wrap', '글 옆에']] as const

const moveBlock = (editor: Editor, pos: number, up: boolean) => {
  const { state, view } = editor
  const node = state.doc.nodeAt(pos)
  if (!node) return
  const near = up ? state.doc.resolve(pos).nodeBefore : state.doc.resolve(pos + node.nodeSize).nodeAfter
  if (!near) return
  const target = up ? pos - near.nodeSize : pos + near.nodeSize
  const tr = state.tr.delete(pos, pos + node.nodeSize).insert(target, node)
  view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, target)).scrollIntoView())
}

const PhotoView = ({ node, editor, getPos, selected, updateAttributes, deleteNode }: NodeViewProps) => {
  const move = (up: boolean) => {
    const pos = getPos()
    if (pos !== undefined) moveBlock(editor, pos, up)
  }
  return (
    <NodeViewWrapper as="figure" data-w={node.attrs.w} className={selected ? 'is-picked' : undefined} data-drag-handle>
      <div className="yw-photo">
        <img src={node.attrs.src} alt={node.attrs.caption} draggable={false} />
        <span className="yw-grab">끌어서 옮기기</span>
        <div className="yw-photo-bar" contentEditable={false}>
          {PHOTO_LAYOUTS.map(([w, label]) => (
            <button key={w} type="button" aria-pressed={node.attrs.w === w} onClick={() => updateAttributes({ w })}>{label}</button>
          ))}
          <i />
          <button type="button" onClick={() => move(true)}>위로</button>
          <button type="button" onClick={() => move(false)}>아래로</button>
          <button type="button" onClick={deleteNode}>글에서 빼기</button>
        </div>
      </div>
      <input
        value={node.attrs.caption}
        maxLength={200}
        onChange={(e) => updateAttributes({ caption: e.target.value })}
        placeholder="사진 설명 (안 적어도 돼요)"
        aria-label="사진 설명"
      />
    </NodeViewWrapper>
  )
}

const Photo = Node.create({
  name: PHOTO,
  group: 'photo',
  atom: true,
  draggable: true,
  addAttributes: () => ({ ref: { default: '' }, src: { default: '' }, caption: { default: '' }, w: { default: 'full' } }),
  // 붙여넣기로 들어온 사진 주소는 믿지 않는다 — 글 안에서 옮길 때만 되살린다
  parseHTML: () => [
    {
      tag: 'figure[data-ygr-photo]',
      getAttrs: (el) => ({ ref: el.getAttribute('data-ygr-photo'), src: el.querySelector('img')?.getAttribute('src'), caption: el.getAttribute('data-caption') ?? '', w: el.getAttribute('data-w') ?? 'full' }),
    },
  ],
  renderHTML: ({ node }) => ['figure', { 'data-ygr-photo': node.attrs.ref, 'data-caption': node.attrs.caption, 'data-w': node.attrs.w }, ['img', { src: node.attrs.src }]],
  addNodeView: () => ReactNodeViewRenderer(PhotoView),
})

/** 놓은 자리에서 가장 가까운 문단 사이에 넣는다 */
const putBlocks = (view: EditorView, nodes: PMNode[], at: number) => {
  if (nodes.length === 0) return
  const { doc, tr } = view.state
  const pos = dropPoint(doc, at, new Slice(Fragment.from(nodes), 0, 0)) ?? doc.content.size
  view.dispatch(tr.insert(pos, nodes).scrollIntoView())
}
/** 여러 장이면 둘씩 나란히 */
const putPhotos = (view: EditorView, photos: PlacedPhoto[], at = view.state.selection.to) =>
  putBlocks(view, photos.map((p) => view.state.schema.nodes[PHOTO].create({ ...p, w: photos.length > 1 ? 'half' : 'full' })), at)

export const insertPhotos = (editor: Editor, photos: PlacedPhoto[]) => putPhotos(editor.view, photos)

/** 지금 글에 놓인 사진 */
export const photoRefs = (editor: Editor): string[] => {
  const refs: string[] = []
  editor.state.doc.forEach((node) => {
    if (node.type.name === PHOTO) refs.push(node.attrs.ref)
  })
  return refs
}
export const removePhoto = (editor: Editor, matches: (ref: string) => boolean) => {
  const { tr, doc } = editor.state
  doc.forEach((node, pos) => {
    if (node.type.name === PHOTO && matches(node.attrs.ref)) tr.delete(tr.mapping.map(pos), tr.mapping.map(pos + node.nodeSize))
  })
  if (tr.docChanged) editor.view.dispatch(tr)
}

const buildExtensions = () => [
  StarterKit.configure({
    document: false,
    heading: { levels: [2, 3] },
    code: false,
    codeBlock: false,
    link: { openOnClick: false, defaultProtocol: 'https' },
    dropcursor: { color: '#3182f6', width: 4 },
  }),
  Doc,
  Placeholder.configure({ placeholder: ({ editor }) => (editor.isEmpty ? '그날의 마음을 편하게 적어 주세요' : '') }),
  TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['left', 'center', 'right', 'justify'] }),
  TableKit.configure({ table: { resizable: false } }),
  TaskList, TaskItem, Callout, Photo, LineGap,
  valueMark('ygrColor', 'data-c'), valueMark('ygrMarker', 'data-m'), valueMark('ygrFont', 'data-f'), valueMark('ygrSize', 'data-s'),
]

interface EditorOptions {
  content: JSONContent
  /** 사진 파일을 사진 칸에 담고, 담긴 것만 돌려준다 */
  onFiles: (files: File[]) => PlacedPhoto[]
  onUpdate: () => void
}

export const useYegrinaEditor = ({ content, onFiles, onUpdate }: EditorOptions) => {
  const latest = useRef({ onFiles, onUpdate })
  useEffect(() => {
    latest.current = { onFiles, onUpdate }
  })
  const [first] = useState(content)
  const extensions = useMemo(() => buildExtensions(), [])
  const editorProps = useMemo(
    () => ({
      attributes: { class: 'yw-body ygr-rich', 'aria-label': '글', spellcheck: 'false' },
      handlePaste: (view: EditorView, e: ClipboardEvent) => {
        const files = Array.from(e.clipboardData?.files ?? [])
        // 워드·한글에서 복사하면 글과 함께 그림 사본이 딸려 온다 — 글이 있으면 글을 붙인다
        if (files.length === 0 || e.clipboardData?.getData('text/plain').trim()) return false
        putPhotos(view, latest.current.onFiles(files))
        return true
      },
      handleDrop: (view: EditorView, e: DragEvent, _slice: Slice, moved: boolean) => {
        const data = e.dataTransfer
        if (moved || !data) return false
        const verse = data.getData(VERSE_MIME)
        const photo = data.getData(PHOTO_MIME)
        const files = Array.from(data.files)
        if (!verse && !photo && files.length === 0) return false
        e.preventDefault()
        const at = view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos ?? view.state.doc.content.size
        if (verse) putBlocks(view, [view.state.schema.nodeFromJSON(verseQuote(JSON.parse(verse) as Verse))], at)
        else putPhotos(view, photo ? [JSON.parse(photo) as PlacedPhoto] : latest.current.onFiles(files), at)
        return true
      },
    }),
    [],
  )
  return useEditor({ extensions, content: first, editorProps, onUpdate: () => latest.current.onUpdate() })
}
