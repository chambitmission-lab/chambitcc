// 넓은 종이 (Single Responsibility: 글쓰기 창의 도구 줄·종이·양옆 칸 배치) — 상태와 저장은 YegrinaComposer
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { EditorContent, type Editor } from '@tiptap/react'
import DatePicker from '../../../components/common/DatePicker'
import type { YegrinaRoom, YegrinaRoomLayout } from '../../../types/yegrina'
import { ensureFontFamily } from '../../../utils/deferredFonts'
import { safeStorage } from '../../../utils/safeStorage'
import RoomForm from '../RoomForm'
import { findRoom } from '../yegrinaRooms'
import { MemoryBox, PhotoPick, VerseBox } from './EditorSides'
import { BLOCKS, FONTS, GAPS, Glyph, keep, LinkForm, Pop, run, setBlock, setValue, SIZES, Swatches, useFormat, type Format } from './EditorTools'
import type { Dictation } from './useDictation'
import { verseQuote } from './yegrinaEditor'

// 글꼴 고르기 판에서 글꼴 모양 그대로 보인다
const EDITOR_FONTS = ['gowunBatang', 'gowunDodum', 'nanumPen'] as const
for (const font of EDITOR_FONTS) void ensureFontFamily(font)

const ALIGNS = [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽'], ['justify', '양쪽']] as const
const LETTERS = [['italic', '기울임'], ['underline', '밑줄'], ['strike', '취소선']] as const
const LISTS = [['bulletList', '목록', 'bullet'], ['orderedList', '번호', 'ordered'], ['taskList', '할 일', 'task']] as const
const TABLE_TOOLS = [['addRow', '가로줄 더하기'], ['addColumn', '세로줄 더하기'], ['deleteRow', '가로줄 빼기'], ['deleteColumn', '세로줄 빼기'], ['deleteTable', '표 지우기']] as const

/** 쓰는 화면만 키운다 — 올린 글의 크기는 바뀌지 않는다 */
const VIEWS = [['small', '작게'], ['normal', '보통'], ['large', '크게']] as const
const VIEW_KEY = 'yegrina:view'
const TOOLS_KEY = 'yegrina:tools'
/** 말로 쓸 때 누르는 문장부호 */
const MARKS = [['.', '마침표'], [',', '쉼표'], ['?', '물음표'], ['\n', '새 줄']] as const

/** 고른 것을 이 기기에 기억한다 */
const useKept = (key: string, first: string) => {
  const [value, setValue] = useState(() => safeStorage.get(key) ?? first)
  return [value, (next: string) => {
    setValue(next)
    safeStorage.set(key, next)
  }] as const
}

/** 터치 기기에서 자판이 올라오면 창을 남은 높이에 맞춘다 — 도구 줄이 화면 밖으로 밀리지 않는다 */
const useAboveKeyboard = () => {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const view = window.visualViewport
    if (!view || !matchMedia('(pointer: coarse)').matches) return
    const fit = () => {
      const el = root.current
      // 손가락으로 화면을 확대한 동안은 건드리지 않는다
      if (!el || view.scale > 1.01) return
      const covered = window.innerHeight - view.height > 80
      el.style.height = covered ? view.height + 'px' : ''
      el.style.top = covered ? view.offsetTop + 'px' : ''
      el.style.bottom = covered ? 'auto' : ''
    }
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => {
      view.removeEventListener('resize', fit)
      view.removeEventListener('scroll', fit)
    }
  }, [])
  return root
}

const clock = (at: number) => new Date(at).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })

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

/** 듣는 동안 도구 아래에 뜨는 띠 */
const VoiceStrip = ({ voice, onUndo }: { voice: Dictation; onUndo: () => void }) => (
  <div className="yw-voice" role="group" aria-label="말로 쓰기">
    <p className={voice.heard ? undefined : 'is-idle'}><i />{voice.heard || '듣고 있어요. 편하게 말씀하세요'}</p>
    <div>
      {MARKS.map(([mark, name]) => (
        <button key={name} type="button" onMouseDown={keep} onClick={() => voice.add(mark)}>{mark !== '\n' && <b>{mark}</b>}{name}</button>
      ))}
      <button type="button" onMouseDown={keep} onClick={onUndo}>방금 말 지우기</button>
      <button type="button" className="yw-go" onMouseDown={keep} onClick={voice.finish}>다 말했어요</button>
    </div>
  </div>
)

