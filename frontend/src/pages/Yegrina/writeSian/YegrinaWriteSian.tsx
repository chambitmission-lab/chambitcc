// /dev/yegrina-write — 새 글 쓰기 창 시안 (DEV 전용, 서버로 보내지 않는다)
// ?v=a 넓은 종이 | b 글만 | c 사진과 나란히
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { EditorContent, type Editor } from '@tiptap/react'
import { BubbleMenu, FloatingMenu } from '@tiptap/react/menus'
import { NodeSelection } from '@tiptap/pm/state'
import DatePicker from '../../../components/common/DatePicker'
import { useTheme } from '../../../contexts/ThemeContext'
import type { YegrinaRoom } from '../../../types/yegrina'
import { ensureFontFamily } from '../../../utils/deferredFonts'
import { kstDateKey } from '../../../utils/kstTime'
import { showToast } from '../../../utils/toast'
import VerseFinderDialog, { type PickedPassage } from '../../Ministry/VerseFinderDialog'
import { ROOM_LABELS, ROOMS } from '../yegrinaRooms'
import { insertPhotos, isImage, PHOTO_LAYOUTS, PHOTO_MIME, SAMPLE, SAMPLE_PHOTOS, useSianEditor, verseQuote } from './sianEditor'
import { MemoryBox, VerseBox } from './SianSides'
import { BLOCKS, COLORS, FONTS, GAPS, Glyph, keep, LinkForm, MARKERS, Pop, run, setBlock, setValue, SIZES, Swatches, useFormat, type Format } from './SianTools'
import './writeSian.css'

ensureFontFamily('nanumPen')
ensureFontFamily('gowunBatang')
ensureFontFamily('gowunDodum')

const VARIANTS = [['a', 'A 넓은 종이'], ['b', 'B 글만'], ['c', 'C 사진과 나란히']] as const
const ALIGNS = [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽'], ['justify', '양쪽']] as const
const LETTERS = [['bold', '굵게'], ['italic', '기울임'], ['underline', '밑줄'], ['strike', '취소선']] as const
const LISTS = [['bulletList', '목록', 'bullet'], ['orderedList', '번호', 'ordered'], ['taskList', '할 일', 'task']] as const
const nameOf = <T extends string | null>(list: readonly (readonly [T, string])[], v: string | null) => list.find(([k]) => k === v)?.[1] ?? ''

interface Meta { room: YegrinaRoom | null; date: string; place: string; open: boolean }
interface Kit {
  editor: Editor
  f: Format
  meta: Meta
  setMeta: (patch: Partial<Meta>) => void
  title: string
  setTitle: (v: string) => void
  photos: string[]
  setPhotos: React.Dispatch<React.SetStateAction<string[]>>
  addFiles: (files: File[], intoText: boolean) => void
  openVerse: () => void
}

const Tool = ({ icon, label, on, disabled, onClick }: { icon: string; label: string; on?: boolean; disabled?: boolean; onClick: () => void }) => (
  <button type="button" className="yw-tool" title={label} aria-label={label} aria-pressed={on} disabled={disabled} onMouseDown={keep} onClick={onClick}>
    <Glyph name={icon} /><span>{label}</span>
  </button>
)
const PhotoPick = ({ className, children, onFiles }: { className: string; children: React.ReactNode; onFiles: (files: File[]) => void }) => (
  <label className={className} onMouseDown={(e) => e.button !== 0 && e.preventDefault()}>
    <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { onFiles(Array.from(e.target.files ?? [])); e.target.value = '' }} />
    {children}
  </label>
)
const Title = ({ title, setTitle, editor }: Kit) => (
  <textarea
    className="yw-title" rows={1} value={title} maxLength={200} aria-label="제목" placeholder="제목"
    onChange={(e) => setTitle(e.target.value.replace(/\n/g, ''))}
    onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); editor.commands.focus('start') } }}
  />
)

