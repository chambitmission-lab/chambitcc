// 새 글 쓰기 시안 공용 편집기 (DEV 전용) — 세 시안이 같은 기능을 쓰고 놓는 자리만 다르다
import { useMemo, useRef } from 'react'
import { Extension, Mark, Node, type JSONContent } from '@tiptap/core'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import TextAlign from '@tiptap/extension-text-align'
import { Placeholder } from '@tiptap/extensions'
import { Fragment, Slice } from '@tiptap/pm/model'
import { NodeSelection } from '@tiptap/pm/state'
import { dropPoint } from '@tiptap/pm/transform'
import type { EditorView } from '@tiptap/pm/view'
import { NodeViewWrapper, ReactNodeViewRenderer, useEditor, type Editor, type NodeViewProps } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Callout } from '../../Ministry/columnEditorExtensions'

/** 사진 칸에서 글로 끌어 넣을 때 쓰는 이름표 */
export const PHOTO_MIME = 'text/x-ygr-photo'
/** 말씀 칸에서 끌어 넣을 때 — { text, cite } */
export const VERSE_MIME = 'text/x-ygr-verse'
export const verseQuote = ({ text, cite }: { text: string; cite: string }): JSONContent => ({
  type: 'blockquote',
  content: [text, '— ' + cite].map((t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] })),
})
export const isImage = (file: File) => file.type.startsWith('image/')

/** 값 하나를 가진 글자 서식 — 색은 이름으로만 남겨 라이트·다크에서 각각 알맞은 색이 된다 */
const valueMark = (name: string, attr: string) =>
  Mark.create({
    name,
    addAttributes() {
      return {
        v: {
          default: null,
          parseHTML: (el) => el.getAttribute(attr),
          renderHTML: (attrs) => ({ [attr]: attrs.v }),
        },
      }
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
        gap: {
          default: null,
          parseHTML: (el) => el.getAttribute('data-gap'),
          renderHTML: (attrs) => (attrs.gap ? { 'data-gap': attrs.gap } : {}),
        },
      },
    },
  ],
})

export const PHOTO_LAYOUTS = [
  ['full', '크게'],
  ['mid', '중간'],
  ['half', '나란히'],
  ['wrap', '글 옆에'],
] as const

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
          <button type="button" onClick={deleteNode}>빼기</button>
        </div>
      </div>
      <input
        value={node.attrs.caption}
        onChange={(e) => updateAttributes({ caption: e.target.value })}
        placeholder="사진 설명 (안 적어도 돼요)"
        aria-label="사진 설명"
      />
    </NodeViewWrapper>
  )
}

const Photo = Node.create({
  name: 'ygrPhoto',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes: () => ({ src: { default: '' }, caption: { default: '' }, w: { default: 'full' } }),
  parseHTML: () => [{ tag: 'figure[data-ygr-photo]' }],
  renderHTML: ({ node }) => ['figure', { 'data-ygr-photo': '' }, ['img', { src: node.attrs.src }]],
  addNodeView: () => ReactNodeViewRenderer(PhotoView),
})

/** 사진을 놓은 자리(없으면 커서 자리)에 넣는다. 여러 장이면 둘씩 나란히 */
const putPhotos = (view: EditorView, srcs: string[], at?: number) => {
  const { state } = view
  const type = state.schema.nodes.ygrPhoto
  const nodes = srcs.map((src) => type.create({ src, w: srcs.length > 1 ? 'half' : 'full' }))
  const slice = new Slice(Fragment.from(nodes), 0, 0)
  const from = at ?? state.selection.to
  const pos = dropPoint(state.doc, from, slice) ?? state.doc.content.size
  view.dispatch(state.tr.insert(pos, nodes).scrollIntoView())
}
export const insertPhotos = (editor: Editor, srcs: string[]) => {
  if (srcs.length > 0) putPhotos(editor.view, srcs)
}