const Toolbar = ({ editor, f, voice, onFiles, onVerse }: { editor: Editor; f: Format; voice: Dictation; onFiles: (files: File[]) => void; onVerse: () => void }) => {
  const [tools, setTools] = useKept(TOOLS_KEY, 'few')
  const more = tools === 'all'
  const act = (name: string) => () => run(editor, name)
  const chain = () => editor.chain().focus()
  return (
    <>
      <div className="yw-bar is-main-row" role="toolbar" aria-label="자주 쓰는 도구">
        <Tool icon="undo" label="되돌리기" disabled={!f.undo} onClick={act('undo')} />
        <Pop title="글자 크기" className="yw-tool" width={230} label={<><b className="yw-ink">{f.size}</b><span>글자 크기</span></>}>
          {(close) => (
            <>
              <p className="yw-hint">성도님께 보이는 크기예요</p>
              {SIZES.map((v) => <Item key={v} on={f.size === v} onClick={() => { setValue(editor, 'ygrSize', v); close() }}>{v}{v === '22' && ' (기본)'}</Item>)}
            </>
          )}
        </Pop>
        <Tool icon="bold" label="굵게" on={f.on.bold} onClick={act('bold')} />
        <Pop title="글자색" className="yw-tool" width={280} label={<><b className="yw-ink" data-c={f.color ?? undefined}>가</b><span>글자색</span></>}>
          {(close) => <Swatches kind="c" value={f.color} onPick={(v) => { setValue(editor, 'ygrColor', v); close() }} />}
        </Pop>
        <Pop title="형광펜" className="yw-tool" width={280} label={<><b className="yw-ink" data-m={f.marker ?? 'yellow'}>가</b><span>형광펜</span></>}>
          {(close) => <Swatches kind="m" value={f.marker} onPick={(v) => { setValue(editor, 'ygrMarker', v); close() }} />}
        </Pop>
        <Tool icon="center" label="가운데" on={f.align === 'center'} onClick={() => chain().setTextAlign(f.align === 'center' ? 'left' : 'center').run()} />
        <i />
        <PhotoPick className="yw-tool is-main" onFiles={onFiles}><Glyph name="photo" /><span>사진</span></PhotoPick>
        <Tool icon="verse" label="말씀" onClick={onVerse} />
        <Tool icon="mic" label="말로 쓰기" on={voice.on} onClick={voice.toggle} />
        <i />
        <Tool icon="more" label={more ? '접기' : '더 보기'} on={more} onClick={() => setTools(more ? 'few' : 'all')} />
      </div>
      {more && (
        <div className="yw-bar is-more" role="toolbar" aria-label="그 밖의 도구">
          <Tool icon="redo" label="다시" disabled={!f.redo} onClick={act('redo')} />
          <Pop title="문단 모양" className="yw-select" width={230} label={nameOf(BLOCKS, f.block)}>
            {(close) => BLOCKS.map(([v, name]) => <Item key={v} className={'is-' + v} on={f.block === v} onClick={() => { setBlock(editor, v); close() }}>{name}</Item>)}
          </Pop>
          <Pop title="글꼴" className="yw-select" width={200} label={nameOf(FONTS, f.font)}>
            {(close) => FONTS.map(([v, name]) => <Item key={v} data-f={v} on={f.font === v} onClick={() => { setValue(editor, 'ygrFont', v); close() }}>{name}</Item>)}
          </Pop>
          {LETTERS.map(([n, label]) => <Tool key={n} icon={n} label={label} on={f.on[n]} onClick={act(n)} />)}
          <Pop title="정렬" className="yw-tool" width={150} label={<><Glyph name={f.align} /><span>정렬</span></>}>
            {(close) => ALIGNS.map(([v, name]) => <Item key={v} on={f.align === v} onClick={() => { chain().setTextAlign(v).run(); close() }}><Glyph name={v} />{name}</Item>)}
          </Pop>
          <Pop title="줄 간격" className="yw-tool" width={150} label={<><Glyph name="gap" /><span>줄 간격</span></>}>
            {(close) => GAPS.map(([v, name]) => <Item key={name} on={f.gap === v} onClick={() => { chain().updateAttributes('paragraph', { gap: v }).run(); close() }}>{name}</Item>)}
          </Pop>
          {LISTS.map(([n, label, icon]) => <Tool key={n} icon={icon} label={label} on={f.on[n]} onClick={act(n)} />)}
          <Tool icon="table" label="표" disabled={f.table} onClick={act('table')} />
          <Tool icon="divider" label="구분선" onClick={act('divider')} />
          <Pop title="링크" className="yw-tool" width={320} label={<><Glyph name="link" /><span>링크</span></>}>{(close) => <LinkForm editor={editor} close={close} />}</Pop>
          <Tool icon="clear" label="서식 지우기" onClick={act('clear')} />
        </div>
      )}
      {voice.on && <VoiceStrip voice={voice} onUndo={act('undo')} />}
      {f.table && (
        <div className="yw-bar is-table" role="toolbar" aria-label="표 고치기">
          {TABLE_TOOLS.map(([n, label]) => <button key={n} type="button" onMouseDown={keep} onClick={act(n)}>{label}</button>)}
        </div>
      )}
    </>
  )
}

