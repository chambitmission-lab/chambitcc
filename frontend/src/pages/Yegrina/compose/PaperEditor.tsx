// 넓은 종이 (Single Responsibility: 글쓰기 창의 도구 줄·종이·양옆 칸 배치) — 상태와 저장은 YegrinaComposer
import { useState, type ReactNode } from 'react'
import { EditorContent, type Editor } from '@tiptap/react'
import DatePicker from '../../../components/common/DatePicker'
import type { YegrinaRoom, YegrinaRoomLayout } from '../../../types/yegrina'
import { ensureFontFamily } from '../../../utils/deferredFonts'
import RoomForm from '../RoomForm'
import { findRoom } from '../yegrinaRooms'
import { MemoryBox, PhotoPick, VerseBox } from './EditorSides'
import { BLOCKS, FONTS, GAPS, Glyph, keep, LinkForm, Pop, run, setBlock, setValue, SIZES, Swatches, useFormat, type Format } from './EditorTools'
import { verseQuote } from './yegrinaEditor'

// 글꼴 고르기 판에서 글꼴 모양 그대로 보인다
const EDITOR_FONTS = ['gowunBatang', 'gowunDodum', 'nanumPen'] as const
for (const font of EDITOR_FONTS) void ensureFontFamily(font)

const ALIGNS = [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽'], ['justify', '양쪽']] as const
const LETTERS = [['bold', '굵게'], ['italic', '기울임'], ['underline', '밑줄'], ['strike', '취소선']] as const
const LISTS = [['bulletList', '목록', 'bullet'], ['orderedList', '번호', 'ordered'], ['taskList', '할 일', 'task']] as const
const TABLE_TOOLS = [['addRow', '가로줄 더하기'], ['addColumn', '세로줄 더하기'], ['deleteRow', '가로줄 빼기'], ['deleteColumn', '세로줄 빼기'], ['deleteTable', '표 지우기']] as const

export interface PostMeta {
  title: string
  takenOn: string
  room: string | null
  isPublished: boolean
  place: string
  album: string
}

interface MetaProps {
  meta: PostMeta
  setMeta: (patch: Partial<PostMeta>) => void
  today: string
  rooms: YegrinaRoom[]
  roomBusy: boolean
  /** 새 방을 만들어 이 글을 넣는다. 만들었으면 true */
  onCreateRoom: (room: { name: string; layout: YegrinaRoomLayout }) => Promise<boolean>
  /** 고를 수 있는 사진첩 이름. 사진이 없으면 null */
  albums: string[] | null
  dateNote: string | null
}

const Tool = ({ icon, label, on, disabled, onClick }: { icon: string; label: string; on?: boolean; disabled?: boolean; onClick: () => void }) => (
  <button type="button" className="yw-tool" title={label} aria-label={label} aria-pressed={on} disabled={disabled} onMouseDown={keep} onClick={onClick}>
    <Glyph name={icon} /><span>{label}</span>
  </button>
)
const Item = ({ on, onClick, children, ...rest }: { on: boolean; onClick: () => void; children: ReactNode; className?: string; 'data-f'?: string }) => (
  <button type="button" {...rest} className={'yw-item ' + (rest.className ?? '')} aria-pressed={on} onMouseDown={keep} onClick={onClick}>{children}</button>
)
const nameOf = (list: readonly (readonly [string, string])[], v: string) => list.find(([k]) => k === v)?.[1] ?? ''

const RoomPick = ({ meta, setMeta, rooms, roomBusy, onCreateRoom, close }: Pick<MetaProps, 'meta' | 'setMeta' | 'rooms' | 'roomBusy' | 'onCreateRoom'> & { close: () => void }) => {
  const [making, setMaking] = useState(false)
  if (making) {
    return (
      <RoomForm
        submitLabel="방 만들기"
        busy={roomBusy}
        onCancel={() => setMaking(false)}
        onSubmit={async (room) => {
          if (await onCreateRoom(room)) close()
        }}
      />
    )
  }
  return (
    <>
      {rooms.filter((r) => !r.is_hidden || r.slug === meta.room).map((r) => (
        <Item key={r.slug} on={meta.room === r.slug} onClick={() => { setMeta({ room: meta.room === r.slug ? null : r.slug }); close() }}>{r.name}{r.is_hidden && ' (숨긴 방)'}</Item>
      ))}
      <Item className="is-new" on={false} onClick={() => setMaking(true)}>+ 새 방 만들기</Item>
    </>
  )
}

const MetaFields = ({ meta, setMeta, today, albums, dateNote, rooms, roomBusy, onCreateRoom }: MetaProps) => (
  <>
    <DatePicker value={meta.takenOn} onChange={(takenOn) => setMeta({ takenOn })} maxDate={today} large className="yw-meta" />
    {dateNote && <small className="yw-note">{dateNote}</small>}
    <Pop title="어느 방에 쓸까요" className="yw-meta" width={300} label={findRoom(rooms, meta.room)?.name ?? '방 고르기'}>
      {(close) => <RoomPick {...{ meta, setMeta, rooms, roomBusy, onCreateRoom, close }} />}
    </Pop>
    <Pop title="누구에게 보일까요" className="yw-meta" width={210} label={meta.isPublished ? '성도님 모두' : '비공개'}>
      {(close) => ([[true, '성도님 모두'], [false, '비공개']] as const).map(([v, name]) => (
        <Item key={name} on={meta.isPublished === v} onClick={() => { setMeta({ isPublished: v }); close() }}>{name}</Item>
      ))}
    </Pop>
    <input className="yw-meta" value={meta.place} maxLength={100} onChange={(e) => setMeta({ place: e.target.value })} placeholder="장소 적기" aria-label="장소" />
    {albums && (
      <Pop title="어느 사진첩에 넣을까요" className="yw-meta" width={240} label={meta.album.trim() || '사진첩에 넣기'}>
        {(close) => (
          <>
            <input
              className="yw-find" value={meta.album} maxLength={40} placeholder="새 이름 적기" aria-label="사진첩 이름"
              onChange={(e) => setMeta({ album: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && close()}
            />
            {albums.map((name) => (
              <Item key={name} on={meta.album.trim() === name} onClick={() => { setMeta({ album: meta.album.trim() === name ? '' : name }); close() }}>{name}</Item>
            ))}
          </>
        )}
      </Pop>
    )}
  </>
)

const Toolbar = ({ editor, f, onFiles, onVerse }: { editor: Editor; f: Format; onFiles: (files: File[]) => void; onVerse: () => void }) => {
  const act = (name: string) => () => run(editor, name)
  const chain = () => editor.chain().focus()
  return (
    <>
      <div className="yw-bar" role="toolbar" aria-label="꾸미기">
        <Tool icon="undo" label="되돌리기" disabled={!f.undo} onClick={act('undo')} />
        <Tool icon="redo" label="다시" disabled={!f.redo} onClick={act('redo')} />
        <i />
        <Pop title="문단 모양" className="yw-select" width={230} label={nameOf(BLOCKS, f.block)}>
          {(close) => BLOCKS.map(([v, name]) => <Item key={v} className={'is-' + v} on={f.block === v} onClick={() => { setBlock(editor, v); close() }}>{name}</Item>)}
        </Pop>
        <Pop title="글꼴" className="yw-select" width={200} label={nameOf(FONTS, f.font)}>
          {(close) => FONTS.map(([v, name]) => <Item key={v} data-f={v} on={f.font === v} onClick={() => { setValue(editor, 'ygrFont', v); close() }}>{name}</Item>)}
        </Pop>
        <Pop title="글자 크기" className="yw-select is-num" width={120} label={f.size}>
          {(close) => SIZES.map((v) => <Item key={v} on={f.size === v} onClick={() => { setValue(editor, 'ygrSize', v); close() }}>{v}</Item>)}
        </Pop>
        <i />
        {LETTERS.map(([n, label]) => <Tool key={n} icon={n} label={label} on={f.on[n]} onClick={act(n)} />)}
        <Pop title="글자색" className="yw-tool" width={280} label={<><b className="yw-ink" data-c={f.color ?? undefined}>가</b><span>글자색</span></>}>
          {(close) => <Swatches kind="c" value={f.color} onPick={(v) => { setValue(editor, 'ygrColor', v); close() }} />}
        </Pop>
        <Pop title="형광펜" className="yw-tool" width={280} label={<><b className="yw-ink" data-m={f.marker ?? 'yellow'}>가</b><span>형광펜</span></>}>
          {(close) => <Swatches kind="m" value={f.marker} onPick={(v) => { setValue(editor, 'ygrMarker', v); close() }} />}
        </Pop>
        <i />
        <Pop title="정렬" className="yw-tool" width={150} label={<><Glyph name={f.align} /><span>정렬</span></>}>
          {(close) => ALIGNS.map(([v, name]) => <Item key={v} on={f.align === v} onClick={() => { chain().setTextAlign(v).run(); close() }}><Glyph name={v} />{name}</Item>)}
        </Pop>
        <Pop title="줄 간격" className="yw-tool" width={150} label={<><Glyph name="gap" /><span>줄 간격</span></>}>
          {(close) => GAPS.map(([v, name]) => <Item key={name} on={f.gap === v} onClick={() => { chain().updateAttributes('paragraph', { gap: v }).run(); close() }}>{name}</Item>)}
        </Pop>
        {LISTS.map(([n, label, icon]) => <Tool key={n} icon={icon} label={label} on={f.on[n]} onClick={act(n)} />)}
        <i />
        <PhotoPick className="yw-tool is-main" onFiles={onFiles}><Glyph name="photo" /><span>사진</span></PhotoPick>
        <Tool icon="verse" label="말씀" onClick={onVerse} />
        <Tool icon="table" label="표" disabled={f.table} onClick={act('table')} />
        <Tool icon="divider" label="구분선" onClick={act('divider')} />
        <Pop title="링크" className="yw-tool" width={320} label={<><Glyph name="link" /><span>링크</span></>}>{(close) => <LinkForm editor={editor} close={close} />}</Pop>
        <Tool icon="clear" label="서식 지우기" onClick={act('clear')} />
      </div>
      {f.table && (
        <div className="yw-bar is-table" role="toolbar" aria-label="표 고치기">
          {TABLE_TOOLS.map(([n, label]) => <button key={n} type="button" onMouseDown={keep} onClick={act(n)}>{label}</button>)}
        </div>
      )}
    </>
  )
}

interface PaperEditorProps extends MetaProps {
  editor: Editor
  heading: string
  submitLabel: string
  /** 올리는 중에 단추에 보일 말. 올리는 동안에는 아무것도 고칠 수 없다 */
  progress: string | null
  canSubmit: boolean
  error: string | null
  maxLength: number
  onClose: () => void
  onSubmit: () => void
  /** 도구 줄의 사진 단추 — 커서 자리에 바로 넣는다 */
  onFiles: (files: File[]) => void
  onVerse: () => void
  tray: ReactNode
}

const PaperEditor = ({ editor, heading, submitLabel, progress, canSubmit, error, maxLength, onClose, onSubmit, onFiles, onVerse, tray, ...metaProps }: PaperEditorProps) => {
  const f = useFormat(editor)
  const [sides, setSides] = useState(true)
  const { meta, setMeta, today } = metaProps
  const busy = progress !== null
  const tooLong = f.length > maxLength
  return (
    <div className={'yw' + (sides ? ' has-sides' : '')} role="dialog" aria-modal="true" aria-label={heading}>
      <header className="yw-top">
        <button type="button" className="yw-close" onClick={onClose} disabled={busy}>닫기</button>
        <p>{heading} <small className={tooLong ? 'is-over' : undefined}>{f.length.toLocaleString()}자{tooLong && ' (' + maxLength.toLocaleString() + '자까지 올릴 수 있어요)'}</small></p>
        <button type="button" className="yw-close yw-sides" onClick={() => setSides(!sides)}>{sides ? '글만 보기' : '양옆 펼치기'}</button>
        <button type="button" className="yw-submit" onClick={onSubmit} disabled={!canSubmit || tooLong || busy}>{progress ?? submitLabel}</button>
      </header>
      {error && <p role="alert" className="yw-error">{error}</p>}
      <div inert={busy}><Toolbar editor={editor} f={f} onFiles={onFiles} onVerse={onVerse} /></div>
      <div className="yw-desk" inert={busy}>
        {tray}
        <main className="yw-scroll">
          <article className="yw-sheet">
            <div className="yw-metas"><MetaFields {...metaProps} /></div>
            <textarea
              className="yw-title" rows={1} value={meta.title} maxLength={200} aria-label="제목" placeholder="제목 (비워 두면 날짜가 돼요)"
              onChange={(e) => setMeta({ title: e.target.value.replace(/\n/g, ' ') })}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
                e.preventDefault()
                editor.commands.focus('start')
              }}
            />
            <EditorContent editor={editor} />
          </article>
        </main>
        <aside className="yw-side" aria-label="글 정보와 말씀">
          <section className="yw-info"><h3>글 정보</h3><MetaFields {...metaProps} /></section>
          <VerseBox onInsert={(v) => editor.chain().focus().insertContent(verseQuote(v)).run()} />
          <MemoryBox today={today} />
        </aside>
      </div>
    </div>
  )
}

export default PaperEditor