const RoomPop = ({ meta, setMeta }: Kit) => (
  <Pop title="방 고르기" className="yw-meta" width={210} label={meta.room ? ROOM_LABELS[meta.room].ko : '방 없음'}>
    {(close) => ROOMS.map((r) => (
      <button key={r} type="button" className="yw-item" aria-pressed={meta.room === r} onClick={() => { setMeta({ room: r }); close() }}>{ROOM_LABELS[r].ko}</button>
    ))}
  </Pop>
)
const OpenPop = ({ meta, setMeta }: Kit) => (
  <Pop title="누구에게 보일까요" className="yw-meta" width={210} label={meta.open ? '성도님 모두' : '비공개'}>
    {(close) => ([[true, '성도님 모두'], [false, '비공개']] as const).map(([v, name]) => (
      <button key={name} type="button" className="yw-item" aria-pressed={meta.open === v} onClick={() => { setMeta({ open: v }); close() }}>{name}</button>
    ))}
  </Pop>
)
const DateField = ({ meta, setMeta }: Kit) => (
  <DatePicker value={meta.date} onChange={(date) => setMeta({ date })} maxDate={kstDateKey(new Date())} large className="yw-meta" />
)
const PlaceField = ({ meta, setMeta }: Kit) => (
  <input className="yw-meta" value={meta.place} maxLength={100} onChange={(e) => setMeta({ place: e.target.value })} placeholder="장소 적기" aria-label="장소" />
)
const ColorPops = ({ editor, f, tool = 'yw-tool' }: Kit & { tool?: string }) => (
  <>
    <Pop title="글자색" className={tool} width={280} label={<><b className="yw-ink" data-c={f.color ?? undefined}>가</b><span>글자색</span></>}>
      {(close) => <Swatches kind="c" value={f.color} onPick={(v) => { setValue(editor, 'ygrColor', v); close() }} />}
    </Pop>
    <Pop title="형광펜" className={tool} width={280} label={<><b className="yw-ink" data-m={f.marker ?? 'yellow'}>가</b><span>형광펜</span></>}>
      {(close) => <Swatches kind="m" value={f.marker} onPick={(v) => { setValue(editor, 'ygrMarker', v); close() }} />}
    </Pop>
  </>
)
const Submit = () => <button type="button" className="yw-submit" onClick={() => showToast('시안이라 실제로 올라가지는 않아요', 'info')}>올리기</button>
const Close = () => <button type="button" className="yw-close" onClick={() => showToast('시안이라 닫지 않아요', 'info')}>닫기</button>