const ViewSize = ({ view, onPick }: { view: string; onPick: (v: string) => void }) => (
  <>
    <div className="yw-view" role="group" aria-label="쓰는 화면 글씨" title="쓰실 때만 크게 보여요. 올린 글은 그대로예요">
      <span>화면 글씨</span>
      {VIEWS.map(([v, name]) => <button key={v} type="button" aria-pressed={view === v} onMouseDown={keep} onClick={() => onPick(v)}>{name}</button>)}
    </div>
    <span className="yw-view-small">
      <Pop title="쓰는 화면 글씨" className="yw-close" width={230} label="화면 글씨">
        {(close) => (
          <>
            <p className="yw-hint">쓰실 때만 크게 보여요. 올린 글은 그대로예요</p>
            {VIEWS.map(([v, name]) => <Item key={v} on={view === v} onClick={() => { onPick(v); close() }}>{name}</Item>)}
          </>
        )}
      </Pop>
    </span>
  </>
)

interface PaperEditorProps extends MetaProps {
  editor: Editor
  heading: string
  submitLabel: string
  /** 올리는 중에 단추에 보일 말. 올리는 동안에는 아무것도 고칠 수 없다 */
  progress: string | null
  canSubmit: boolean
  error: string | null
  maxLength: number
  /** 이 기기에 남긴 때 */
  kept: number | 'failed' | null
  voice: Dictation
  onClose: () => void
  onSubmit: () => void
  /** 도구 줄의 사진 단추 — 커서 자리에 바로 넣는다 */
  onFiles: (files: File[]) => void
  onVerse: () => void
  tray: ReactNode
}

const PaperEditor = ({ editor, heading, submitLabel, progress, canSubmit, error, maxLength, kept, voice, onClose, onSubmit, onFiles, onVerse, tray, ...metaProps }: PaperEditorProps) => {
  const f = useFormat(editor)
  const [sides, setSides] = useState(true)
  const [view, setView] = useKept(VIEW_KEY, 'normal')
  const root = useAboveKeyboard()
  const { meta, setMeta, today } = metaProps
  const busy = progress !== null
  const tooLong = f.length > maxLength
  return (
    <div ref={root} className={'yw' + (sides ? ' has-sides' : '')} data-view={view} role="dialog" aria-modal="true" aria-label={heading}>
      <header className="yw-top">
        <button type="button" className="yw-close" onClick={onClose} disabled={busy}>닫기</button>
        <p>{heading} <small className={tooLong ? 'is-over' : undefined}>{f.length.toLocaleString()}자{tooLong && ' (' + maxLength.toLocaleString() + '자까지 올릴 수 있어요)'}</small>
          {kept !== null && <em className={kept === 'failed' ? 'is-failed' : undefined}>{kept === 'failed' ? '아직 저장하지 못했어요' : <>{clock(kept)} <span>이 기기에 </span>저장됨</>}</em>}
        </p>
        <ViewSize view={view} onPick={setView} />
        <button type="button" className="yw-close yw-sides" onClick={() => setSides(!sides)}>{sides ? '글만 보기' : '양옆 펼치기'}</button>
        <button type="button" className="yw-submit" onClick={onSubmit} disabled={!canSubmit || tooLong || busy}>{progress ?? submitLabel}</button>
      </header>
      {error && <p role="alert" className="yw-error">{error}</p>}
      <div inert={busy}><Toolbar editor={editor} f={f} voice={voice} onFiles={onFiles} onVerse={onVerse} /></div>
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