const P = (text: string, attrs?: Record<string, unknown>): JSONContent => ({ type: 'paragraph', attrs, content: [{ type: 'text', text }] })
const T = (text: string, ...marks: [string, string?][]): JSONContent => ({
  type: 'text', text, marks: marks.map(([type, v]) => (v ? { type, attrs: { v } } : { type })),
})
/** 지어낸 글 — 서식이 어떻게 앉는지 보려고 고루 섞었다 */
export const SAMPLE_PHOTOS = ['winter-day', 'winter-night', 'autumn-day', 'spring-day'].map((s) => '/images/visit/scene-' + s + '.webp')
export const SAMPLE: JSONContent = {
  type: 'doc',
  content: [
    P('창을 열었더니 온 동네가 하얗습니다. 아무도 밟지 않은 길 앞에 한참을 서 있었습니다.'),
    { type: 'paragraph', content: [T('첫 발자국을 내는 일은 늘 조심스럽습니다. '), T('그래도 누군가 먼저 걸어 주면', ['ygrMarker', 'yellow']), T(' 뒤에 오는 이의 걸음이 '), T('한결 가벼워집니다.', ['bold'])] },
    { type: 'ygrPhoto', attrs: { src: SAMPLE_PHOTOS[0], caption: '아침 일곱 시, 교회 앞', w: 'full' } },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '눈길에서 배운 것' }] },
    P('눈은 소리를 재웁니다. 늘 들리던 찻소리가 멀어지고, 내 숨소리가 가까워집니다. 조용해져야 들리는 것이 있다는 것을 겨울마다 다시 배웁니다.'),
    { type: 'blockquote', content: [P('먼저 걷는 사람은 길을 만들고, 뒤따르는 사람은 그 길을 넓힙니다.')] },
    { type: 'paragraph', attrs: { textAlign: 'center' }, content: [T('오늘도 그 길을 함께 걷습니다.', ['ygrColor', 'blue'])] },
  ],
}

export const useSianEditor = (onAdded?: (srcs: string[]) => void) => {
  const added = useRef(onAdded)
  added.current = onAdded
  const extensions = useMemo(
    () => [
      StarterKit.configure({ heading: { levels: [2, 3] }, code: false, codeBlock: false, link: { openOnClick: false }, dropcursor: { color: '#3182f6', width: 4 } }),
      Placeholder.configure({ placeholder: ({ editor }) => (editor.isEmpty ? '그날의 마음을 편하게 적어 주세요' : '') }),
      TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['left', 'center', 'right', 'justify'] }),
      TaskList, TaskItem, Callout, Photo, LineGap,
      valueMark('ygrColor', 'data-c'), valueMark('ygrMarker', 'data-m'), valueMark('ygrFont', 'data-f'), valueMark('ygrSize', 'data-s'),
    ],
    [],
  )
  const editorProps = useMemo(() => {
    const take = (files: File[]) => {
      const srcs = files.map((file) => URL.createObjectURL(file))
      added.current?.(srcs)
      return srcs
    }
    return {
      attributes: { class: 'yw-body', 'aria-label': '글', spellcheck: 'false' },
      handlePaste: (view: EditorView, e: ClipboardEvent) => {
        const files = Array.from(e.clipboardData?.files ?? []).filter(isImage)
        if (files.length === 0) return false
        putPhotos(view, take(files))
        return true
      },
      handleDrop: (view: EditorView, e: DragEvent, _slice: Slice, moved: boolean) => {
        if (moved) return false
        const verse = e.dataTransfer?.getData(VERSE_MIME)
        if (verse) {
          e.preventDefault()
          const node = view.state.schema.nodeFromJSON(verseQuote(JSON.parse(verse)))
          const at = view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos ?? view.state.doc.content.size
          view.dispatch(view.state.tr.insert(dropPoint(view.state.doc, at, new Slice(Fragment.from(node), 0, 0)) ?? view.state.doc.content.size, node))
          return true
        }
        const fromTray = e.dataTransfer?.getData(PHOTO_MIME)
        const files = Array.from(e.dataTransfer?.files ?? []).filter(isImage)
        if (!fromTray && files.length === 0) return false
        e.preventDefault()
        putPhotos(view, fromTray ? [fromTray] : take(files), view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos)
        return true
      },
    }
  }, [])
  return useEditor({ extensions, content: SAMPLE, editorProps })
}