const PhotoTray = ({ editor, photos, setPhotos, addFiles }: Kit) => {
  const [from, setFrom] = useState<number | null>(null)
  const used = new Set<string>()
  editor.state.doc.descendants((n) => { if (n.type.name === 'ygrPhoto') used.add(n.attrs.src) })
  return (
    <aside className="yw-tray">
      <PhotoPick className="yw-pick" onFiles={(files) => addFiles(files, false)}><b>사진 고르기</b>여기로 끌어다 놓아도 돼요</PhotoPick>
      <p>끌어서 글 속에 넣거나, 여기서 순서를 바꿔요.</p>
      <ul>
        {photos.map((src, i) => (
          <li
            key={src} draggable className={from === i ? 'is-moving' : undefined}
            onDragStart={(e) => { e.dataTransfer.effectAllowed = 'copyMove'; e.dataTransfer.setData(PHOTO_MIME, src); setFrom(i) }}
            onDragEnter={() => {
              if (from === null || from === i) return
              setPhotos((prev) => { const next = [...prev]; next.splice(i, 0, ...next.splice(from, 1)); return next })
              setFrom(i)
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { if (from !== null) e.preventDefault() }}
            onDragEnd={() => setFrom(null)}
          >
            <img src={src} alt={'사진 ' + (i + 1)} draggable={false} />
            {i === 0 && <em>대표</em>}
            <button type="button" onClick={() => insertPhotos(editor, [src])}>{used.has(src) ? '한 번 더 넣기' : '글에 넣기'}</button>
          </li>
        ))}
      </ul>
    </aside>
  )
}

// ── A 넓은 종이: 모든 도구가 위 한 줄에 이름과 함께, 아래는 종이 한 장 ──
const PaperSian = (kit: Kit) => {
  const { editor, f, addFiles, openVerse } = kit
  const [sides, setSides] = useState(true)
  return (
    <div className={'yw-shell is-a' + (sides ? ' has-sides' : '')}>
      <header className="yw-top">
        <Close />
        <p>새 글 쓰기 <small>{f.length.toLocaleString()}자</small></p>
        <button type="button" className="yw-close yw-sides" aria-pressed={!sides} onClick={() => setSides(!sides)}>{sides ? '글만 보기' : '양옆 펼치기'}</button>
        <Submit />
      </header>
      <div className="yw-bar" role="toolbar" aria-label="꾸미기">
        <Tool icon="undo" label="되돌리기" disabled={!f.undo} onClick={() => run(editor, 'undo')} />
        <Tool icon="redo" label="다시" disabled={!f.redo} onClick={() => run(editor, 'redo')} />
        <i />
        <Pop title="문단 모양" className="yw-select" width={230} label={nameOf(BLOCKS, f.block)}>
          {(close) => BLOCKS.map(([v, name]) => <button key={v} type="button" className={'yw-item is-' + v} aria-pressed={f.block === v} onMouseDown={keep} onClick={() => { setBlock(editor, v); close() }}>{name}</button>)}
        </Pop>
        <Pop title="글꼴" className="yw-select" width={200} label={nameOf(FONTS, f.font)}>
          {(close) => FONTS.map(([v, name]) => <button key={v} type="button" className="yw-item" data-f={v} aria-pressed={f.font === v} onMouseDown={keep} onClick={() => { setValue(editor, 'ygrFont', v); close() }}>{name}</button>)}
        </Pop>
        <Pop title="글자 크기" className="yw-select is-num" width={120} label={f.size}>
          {(close) => SIZES.map((v) => <button key={v} type="button" className="yw-item" aria-pressed={f.size === v} onMouseDown={keep} onClick={() => { setValue(editor, 'ygrSize', v); close() }}>{v}</button>)}
        </Pop>
        <i />
        {LETTERS.map(([n, label]) => <Tool key={n} icon={n} label={label} on={f.on[n]} onClick={() => run(editor, n)} />)}
        <ColorPops {...kit} />
        <i />
        <Pop title="정렬" className="yw-tool" width={150} label={<><Glyph name={f.align} /><span>정렬</span></>}>
          {(close) => ALIGNS.map(([v, name]) => <button key={v} type="button" className="yw-item has-icon" aria-pressed={f.align === v} onMouseDown={keep} onClick={() => { editor.chain().focus().setTextAlign(v).run(); close() }}><Glyph name={v} />{name}</button>)}
        </Pop>
        <Pop title="줄 간격" className="yw-tool" width={150} label={<><Glyph name="gap" /><span>줄 간격</span></>}>
          {(close) => GAPS.map(([v, name]) => <button key={name} type="button" className="yw-item" aria-pressed={f.gap === v} onMouseDown={keep} onClick={() => { editor.chain().focus().updateAttributes('paragraph', { gap: v }).run(); close() }}>{name}</button>)}
        </Pop>
        {LISTS.map(([n, label, icon]) => <Tool key={n} icon={icon} label={label} on={f.on[n]} onClick={() => run(editor, n)} />)}
        <i />
        <PhotoPick className="yw-tool is-main" onFiles={(files) => addFiles(files, true)}><Glyph name="photo" /><span>사진</span></PhotoPick>
        <Tool icon="verse" label="말씀" onClick={openVerse} />
        <Tool icon="divider" label="구분선" onClick={() => run(editor, 'divider')} />
        <Pop title="링크" className="yw-tool" width={320} label={<><Glyph name="link" /><span>링크</span></>}>{(close) => <LinkForm editor={editor} close={close} />}</Pop>
        <Tool icon="clear" label="서식 지우기" onClick={() => run(editor, 'clear')} />
      </div>
      <div className="yw-desk">
        {sides && <PhotoTray {...kit} />}
        <main className="yw-scroll">
          <article className="yw-sheet">
            <div className="yw-metas"><DateField {...kit} /><RoomPop {...kit} /><OpenPop {...kit} /><PlaceField {...kit} /></div>
            <Title {...kit} />
            <EditorContent editor={editor} />
          </article>
        </main>
        {sides && (
          <aside className="yw-side">
            <section className="yw-info">
              <h3>글 정보</h3>
              <DateField {...kit} /><RoomPop {...kit} /><OpenPop {...kit} /><PlaceField {...kit} />
            </section>
            <VerseBox onInsert={(v) => editor.chain().focus().insertContent(verseQuote(v)).run()} />
            <MemoryBox />
          </aside>
        )}
      </div>
    </div>
  )
}

// ── B 글만: 도구를 치우고 글만 남긴다. 고른 글자 위와 빈 줄 곁에서만 나온다 ──
const BareSian = (kit: Kit) => {
  const { editor, f, addFiles, openVerse } = kit
  const [adding, setAdding] = useState(false)
  const slash = editor.state.selection.$from.parent.textContent === '/'
  /** '/' 를 치고 골랐으면 그 글자부터 지운다 */
  const add = (action: () => void) => {
    const { $from } = editor.state.selection
    if ($from.parent.textContent === '/') editor.chain().focus().deleteRange({ from: $from.start(), to: $from.end() }).run()
    action()
    setAdding(false)
  }
  return (
    <div className="yw-shell is-b">
      <header className="yw-top"><Close /><p><small>{f.length.toLocaleString()}자</small></p><Submit /></header>
      <main className="yw-scroll">
        <article className="yw-sheet"><Title {...kit} /><EditorContent editor={editor} /></article>
      </main>
      <footer className="yw-sentence">
        <DateField {...kit} />글을 <span><RoomPop {...kit} />에</span> 담아 <span><OpenPop {...kit} />{kit.meta.open ? '와' : '로'}</span> {kit.meta.open ? '나눕니다' : '간직합니다'}
        <PlaceField {...kit} />
      </footer>
      <BubbleMenu
        editor={editor}
        options={{ placement: 'top', strategy: 'fixed' }}
        shouldShow={({ state, from, to }) => from !== to && !(state.selection instanceof NodeSelection)}
        className="yw-bubble"
      >
        <Pop title="문단 모양" className="yw-select" width={230} label={nameOf(BLOCKS, f.block)}>
          {(close) => BLOCKS.map(([v, name]) => <button key={v} type="button" className={'yw-item is-' + v} aria-pressed={f.block === v} onMouseDown={keep} onClick={() => { setBlock(editor, v); close() }}>{name}</button>)}
        </Pop>
        {LETTERS.map(([n, label]) => <Tool key={n} icon={n} label={label} on={f.on[n]} onClick={() => run(editor, n)} />)}
        <ColorPops {...kit} />
        <Pop title="글꼴과 크기" className="yw-tool" width={280} label={<><b className="yw-ink">Aa</b><span>글꼴</span></>}>
          {() => <><FontList {...kit} /><SizeRow {...kit} /></>}
        </Pop>
        <Pop title="정렬" className="yw-tool" width={150} label={<><Glyph name={f.align} /><span>정렬</span></>}>
          {(close) => ALIGNS.map(([v, name]) => <button key={v} type="button" className="yw-item has-icon" aria-pressed={f.align === v} onMouseDown={keep} onClick={() => { editor.chain().focus().setTextAlign(v).run(); close() }}><Glyph name={v} />{name}</button>)}
        </Pop>
        <Pop title="링크" className="yw-tool" width={320} label={<><Glyph name="link" /><span>링크</span></>}>{(close) => <LinkForm editor={editor} close={close} />}</Pop>
      </BubbleMenu>
      <FloatingMenu
        editor={editor}
        options={{ placement: 'bottom-start', strategy: 'fixed', offset: 6 }}
        shouldShow={({ state }) => {
          const { $from, empty } = state.selection
          return empty && $from.depth === 1 && $from.parent.type.name === 'paragraph' && ['', '/'].includes($from.parent.textContent)
        }}
        className="yw-add"
      >
        {adding || slash ? (
          <div className="yw-palette">
            <PhotoPick className="yw-tool is-main" onFiles={(files) => add(() => addFiles(files, true))}><Glyph name="photo" /><span>사진</span></PhotoPick>
            <Tool icon="verse" label="말씀" onClick={() => add(openVerse)} />
            {BLOCKS.slice(1).map(([v, name]) => <button key={v} type="button" className="yw-tool" onMouseDown={keep} onClick={() => add(() => setBlock(editor, v))}><b className="yw-ink">{v === 'h2' ? '가' : v === 'h3' ? '가' : v === 'quote' ? '“' : '□'}</b><span>{name}</span></button>)}
            {LISTS.map(([n, label, icon]) => <Tool key={n} icon={icon} label={label} onClick={() => add(() => run(editor, n))} />)}
            <Tool icon="divider" label="구분선" onClick={() => add(() => run(editor, 'divider'))} />
          </div>
        ) : (
          <button type="button" className="yw-plus" onMouseDown={keep} onClick={() => setAdding(true)}>+ 사진·말씀·제목 넣기</button>
        )}
      </FloatingMenu>
    </div>
  )
}

const FontList = ({ editor, f }: Kit) => (
  <div className="yw-fonts">{FONTS.map(([v, name]) => <button key={v} type="button" className="yw-item" data-f={v} aria-pressed={f.font === v} onMouseDown={keep} onClick={() => setValue(editor, 'ygrFont', v)}>{name}</button>)}</div>
)
const SizeRow = ({ editor, f }: Kit) => {
  const at = SIZES.findIndex((s) => s === f.size)
  return (
    <div className="yw-size">
      <button type="button" disabled={at <= 0} onMouseDown={keep} onClick={() => setValue(editor, 'ygrSize', SIZES[at - 1])}>작게</button>
      <b>{f.size}</b>
      <button type="button" disabled={at >= SIZES.length - 1} onMouseDown={keep} onClick={() => setValue(editor, 'ygrSize', SIZES[at + 1])}>크게</button>
    </div>
  )
}

// ── C 사진과 나란히: 왼쪽 사진을 끌어 글에 넣고, 오른쪽 판은 고른 것에 맞춰 바뀐다 ──
const TraySian = (kit: Kit) => {
  const { editor, f, openVerse } = kit
  return (
    <div className="yw-shell is-c">
      <header className="yw-top">
        <Close />
        <div className="yw-metas"><DateField {...kit} /><RoomPop {...kit} /><OpenPop {...kit} /><PlaceField {...kit} /></div>
        <Tool icon="undo" label="되돌리기" disabled={!f.undo} onClick={() => run(editor, 'undo')} />
        <Tool icon="redo" label="다시" disabled={!f.redo} onClick={() => run(editor, 'redo')} />
        <Submit />
      </header>
      <PhotoTray {...kit} />
      <main className="yw-scroll"><article className="yw-sheet"><Title {...kit} /><EditorContent editor={editor} /></article></main>
      <aside className="yw-side">
        {f.photo ? (
          <section>
            <h3>사진 크기</h3>
            <div className="yw-grid2">{PHOTO_LAYOUTS.map(([w, name]) => <button key={w} type="button" className="yw-chip" aria-pressed={f.photo === w} onMouseDown={keep} onClick={() => editor.commands.updateAttributes('ygrPhoto', { w })}>{name}</button>)}</div>
            <p>사진을 끌면 글 사이 어디로든 옮겨져요.</p>
          </section>
        ) : (
          <>
            <section><h3>문단</h3><div className="yw-grid2">{BLOCKS.map(([v, name]) => <button key={v} type="button" className="yw-chip" aria-pressed={f.block === v} onMouseDown={keep} onClick={() => setBlock(editor, v)}>{name}</button>)}</div></section>
            <section><h3>글자</h3>
              <div className="yw-row4">{LETTERS.map(([n, label]) => <Tool key={n} icon={n} label={label} on={f.on[n]} onClick={() => run(editor, n)} />)}</div>
              <SizeRow {...kit} />
              <FontList {...kit} />
            </section>
            <section><h3>글자색</h3><div className="yw-dots">
              <button type="button" aria-label="기본" title="기본" aria-pressed={f.color === null} onMouseDown={keep} onClick={() => setValue(editor, 'ygrColor', null)}>가</button>
              {COLORS.map(([v, name]) => <button key={v} type="button" data-c={v} title={name} aria-label={name} aria-pressed={f.color === v} onMouseDown={keep} onClick={() => setValue(editor, 'ygrColor', v)}>가</button>)}
            </div></section>
            <section><h3>형광펜</h3><div className="yw-dots">
              <button type="button" aria-label="없음" title="없음" aria-pressed={f.marker === null} onMouseDown={keep} onClick={() => setValue(editor, 'ygrMarker', null)}>가</button>
              {MARKERS.map(([v, name]) => <button key={v} type="button" data-m={v} title={name} aria-label={name} aria-pressed={f.marker === v} onMouseDown={keep} onClick={() => setValue(editor, 'ygrMarker', v)}>가</button>)}
            </div></section>
            <section><h3>정렬과 줄 간격</h3>
              <div className="yw-row4">{ALIGNS.map(([v, name]) => <Tool key={v} icon={v} label={name} on={f.align === v} onClick={() => editor.chain().focus().setTextAlign(v).run()} />)}</div>
              <div className="yw-grid3">{GAPS.map(([v, name]) => <button key={name} type="button" className="yw-chip" aria-pressed={f.gap === v} onMouseDown={keep} onClick={() => editor.chain().focus().updateAttributes('paragraph', { gap: v }).run()}>{name}</button>)}</div>
            </section>
            <section><h3>넣기</h3><div className="yw-row4">
              <Tool icon="verse" label="말씀" onClick={openVerse} />
              {LISTS.map(([n, label, icon]) => <Tool key={n} icon={icon} label={label} on={f.on[n]} onClick={() => run(editor, n)} />)}
              <Tool icon="divider" label="구분선" onClick={() => run(editor, 'divider')} />
              <Pop title="링크" className="yw-tool" width={320} label={<><Glyph name="link" /><span>링크</span></>}>{(close) => <LinkForm editor={editor} close={close} />}</Pop>
              <Tool icon="clear" label="지우기" onClick={() => run(editor, 'clear')} />
            </div></section>
          </>
        )}
      </aside>
    </div>
  )
}

const Stage = ({ editor, photos, setPhotos }: { editor: Editor } & Pick<Kit, 'photos' | 'setPhotos'>) => {
  const [params, setParams] = useSearchParams()
  const v = VARIANTS.find(([key]) => key === params.get('v'))?.[0] ?? 'a'
  const { theme, toggleTheme } = useTheme()
  const f = useFormat(editor)
  const [title, setTitle] = useState('첫눈이 내린 아침')
  const [meta, setMetaState] = useState<Meta>({ room: 'today', date: kstDateKey(new Date()), place: '', open: true })
  const [verse, setVerse] = useState(false)

  const addFiles = (files: File[], intoText: boolean) => {
    const srcs = files.filter(isImage).map((file) => URL.createObjectURL(file))
    if (srcs.length === 0) return
    setPhotos((prev) => [...prev, ...srcs])
    if (intoText) insertPhotos(editor, srcs)
  }
  // 종이를 빗나가 놓아도 브라우저가 사진을 열지 않게 창 전체에서 받는다
  useEffect(() => {
    const files = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
    const over = (e: DragEvent) => { if (files(e)) e.preventDefault() }
    const drop = (e: DragEvent) => {
      if (e.defaultPrevented || !files(e)) return
      e.preventDefault()
      addFiles(Array.from(e.dataTransfer?.files ?? []), v !== 'c')
    }
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
    }
  })
  const insertVerse = ({ text, cite }: PickedPassage, mode: 'quote' | 'inline') => {
    const chain = editor.chain().focus()
    if (mode === 'inline') chain.insertContent('“' + text + '” (' + cite + ')').run()
    else chain.insertContent({ type: 'blockquote', content: [text, '— ' + cite].map((t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] })) }).run()
    setVerse(false)
  }

  const kit: Kit = { editor, f, meta, setMeta: (patch) => setMetaState((prev) => ({ ...prev, ...patch })), title, setTitle, photos, setPhotos, addFiles, openVerse: () => setVerse(true) }
  const View = v === 'a' ? PaperSian : v === 'b' ? BareSian : TraySian
  return (
    <div className="yw">
      <nav className="yw-switch" aria-label="시안 고르기">
        <b>시안</b>
        {VARIANTS.map(([key, name]) => <button key={key} type="button" aria-pressed={v === key} onClick={() => setParams({ v: key })}>{name}</button>)}
        <button type="button" onClick={() => { editor.commands.clearContent(true); setTitle(''); setPhotos([]) }}>빈 글</button>
        <button type="button" onClick={() => { editor.commands.setContent(SAMPLE); setTitle('첫눈이 내린 아침'); setPhotos(SAMPLE_PHOTOS) }}>예시 글</button>
        <button type="button" onClick={toggleTheme}>{theme === 'dark' ? '밝게' : '어둡게'}</button>
      </nav>
      <View {...kit} />
      {verse && <VerseFinderDialog language="ko" onInsert={insertVerse} onClose={() => setVerse(false)} />}
    </div>
  )
}

const YegrinaWriteSian = () => {
  const [photos, setPhotos] = useState(SAMPLE_PHOTOS)
  const editor = useSianEditor((srcs) => setPhotos((prev) => [...prev, ...srcs]))
  return createPortal(editor && <Stage editor={editor} photos={photos} setPhotos={setPhotos} />, document.body)
}

export default YegrinaWriteSian
